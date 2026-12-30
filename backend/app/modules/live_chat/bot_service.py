from __future__ import annotations

import asyncio
import re
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.rate_limit import rate_limiter
from app.core.ws_manager import ws_manager
from app.models.auth import AuthOtpCode, Company, User, UserTrustedDevice
from app.models.live_chat import ChatMessage, ChatRoom, ChatRoomMember
from app.models.material_management import (
    HRDeptInfo,
    MMItemGroup,
    MMItemInfo,
    MMItemType,
    MMReturnType,
    MMUomInfo,
)

BOT_ROLE = "bot"
BOT_DISPLAY_NAME = "Nova Assistant"
BOT_DISABLED_HASH = "!BOT_LOGIN_DISABLED!"
_BOT_MENTION_RE = re.compile(r"(?:^|\s)@(?:nova|bot|assistant|nova\.assistant)\b", re.IGNORECASE)


def get_bot_email(company_no: int) -> str:
    return (
        "nova.assistant@novaerp.com"
        if int(company_no) == 1
        else f"nova.assistant.{int(company_no)}@novaerp.com"
    )


def ensure_bot_user(db: Session, company_no: int) -> User:
    """Idempotently ensures a non-loginable company-scoped Nova Assistant bot account exists."""
    cid = int(company_no)
    bot = (
        db.query(User)
        .filter(User.company_no == cid, User.role == BOT_ROLE, User.is_active == 1)
        .first()
    )
    if bot:
        return bot

    email = get_bot_email(cid)
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        existing.role = BOT_ROLE
        existing.full_name = BOT_DISPLAY_NAME
        existing.is_active = 1
        existing.company_no = cid
        db.flush()
        return existing

    bot = User(
        full_name=BOT_DISPLAY_NAME,
        email=email,
        password_hash=BOT_DISABLED_HASH,
        role=BOT_ROLE,
        company_no=cid,
        created_by=1,
    )
    db.add(bot)
    db.flush()
    return bot


def ensure_bot_direct_room(db: Session, user: User, bot: User) -> ChatRoom | None:
    """Ensures every human user has a ready-to-use Direct Message conversation with Nova Assistant."""
    if user.role == BOT_ROLE or user.user_no == bot.user_no:
        return None

    company_no = int(user.company_no)
    low, high = sorted([int(user.user_no), int(bot.user_no)])
    room_key = f"dm-{low}-{high}"

    room = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.company_no == company_no,
            ChatRoom.room_key == room_key,
            ChatRoom.is_active == 1,
        )
        .first()
    )
    if room:
        return room

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    room = ChatRoom(
        room_key=room_key,
        name=f"{user.full_name} & {bot.full_name}",
        description="Smart ERP Assistant — live inventory, stores, team & security answers",
        room_type="direct",
        is_private=1,
        last_message_at=now,
        company_no=company_no,
        created_by=bot.user_no,
    )
    db.add(room)
    db.flush()

    for uid in (user.user_no, bot.user_no):
        db.add(
            ChatRoomMember(
                room_no=room.room_no,
                user_no=uid,
                member_role="owner",
                company_no=company_no,
                created_by=bot.user_no,
            )
        )

    db.add(
        ChatMessage(
            room_no=room.room_no,
            sender_user_no=bot.user_no,
            body=(
                f"Hi {user.full_name.split()[0]}! I'm Nova Assistant.\n"
                "Ask me about your workspace summary, catalog items, stores & warehouses, "
                "who is online, or your trusted devices — or mention @nova in any channel."
            ),
            message_type="text",
            company_no=company_no,
            created_by=bot.user_no,
        )
    )
    db.flush()
    return room


