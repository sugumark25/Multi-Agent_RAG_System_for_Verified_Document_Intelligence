# app/main.py

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db

# Import API routers
from app.api import (
    auth,
    upload,
    chat,
    analytics,
    admin,
    health,
    tasks,
)


# -------------------------------
# Application Startup Lifecycle
# -------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Starting DocChat AI Server...")

    # Initialize database tables
    init_db()

    print("Database initialized successfully.")

    yield

    print("Shutting down DocChat AI Server...")


# -------------------------------
# FastAPI Application
# -------------------------------
app = FastAPI(
    title="DocChat AI",
    description="Multi-Agent RAG System for Verified Document Intelligence",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)


# -------------------------------
# CORS Configuration
# -------------------------------
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------------------
# Register Routers
# -------------------------------
app.include_router(auth.router, tags=["Authentication"])

app.include_router(upload.router, tags=["Upload"])

app.include_router(chat.router, tags=["Chat"])

app.include_router(
    analytics.router,
    tags=["Analytics"],
)

app.include_router(admin.router, tags=["Admin"])

app.include_router(tasks.router, tags=["Tasks"])

app.include_router(health.router, tags=["Health"])


# -------------------------------
# Root Endpoint
# -------------------------------
@app.get("/")
async def root():
    return {
        "message": "Welcome to DocChat AI API",
        "version": "1.0.0",
        "status": "running",
    }


# -------------------------------
# Health Check Endpoint
# -------------------------------
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "DocChat AI",
        "version": "1.0.0",
    }