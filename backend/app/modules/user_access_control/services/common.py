"""Small shared helpers for UAC services."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, TypeVar

from fastapi import HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.auth import User

T = TypeVar("T")


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.isoformat(timespec="seconds")
    if isinstance(value, date):
        return value.isoformat()
    return str(value)


def flag(value: bool | int | None) -> int:
    return 1 if value else 0


def client_ip(request: Request | None) -> str | None:
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


def get_or_404(db: Session, model: type[T], pk: int, company_no: int, label: str) -> T:
    obj = db.get(model, pk)
    if obj is None or getattr(obj, "company_no", company_no) != company_no:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{label} not found.")
    return obj


def flush_or_conflict(db: Session, label: str) -> None:
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{label} conflicts with an existing record or violates a data rule.",
        ) from exc


def stamp(obj: Any, actor: User, *, created: bool) -> None:
    if created:
        obj.created_by = actor.user_no
        obj.company_no = actor.company_no
    else:
        obj.updated_by = actor.user_no
        obj.update_at = utcnow()


def company_users(db: Session, company_no: int) -> dict[int, User]:
    return {
        u.user_no: u
        for u in db.query(User).filter(User.company_no == company_no, User.role != "bot").all()
    }
