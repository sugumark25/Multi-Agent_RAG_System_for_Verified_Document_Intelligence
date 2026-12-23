from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import update

from app.api import analytics, auth, chat, documents, health, host, tasks
from app.config.config import get_settings
from app.database import init_db
from app.database.session import SessionLocal
from app.models import Document


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    # Designed for one backend worker. Any unfinished ingestion after a restart
    # is made retryable instead of incorrectly staying in processing forever.
    with SessionLocal() as db:
        db.execute(update(Document).where(Document.status == "processing").values(status="failed"))
        db.commit()
    yield


def create_app():
    settings = get_settings()
    app = FastAPI(title=settings.app_name, version="2.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    for module in (auth, documents, chat, analytics, health, host, tasks):
        app.include_router(module.router)

    @app.get("/")
    def root():
        return {"message": "DocChat AI API", "version": "2.1.0", "status": "running"}

    return app


app = create_app()