def _extract_search_keyword(text: str) -> str | None:
    patterns = [
        r"(?:find|search|lookup|look up|check|price of|info on)\s+(?:item|product|sku|store|dept|department)?\s*[\"']?([a-zA-Z0-9 _-]{2,40})[\"']?",
        r"(?:item|product|sku)\s+[\"']?([a-zA-Z0-9_-]{2,30})[\"']?",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            candidate = m.group(1).strip()
            if candidate.lower() not in {
                "all",
                "list",
                "count",
                "items",
                "products",
                "catalog",
                "summary",
                "info",
                "setup",
                "group",
                "groups",
                "type",
                "types",
                "me",
            }:
                return candidate
    return None


def _reply_help() -> str:
    return (
        "Here's what I can help you with right now:\n"
        "• Workspace summary — live KPIs across users, devices, catalog & stores\n"
        "• Catalog items — item count, prices, reorder levels, or \"find item <name>\"\n"
        "• Stores & warehouses — list stores, locations, managers & permissions\n"
        "• Setup master data — UOMs, item groups, item types & return types\n"
        "• Who is online — active teammates currently connected\n"
        "• My security — your trusted devices & verified OTP count\n"
        "• Shortcuts — quick keyboard navigation across NovaERP"
    )


def _reply_workspace_summary(db: Session, user: User) -> str:
    cid = int(user.company_no)
    company = (
        db.query(Company).filter(Company.company_no == cid, Company.is_active == 1).first()
    )
    human_users = (
        db.query(func.count(User.user_no))
        .filter(User.company_no == cid, User.is_active == 1, User.role != BOT_ROLE)
        .scalar()
        or 0
    )
    items_count = (
        db.query(func.count(MMItemInfo.item_no))
        .filter(MMItemInfo.company_no == cid, MMItemInfo.is_active == 1)
        .scalar()
        or 0
    )
    stores_count = (
        db.query(func.count(HRDeptInfo.dept_no))
        .filter(HRDeptInfo.company_no == cid, HRDeptInfo.is_active == 1)
        .scalar()
        or 0
    )
    groups_count = (
        db.query(func.count(MMItemGroup.group_no))
        .filter(MMItemGroup.company_no == cid, MMItemGroup.is_active == 1)
        .scalar()
        or 0
    )
    uoms_count = (
        db.query(func.count(MMUomInfo.uom_no))
        .filter(MMUomInfo.company_no == cid, MMUomInfo.is_active == 1)
        .scalar()
        or 0
    )
    my_devices = (
        db.query(func.count(UserTrustedDevice.device_no))
        .filter(
            UserTrustedDevice.user_id == user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .scalar()
        or 0
    )
    online_count = ws_manager.get_company_stats(cid)["online_users"]
    company_name = company.company_name if company else "NovaERP"

    return (
        f"{company_name} — Live Workspace Summary\n"
        f"• Team: {human_users} active user(s) ({online_count} online now)\n"
        f"• Catalog Items: {items_count} item(s) across {groups_count} group(s) & {uoms_count} UOM(s)\n"
        f"• Stores & Departments: {stores_count} configured\n"
        f"• Your Security: {my_devices} trusted device(s) active"
    )


def _reply_items(db: Session, company_no: int, keyword: str | None = None) -> str:
    cid = int(company_no)
    base_q = db.query(MMItemInfo).filter(MMItemInfo.company_no == cid, MMItemInfo.is_active == 1)

    if keyword:
        term = f"%{keyword}%"
        matches = (
            base_q.filter(
                or_(
                    MMItemInfo.item_name.ilike(term),
                    MMItemInfo.ud_item_no.ilike(term),
                    MMItemInfo.description.ilike(term),
                )
            )
            .order_by(MMItemInfo.item_no.desc())
            .limit(6)
            .all()
        )
        if not matches:
            return f"No active catalog items matched \"{keyword}\"."
        lines = [f"Found {len(matches)} catalog match(es) for \"{keyword}\":"]
        for it in matches:
            price = f"${it.price:,.2f}" if it.price is not None else "—"
            mrp = f"MRP ${it.mrp:,.2f}" if it.mrp is not None else ""
            reorder = f"Reorder {it.reorder_level}" if it.reorder_level is not None else ""
            meta = " · ".join(p for p in [price, mrp, reorder] if p)
            lines.append(f"• [{it.ud_item_no}] {it.item_name or 'Unnamed'} — {meta}")
        return "\n".join(lines)

    total = base_q.count()
    if total == 0:
        return (
            "Your Material Management item catalog is currently empty.\n"
            "You can add items under Material Management → Forms → Setup → All Setup (shortcut: G then T)."
        )

    recent = base_q.order_by(MMItemInfo.item_no.desc()).limit(5).all()
    reorder_configured = base_q.filter(MMItemInfo.reorder_level.isnot(None)).count()
    lines = [
        f"Catalog Overview: {total} active item(s) ({reorder_configured} with reorder levels)."
    ]
    for it in recent:
        price = f"${it.price:,.2f}" if it.price is not None else "No price"
        lines.append(f"• [{it.ud_item_no}] {it.item_name or 'Unnamed'} ({price})")
    if total > 5:
        lines.append('Tip: Ask "find item <name or code>" to search specific items.')
    return "\n".join(lines)


def _reply_stores(db: Session, company_no: int) -> str:
    cid = int(company_no)
    stores = (
        db.query(HRDeptInfo)
        .filter(HRDeptInfo.company_no == cid, HRDeptInfo.is_active == 1)
        .order_by(HRDeptInfo.dept_no.asc())
        .limit(8)
        .all()
    )
    total = (
        db.query(func.count(HRDeptInfo.dept_no))
        .filter(HRDeptInfo.company_no == cid, HRDeptInfo.is_active == 1)
        .scalar()
        or 0
    )
    if total == 0:
        return (
            "No stores or departments are configured yet.\n"
            "Set them up under Material Management → Forms → Setup → Store Setup."
        )

    lines = [f"Stores & Departments ({total} active):"]
    for st in stores:
        flags = [
            label
            for label, enabled in (
                ("PO", st.allow_po),
                ("PR", st.allow_pr),
                ("GR", st.allow_gr),
                ("Issue", st.allow_issue),
                ("Receive", st.allow_receive),
            )
            if enabled
        ]
        loc = f" · {st.dept_location}" if st.dept_location else ""
        mgr = f" · Mgr: {st.dept_manager}" if st.dept_manager else ""
        perms = f" [{', '.join(flags)}]" if flags else ""
        lines.append(f"• {st.dept_name}{loc}{mgr}{perms}")
    return "\n".join(lines)


def _reply_setup_master(db: Session, company_no: int) -> str:
    cid = int(company_no)
    uoms = [
        u.uom_name or u.uom_code
        for u in db.query(MMUomInfo)
        .filter(MMUomInfo.company_no == cid, MMUomInfo.is_active == 1)
        .limit(8)
        .all()
        if (u.uom_name or u.uom_code)
    ]
    groups = [
        g.group_name
        for g in db.query(MMItemGroup)
        .filter(MMItemGroup.company_no == cid, MMItemGroup.is_active == 1)
        .limit(8)
        .all()
        if g.group_name
    ]
    types = [
        t.type_name
        for t in db.query(MMItemType)
        .filter(MMItemType.company_no == cid, MMItemType.is_active == 1)
        .limit(8)
        .all()
        if t.type_name
    ]
    returns = [
        r.rettype_name
        for r in db.query(MMReturnType)
        .filter(MMReturnType.company_no == cid, MMReturnType.is_active == 1)
        .limit(8)
        .all()
        if r.rettype_name
    ]

    return (
        "Material Management Setup Master Data:\n"
        f"• UOMs ({len(uoms)}): {', '.join(uoms) if uoms else 'None yet'}\n"
        f"• Item Groups ({len(groups)}): {', '.join(groups) if groups else 'None yet'}\n"
        f"• Item Types ({len(types)}): {', '.join(types) if types else 'None yet'}\n"
        f"• Return Types ({len(returns)}): {', '.join(returns) if returns else 'None yet'}"
    )


def _reply_team_online(db: Session, company_no: int) -> str:
    cid = int(company_no)
    online_list = ws_manager.get_online_users(cid)
    total_humans = (
        db.query(func.count(User.user_no))
        .filter(User.company_no == cid, User.is_active == 1, User.role != BOT_ROLE)
        .scalar()
        or 0
    )
    if not online_list:
        return f"No teammates are currently connected ({total_humans} total active user(s))."

    lines = [f"Online Right Now ({len(online_list)} of {total_humans} active user(s)):"]
    for u in online_list[:10]:
        lines.append(f"• {u['full_name']} ({u['status'].capitalize()})")
    return "\n".join(lines)


def _reply_my_security(db: Session, user: User) -> str:
    devices = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .order_by(UserTrustedDevice.last_login_at.desc())
        .limit(5)
        .all()
    )
    verified_otps = (
        db.query(func.count(AuthOtpCode.otp_no))
        .filter(AuthOtpCode.user_id == user.user_no, AuthOtpCode.verified_at.isnot(None))
        .scalar()
        or 0
    )
    lines = [
        f"Your Account Security ({user.full_name}):",
        f"• Trusted Devices: {len(devices)} active",
        f"• Verified Email OTPs: {verified_otps}",
    ]
    for d in devices[:3]:
        os_browser = " / ".join(p for p in [d.browser, d.os] if p)
        detail = f" ({os_browser})" if os_browser else ""
        lines.append(f"  - {d.device_name}{detail}")
    lines.append("Manage or revoke devices anytime on Security & Devices (shortcut: G then S).")
    return "\n".join(lines)


def _reply_shortcuts() -> str:
    return (
        "NovaERP Keyboard Shortcuts:\n"
        "• Ctrl+K — Command Palette\n"
        "• Alt+C — Toggle Quick Live Chat Dock\n"
        "• Ctrl+B — Collapse / Expand Sidebar\n"
        "• Alt+T — Switch Light / Dark Theme\n"
        "• G then D / T / R / L / C / S — Jump to Dashboard, Materials, Procurement, Sales, Live Chat, Security"
    )


def generate_bot_reply(db: Session, user: User, raw_text: str) -> str:
    """Routes a user prompt to live, tenant-scoped PostgreSQL ERP queries."""
    cleaned = _BOT_MENTION_RE.sub("", raw_text or "").strip()
    lower = cleaned.lower()

    if not lower or re.match(
        r"^(hi|hello|hey|good morning|good afternoon|good evening|help|menu|commands|\?)\b",
        lower,
    ):
        return _reply_help()

    if any(k in lower for k in ("shortcut", "hotkey", "keyboard", "navigate")):
        return _reply_shortcuts()

    if any(k in lower for k in ("summary", "overview", "dashboard", "kpi", "stats", "status", "report")):
        return _reply_workspace_summary(db, user)

    if any(k in lower for k in ("online", "who is here", "team", "members", "active user")):
        return _reply_team_online(db, user.company_no)

    if any(k in lower for k in ("security", "device", "otp", "trusted", "audit", "login")):
        return _reply_my_security(db, user)

    if any(k in lower for k in ("store", "warehouse", "department", "dept", "location")):
        return _reply_stores(db, user.company_no)

    if any(k in lower for k in ("uom", "unit", "group", "item type", "return type", "master", "category")):
        return _reply_setup_master(db, user.company_no)

    if any(k in lower for k in ("item", "product", "sku", "catalog", "inventory", "stock", "price", "mrp", "reorder")):
        keyword = _extract_search_keyword(cleaned)
        return _reply_items(db, user.company_no, keyword=keyword)

    # Smart fallback: try searching the catalog if user typed a short product name/code
    if 2 <= len(cleaned) <= 36 and len(cleaned.split()) <= 3:
        term = f"%{cleaned}%"
        matched = (
            db.query(MMItemInfo)
            .filter(
                MMItemInfo.company_no == int(user.company_no),
                MMItemInfo.is_active == 1,
                or_(MMItemInfo.item_name.ilike(term), MMItemInfo.ud_item_no.ilike(term)),
            )
            .limit(4)
            .all()
        )
        if matched:
            return _reply_items(db, user.company_no, keyword=cleaned)

    # Delegate to RBAC-Aware LLM-Powered Nova Copilot for rich ERP intelligence
    try:
        from app.modules.ai_copilot.copilot_service import generate_chat_copilot_reply

        copilot_reply = generate_chat_copilot_reply(db, user, cleaned)
        if copilot_reply:
            return copilot_reply
    except Exception:
        pass

    return (
        "I didn't find a direct ERP match for that yet. Try asking:\n"
        "• \"Workspace summary\"\n"
        "• \"Catalog items\" or \"find item <name>\"\n"
        "• \"Stores & warehouses\"\n"
        "• \"Who is online?\" or \"My security\""
    )


def should_trigger_bot(
    db: Session,
    *,
    sender: User,
    room_no: int,
    body: str,
    message_type: str,
) -> tuple[bool, User | None, bool]:
    """Returns (should_reply, bot_user, is_direct_room)."""
    if sender.role == BOT_ROLE or message_type == "system":
        return False, None, False

    bot = ensure_bot_user(db, sender.company_no)
    room = (
        db.query(ChatRoom)
        .filter(
            ChatRoom.room_no == int(room_no),
            ChatRoom.company_no == int(sender.company_no),
            ChatRoom.is_active == 1,
        )
        .first()
    )
    if not room:
        return False, None, False

    if room.room_type == "direct":
        is_bot_in_dm = (
            db.query(ChatRoomMember)
            .filter(
                ChatRoomMember.room_no == room.room_no,
                ChatRoomMember.user_no == bot.user_no,
                ChatRoomMember.is_active == 1,
            )
            .first()
            is not None
        )
        if is_bot_in_dm:
            return True, bot, True
        return False, None, False

    if _BOT_MENTION_RE.search(body or ""):
        return True, bot, False

    return False, None, False


async def handle_bot_reply_async(
    *,
    company_no: int,
    room_no: int,
    trigger_user_no: int,
    trigger_message_no: int,
    trigger_body: str,
    is_direct_room: bool,
    recipient_user_nos: set[int] | None,
) -> None:
    """Generates and broadcasts the Smart ERP Assistant reply asynchronously over WebSocket."""
    try:
        rate_limiter.check(f"bot:ask:{int(trigger_user_no)}", max_requests=15, window_seconds=60)
    except HTTPException:
        return

    def _prepare_bot() -> dict[str, Any] | None:
        db = SessionLocal()
        try:
            bot = ensure_bot_user(db, company_no)
            db.commit()
            return {"user_no": bot.user_no, "full_name": bot.full_name}
        finally:
            db.close()

    bot_info = await asyncio.to_thread(_prepare_bot)
    if not bot_info:
        return

    # Emit realistic typing indicator before replying
    await ws_manager.broadcast_chat_event(
        company_no=company_no,
        event_type="chat:typing",
        data={
            "room_no": room_no,
            "user_no": bot_info["user_no"],
            "full_name": bot_info["full_name"],
            "is_typing": True,
        },
        recipient_user_nos=recipient_user_nos,
    )

    await asyncio.sleep(0.35)

    def _generate_and_persist() -> dict[str, Any] | None:
        from app.modules.live_chat import service as chat_service

        db = SessionLocal()
        try:
            trigger_user = (
                db.query(User)
                .filter(User.user_no == int(trigger_user_no), User.is_active == 1)
                .first()
            )
            if not trigger_user:
                return None

            bot = ensure_bot_user(db, company_no)
            reply_text = generate_bot_reply(db, trigger_user, trigger_body)
            return chat_service.create_message(
                db,
                bot,
                room_no,
                body=reply_text,
                message_type="text",
                reply_to_message_no=None if is_direct_room else trigger_message_no,
            )
        finally:
            db.close()

    try:
        result = await asyncio.to_thread(_generate_and_persist)
    finally:
        await ws_manager.broadcast_chat_event(
            company_no=company_no,
            event_type="chat:typing",
            data={
                "room_no": room_no,
                "user_no": bot_info["user_no"],
                "full_name": bot_info["full_name"],
                "is_typing": False,
            },
            recipient_user_nos=recipient_user_nos,
        )

    if result:
        await ws_manager.broadcast_chat_event(
            company_no=company_no,
            event_type="chat:message",
            data=result["message"],
            recipient_user_nos=result["recipient_user_nos"],
        )
