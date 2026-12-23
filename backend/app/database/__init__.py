from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.config.config import ROOT, get_settings
from app.database.session import Base, get_engine


def init_db():
    from app import models  # noqa: F401

    engine = get_engine()
    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    managed = {t.name for t in Base.metadata.sorted_tables}
    if existing & managed and "alembic_version" not in existing and get_settings().app_env != "test":
        raise RuntimeError("Unversioned database detected. Use a new SQLite file; back up legacy data first.")
    if get_settings().app_env == "test":
        Base.metadata.create_all(engine)
        return
    cfg = Config(str(ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(ROOT / "migrations"))
    command.upgrade(cfg, "head")
    inspector = inspect(engine)
    for table in Base.metadata.sorted_tables:
        present = {c["name"] for c in inspector.get_columns(table.name)}
        missing = set(table.columns.keys()) - present
        if missing:
            raise RuntimeError(f"Database schema is incompatible: {table.name}.")
