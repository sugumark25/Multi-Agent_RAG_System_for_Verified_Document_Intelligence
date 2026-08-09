from app.database.session import Base, engine

# Import models so SQLAlchemy registers all tables
from app import models  # noqa: F401


def init_db() -> None:
    Base.metadata.create_all(bind=engine)

    # Safe schema migration for SQLite
    from sqlalchemy import text
    with engine.connect() as conn:
        # Add is_verified to users
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT 0"))
            conn.commit()
        except Exception:
            pass
        # Add verification_code to users
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN verification_code VARCHAR"))
            conn.commit()
        except Exception:
            pass
        # Add verification_status to documents
        try:
            conn.execute(text("ALTER TABLE documents ADD COLUMN verification_status VARCHAR DEFAULT 'unverified'"))
            conn.commit()
        except Exception:
            pass
        # Add priority to tasks
        try:
            conn.execute(text("ALTER TABLE tasks ADD COLUMN priority VARCHAR DEFAULT 'medium'"))
            conn.commit()
        except Exception:
            pass
        # Add email_status to tasks
        try:
            conn.execute(text("ALTER TABLE tasks ADD COLUMN email_status VARCHAR DEFAULT 'pending'"))
            conn.commit()
        except Exception:
            pass