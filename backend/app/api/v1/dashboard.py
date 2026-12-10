from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import AuthOtpCode, Company, User, UserTrustedDevice

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company_no = current_user.company_no

    company = (
        db.query(Company)
        .filter(Company.company_no == company_no, Company.is_active == 1)
        .first()
    )
    active_users = (
        db.query(func.count(User.user_no))
        .filter(User.is_active == 1, User.company_no == company_no)
        .scalar()
        or 0
    )
    trusted_devices_count = (
        db.query(func.count(UserTrustedDevice.device_no))
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .scalar()
        or 0
    )
    verified_otps = (
        db.query(func.count(AuthOtpCode.otp_no))
        .filter(
            AuthOtpCode.user_id == current_user.user_no,
            AuthOtpCode.verified_at.isnot(None),
        )
        .scalar()
        or 0
    )

    recent_devices = (
        db.query(UserTrustedDevice)
        .filter(
            UserTrustedDevice.user_id == current_user.user_no,
            UserTrustedDevice.is_active == 1,
            UserTrustedDevice.is_trusted == 1,
        )
        .order_by(UserTrustedDevice.last_login_at.desc())
        .limit(5)
        .all()
    )

    recent_otp_events = (
        db.query(AuthOtpCode)
        .filter(AuthOtpCode.user_id == current_user.user_no)
        .order_by(AuthOtpCode.otp_no.desc())
        .limit(6)
        .all()
    )

    return {
        "company_name": company.company_name if company else "NovaERP",
        "company_no": company_no,
        "kpis": {
            "active_users": active_users,
            "trusted_devices": trusted_devices_count,
            "verified_otps": verified_otps,
            "role": current_user.role,
        },
        "recent_devices": [
            {
                "device_no": d.device_no,
                "device_name": d.device_name,
                "browser": d.browser,
                "os": d.os,
                "ip_address": d.ip_address,
                "last_login_at": d.last_login_at.isoformat() if d.last_login_at else None,
            }
            for d in recent_devices
        ],
        "recent_security_events": [
            {
                "otp_no": e.otp_no,
                "purpose": e.purpose,
                "device_name": e.device_name or "Unknown Device",
                "ip_address": e.ip_address or "127.0.0.1",
                "status": "VERIFIED" if e.verified_at else ("USED" if e.is_used == 1 else "PENDING"),
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in recent_otp_events
        ],
    }
