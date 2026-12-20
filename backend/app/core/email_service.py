import json
import logging
import smtplib
import urllib.error
import urllib.request
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

logger = logging.getLogger("novaerp.email")


def _send_via_resend(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    payload = json.dumps(
        {
            "from": f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>",
            "to": [to_email],
            "subject": subject,
            "text": text_body,
            "html": html_body,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY.strip()}",
            "Content-Type": "application/json",
            "User-Agent": "NovaERP/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 400:
            raise RuntimeError(f"Resend API returned HTTP {resp.status}")


def build_otp_email_html(user_name: str, otp_code: str, device_name: str, ip_address: str, expires_minutes: int) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    </head>
    <body style="margin:0;padding:0;background-color:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
        <tr>
          <td align="center">
            <table width="540" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(15,23,42,0.08);">
              <tr>
                <td style="background:linear-gradient(135deg,#0f172a 0%,#312e81 100%);padding:28px 32px;color:#ffffff;">
                  <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;">NovaERP</div>
                  <div style="font-size:13px;color:#c7d2fe;margin-top:4px;">Enterprise Security Verification</div>
                </td>
              </tr>
              <tr>
                <td style="padding:32px;">
                  <p style="margin:0 0 12px;font-size:15px;color:#334155;">Hello <strong>{user_name}</strong>,</p>
                  <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                    We detected a sign-in attempt from a new device. Use the one-time verification code below to verify your identity and trust this device.
                  </p>
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px;text-align:center;margin-bottom:24px;">
                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#64748b;margin-bottom:8px;">Your Verification Code</div>
                    <div style="font-size:34px;font-weight:800;letter-spacing:0.28em;color:#1e1b4b;font-family:'Courier New',monospace;">{otp_code}</div>
                    <div style="font-size:12px;color:#64748b;margin-top:8px;">Expires in {expires_minutes} minutes</div>
                  </div>
                  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:10px;padding:14px 16px;font-size:13px;color:#475569;margin-bottom:24px;">
                    <tr><td style="padding:4px 0;"><strong>Device:</strong> {device_name}</td></tr>
                    <tr><td style="padding:4px 0;"><strong>IP Address:</strong> {ip_address}</td></tr>
                  </table>
                  <p style="margin:0;font-size:12px;line-height:1.6;color:#94a3b8;">
                    Once verified, this device will be remembered so you won't need an OTP for future logins on it. If you did not attempt to sign in, please change your password immediately.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background:#f8fafc;padding:16px 32px;text-align:center;font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0;">
                  &copy; 2026 NovaERP Enterprise Suite. All rights reserved.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    """


def send_otp_email(
    to_email: str,
    user_name: str,
    otp_code: str,
    device_name: str,
    ip_address: str,
) -> tuple[bool, str]:
    """
    Sends OTP email via Resend HTTPS API (recommended on Render Free Tier where
    outbound SMTP ports 25/465/587 are blocked) or configured SMTP server.
    Falls back to console logging when neither RESEND_API_KEY nor SMTP_HOST is set.
    Returns (delivered, delivery_mode).
    """
    subject = f"{otp_code} is your NovaERP verification code"
    text_body = (
        f"Hello {user_name},\n\n"
        f"Your NovaERP verification code is: {otp_code}\n"
        f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes.\n"
        f"Device: {device_name} (IP: {ip_address})\n\n"
        f"Once verified, this device will be saved as a trusted device."
    )
    html_body = build_otp_email_html(
        user_name=user_name,
        otp_code=otp_code,
        device_name=device_name,
        ip_address=ip_address,
        expires_minutes=settings.OTP_EXPIRE_MINUTES,
    )

    if settings.RESEND_API_KEY.strip():
        try:
            _send_via_resend(to_email, subject, text_body, html_body)
            return True, "resend_api"
        except (urllib.error.URLError, urllib.error.HTTPError, OSError, RuntimeError) as exc:
            logger.error("Resend HTTPS email delivery failed: %s", exc)
            if settings.APP_ENV == "development":
                logger.warning("[NovaERP FALLBACK DEV OTP] %s -> %s", to_email, otp_code)
                return False, "dev_fallback"
            raise

    if not settings.SMTP_HOST:
        logger.warning(
            "\n"
            "========================================================\n"
            "[NovaERP DEV EMAIL OTP] SMTP/Resend not configured.\n"
            f"  To:     {to_email}\n"
            f"  User:   {user_name}\n"
            f"  Device: {device_name} ({ip_address})\n"
            f"  OTP:    {otp_code}\n"
            f"  Valid:  {settings.OTP_EXPIRE_MINUTES} minutes\n"
            "========================================================"
        )
        return False, "dev_console"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
    msg["To"] = to_email

    msg.attach(MIMEText(text_body, "plain"))
    msg.attach(MIMEText(html_body, "html"))

    try:
        with smtplib.SMTP(
            settings.SMTP_HOST,
            settings.SMTP_PORT,
            timeout=settings.SMTP_TIMEOUT_SECONDS,
        ) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        return True, "smtp"
    except Exception as exc:
        logger.error("SMTP email delivery failed: %s", exc)
        if settings.APP_ENV == "development":
            logger.warning("[NovaERP FALLBACK DEV OTP] %s -> %s", to_email, otp_code)
            return False, "dev_fallback"
        raise
