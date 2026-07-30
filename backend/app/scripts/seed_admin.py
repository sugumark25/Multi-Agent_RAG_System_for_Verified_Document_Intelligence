"""
Create the default admin user if it does not exist.
Run:
    python -m app.scripts.seed_admin
"""

from app.database.session import SessionLocal
from app.database.__init__ import init_db
from app.models import User
from app.config.security import hash_password
from app.file_store import create_user as create_file_store_user, get_user_by_email

# Fixed admin credentials
ADMIN_EMAIL = "sugumark1206@gmail.com"
ADMIN_PASSWORD = "Admin@123"
ADMIN_NAME = "System Administrator"


def main():
    init_db()

    db = SessionLocal()

    try:
        user = db.query(User).filter(User.email == ADMIN_EMAIL).first()

        if user:
            user.role = "admin"
            user.is_verified = True
            print(f"Admin user already exists: {ADMIN_EMAIL}")
        else:
            user = User(
                email=ADMIN_EMAIL,
                hashed_password=hash_password(ADMIN_PASSWORD),
                full_name=ADMIN_NAME,
                role="admin",
                is_verified=True,
            )

            db.add(user)
            print(f"Created admin user: {ADMIN_EMAIL}")

        db.commit()

        existing_file_store_user = get_user_by_email(ADMIN_EMAIL)
        if existing_file_store_user:
            print(f"Admin user already exists in file store: {ADMIN_EMAIL}")
        else:
            create_file_store_user(
                email=ADMIN_EMAIL,
                password_hash=hash_password(ADMIN_PASSWORD),
                full_name=ADMIN_NAME,
                role="admin",
            )
            print(f"Created admin user in file store: {ADMIN_EMAIL}")

    finally:
        db.close()


if __name__ == "__main__":
    main()