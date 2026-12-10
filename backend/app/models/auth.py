from sqlalchemy import Column, Integer, SmallInteger, String, TIMESTAMP, ForeignKey, UniqueConstraint, text
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import StandardERPModelMixin


class Company(StandardERPModelMixin, Base):
    __tablename__ = "sc_companyinfo"

    company_id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    company_code = Column(String(30), unique=True, nullable=False, index=True)
    company_name = Column(String(150), nullable=False)
    email = Column(String(150), nullable=True)
    phone = Column(String(40), nullable=True)
    address = Column(String(300), nullable=True)
    currency_code = Column(String(10), nullable=False, default="USD", server_default=text("'USD'"))


class User(StandardERPModelMixin, Base):
    __tablename__ = "app_users"

    user_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(180), unique=True, nullable=False, index=True)
    phone = Column(String(40), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False, default="admin", server_default=text("'admin'"))
    avatar_url = Column(String(300), nullable=True)
    last_login_at = Column(TIMESTAMP, nullable=True)

    trusted_devices = relationship("UserTrustedDevice", back_populates="user", cascade="all, delete-orphan")


class UserTrustedDevice(StandardERPModelMixin, Base):
    __tablename__ = "app_trusted_devices"
    __table_args__ = (
        UniqueConstraint("user_id", "device_fingerprint", name="uq_user_device_fingerprint"),
    )

    device_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_id = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    device_fingerprint = Column(String(255), nullable=False, index=True)
    device_name = Column(String(180), nullable=False, default="Unknown Device")
    browser = Column(String(120), nullable=True)
    os = Column(String(120), nullable=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(String(500), nullable=True)
    is_trusted = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
    trusted_at = Column(TIMESTAMP, nullable=True)
    last_login_at = Column(TIMESTAMP, nullable=True)

    user = relationship("User", back_populates="trusted_devices")


class AuthOtpCode(StandardERPModelMixin, Base):
    __tablename__ = "app_otp_codes"

    otp_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    user_id = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    session_token = Column(String(128), unique=True, nullable=False, index=True)
    email = Column(String(180), nullable=False)
    otp_hash = Column(String(128), nullable=False)
    otp_salt = Column(String(64), nullable=False)
    purpose = Column(String(40), nullable=False, default="DEVICE_LOGIN", server_default=text("'DEVICE_LOGIN'"))
    device_fingerprint = Column(String(255), nullable=False)
    device_name = Column(String(180), nullable=True)
    browser = Column(String(120), nullable=True)
    os = Column(String(120), nullable=True)
    ip_address = Column(String(64), nullable=True)
    attempts = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    max_attempts = Column(SmallInteger, nullable=False, default=5, server_default=text("5"))
    is_used = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    expires_at = Column(TIMESTAMP, nullable=False)
    verified_at = Column(TIMESTAMP, nullable=True)
