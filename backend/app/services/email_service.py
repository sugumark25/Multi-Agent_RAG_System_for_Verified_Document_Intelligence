import smtplib
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from pathlib import Path
from app.config.config import settings

# Determine the log path relative to base directory
LOG_DIR = Path(__file__).resolve().parent.parent.parent
DEBUG_EMAIL_LOG = LOG_DIR / "email_debug.log"

def log_email_locally(to_email: str, subject: str, text_content: str, html_content: str) -> None:
    """Logs the email to a local debug log file and console in development."""
    log_message = (
        f"\n=================== DEBUG EMAIL SENT ===================\n"
        f"To: {to_email}\n"
        f"Subject: {subject}\n"
        f"Body:\n{text_content}\n"
        f"========================================================\n"
    )
    print(log_message)
    try:
        with open(DEBUG_EMAIL_LOG, "a", encoding="utf-8") as f:
            f.write(log_message)
    except Exception as e:
        print(f"Failed to write email debug log: {e}")

def send_email(to_email: str, subject: str, html_body: str, text_body: str) -> bool:
    """Sends an email via SMTP or falls back to logging if not fully configured."""
    host = settings.smtp_host
    port = settings.smtp_port
    username = settings.smtp_username
    password = settings.smtp_password
    from_email = settings.smtp_from_email or username

    if not host or not username:
        # Fallback to local logging
        log_email_locally(to_email, subject, text_body, html_body)
        return True

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.smtp_from_name} <{from_email}>"
        msg["To"] = to_email

        part1 = MIMEText(text_body, "plain")
        part2 = MIMEText(html_body, "html")
        msg.attach(part1)
        msg.attach(part2)

        server = smtplib.SMTP(host, port)
        server.starttls()
        if password:
            server.login(username, password)
        server.sendmail(from_email, to_email, msg.as_string())
        server.quit()
        return True
    except Exception as e:
        print(f"SMTP email send failed: {e}. Falling back to logging.")
        log_email_locally(to_email, subject, text_body, html_body)
        return False

def send_verification_email(email: str, otp_code: str) -> bool:
    """Sends the 6-digit verification code (OTP) for login/registration verification."""
    subject = f"Verify your {settings.app_name} Account"
    
    text_body = (
        f"Welcome to {settings.app_name}!\n\n"
        f"Your verification code is: {otp_code}\n\n"
        f"Please enter this code on the verification portal to activate your account. "
        f"This code will expire shortly.\n"
    )
    
    html_body = f"""
    <html>
      <body style="font-family: Arial, sans-serif; background-color: #f4f6f8; padding: 20px; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; padding: 30px; border: 1px solid #e1e4e8; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
          <h2 style="color: #cda869; font-family: Georgia, serif; border-bottom: 2px solid #e1e4e8; padding-bottom: 10px;">Account Verification</h2>
          <p style="font-size: 14px; line-height: 1.6;">Thank you for registering with <strong>{settings.app_name}</strong>.</p>
          <p style="font-size: 14px; line-height: 1.6;">Please use the following 6-digit verification code to activate your account:</p>
          <div style="background-color: #f7f9fa; border: 1px dashed #cda869; padding: 15px; border-radius: 4px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #0b1e22; font-family: monospace;">{otp_code}</span>
          </div>
          <p style="font-size: 12px; color: #777; line-height: 1.6;">If you did not make this request, you can safely ignore this email.</p>
        </div>
      </body>
    </html>
    """
    return send_email(email, subject, html_body, text_body)

def send_task_assignment_email(user_email: str, task_title: str, task_desc: str, assigner_name: str) -> bool:
    """Sends an email notification when a task is assigned to a user."""
    subject = f"New Task Assigned: {task_title}"
    
    text_body = (
        f"Hello,\n\n"
        f"A new task has been assigned to you in {settings.app_name} by {assigner_name}.\n\n"
        f"Task Title: {task_title}\n"
        f"Description: {task_desc or 'No description provided.'}\n\n"
        f"Please check your dashboard to update its status.\n"
    )
    
    html_body = f"""
    <html>
      <body style="font-family: Arial, sans-serif; background-color: #f4f6f8; padding: 20px; color: #333;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; padding: 30px; border: 1px solid #e1e4e8; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
          <h2 style="color: #cda869; font-family: Georgia, serif; border-bottom: 2px solid #e1e4e8; padding-bottom: 10px;">New Task Assignment</h2>
          <p style="font-size: 14px; line-height: 1.6;">You have been assigned a new task by <strong>{assigner_name}</strong>.</p>
          <div style="background-color: #f7f9fa; border-left: 4px solid #cda869; padding: 15px; border-radius: 4px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #0b1e22;">{task_title}</h3>
            <p style="font-size: 13px; color: #555; white-space: pre-wrap; line-height: 1.5;">{task_desc or 'No description provided.'}</p>
          </div>
          <p style="font-size: 14px; line-height: 1.6;">Please log in to your dashboard to review and manage this task.</p>
        </div>
      </body>
    </html>
    """
    return send_email(user_email, subject, html_body, text_body)
