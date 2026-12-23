import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

from app.config.config import get_settings

logger = logging.getLogger(__name__)


class EmailDeliveryError(RuntimeError):
    pass


def send_email(to: str, subject: str, body: str) -> None:
    s = get_settings()
    if not s.smtp_host or not (s.smtp_from_email or s.smtp_username):
        raise EmailDeliveryError("SMTP is not configured")
    msg = EmailMessage()
    msg["From"] = formataddr((s.smtp_from_name, s.smtp_from_email or s.smtp_username))
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    context = ssl.create_default_context()
    try:
        connection = (
            smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=15, context=context)
            if s.smtp_mode == "ssl"
            else smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15)
        )
        with connection as server:
            if s.smtp_mode == "starttls":
                server.starttls(context=context)
            if s.smtp_username:
                server.login(s.smtp_username, s.smtp_password)
            refused = server.send_message(msg)
            if refused:
                raise EmailDeliveryError("Recipient refused")
    except (OSError, smtplib.SMTPException, ValueError) as exc:
        logger.warning("SMTP request failed (%s)", type(exc).__name__)
        raise EmailDeliveryError("Email could not be delivered") from exc


def send_task_assignment_email(email: str, title: str, description: str):
    send_email(
        email,
        "New DocChat AI task",
        f"Task: {title}\n\n{description}\n\nOpen your dashboard to update its status.",
    )
