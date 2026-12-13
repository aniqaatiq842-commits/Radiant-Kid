
import os
import logging
import secrets
import sqlite3

from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

load_dotenv(BASE_DIR / ".env")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("radiant-kid")

APP_NAME = "Radiant Kid"
APP_VERSION = "2.2.0"

DATABASE_PATH = BASE_DIR / "radiant_kid.db"

SESSION_COOKIE = "radiant_kid_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 30

COOKIE_SECURE = (
    os.getenv("COOKIE_SECURE", "false").lower() == "true"
)


# Import after loading environment variables
from tools.gemini_agent import (
    chat_with_captain,
    generate_activity,
    gemini_is_configured,
)


app = FastAPI(
    title=APP_NAME,
    description="AI-powered learning companion for children.",
    version=APP_VERSION,
)
from tools.wellknown_agent import router as wellknown_router

app.include_router(wellknown_router)


# --------------------------------------------------
# DATABASE
# --------------------------------------------------

def get_db_connection():
    """Create a connection to the SQLite database."""
    connection = sqlite3.connect(
        str(DATABASE_PATH),
        timeout=10
    )

    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    """Create the activity progress table if it does not exist."""

    with get_db_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS activity_progress (
                session_id TEXT NOT NULL,
                activity_key TEXT NOT NULL,
                activity_name TEXT NOT NULL,
                completed_steps INTEGER NOT NULL DEFAULT 0,
                total_steps INTEGER NOT NULL,
                is_completed INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

                PRIMARY KEY (session_id, activity_key)
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_progress_session
            ON activity_progress(session_id)
        """)

        connection.commit()

    logger.info("Radiant Kid SQLite database initialized.")


# Initialize database when the application starts
initialize_database()


# --------------------------------------------------
# SESSION MANAGEMENT
# --------------------------------------------------

def get_or_create_session(
    request: Request,
    response: Response
):
    """
    Give each browser session a separate random identifier.

    The identifier is stored in an HTTP-only cookie.
    """

    session_id = request.cookies.get(SESSION_COOKIE)

    if not session_id or len(session_id) > 100:
        session_id = secrets.token_urlsafe(32)

        response.set_cookie(
            key=SESSION_COOKIE,
            value=session_id,
            max_age=SESSION_MAX_AGE,
            httponly=True,
            secure=COOKIE_SECURE,
            samesite="lax",
            path="/"
        )

    return session_id


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

    history: list[ChatMessage] = Field(
        default_factory=list,
        max_length=8
    )


class ActivityRequest(BaseModel):
    activity_name: str = Field(
        min_length=2,
        max_length=100
    )

    age: int = Field(
        default=8,
        ge=6,
        le=12
    )


class ProgressRequest(BaseModel):
    activity_key: str = Field(
        min_length=1,
        max_length=80,
        pattern=r"^[a-zA-Z0-9_-]+$"
    )

    activity_name: str = Field(
        min_length=1,
        max_length=100
    )

    completed_steps: int = Field(
        ge=0,
        le=20
    )

    total_steps: int = Field(
        ge=1,
        le=20
    )

    is_completed: bool = False


# --------------------------------------------------
# FRONTEND
# --------------------------------------------------

if STATIC_DIR.exists():
    app.mount(
        "/static",
        StaticFiles(directory=str(STATIC_DIR)),
        name="static"
    )


@app.get("/", include_in_schema=False)
async def homepage():
    index_file = STATIC_DIR / "index.html"

    if index_file.exists():
        return FileResponse(index_file)

    return {
        "application": APP_NAME,
        "message": "Radiant Kid backend is running!"
    }


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "application": APP_NAME,
        "version": APP_VERSION
    }


@app.get("/api/info")
async def application_info():
    return {
        "name": APP_NAME,
        "version": APP_VERSION,
        "ai_provider": "Gemini",
        "tool_discovery": "Wellknown",
        "database": "SQLite",
        "features": [
            "StepWise",
            "FeelingsBridge",
            "MyRoutine",
            "LearnMyWay",
            "Kids Chief"
        ]
    }


# --------------------------------------------------
# GEMINI STATUS
# --------------------------------------------------

@app.get("/api/ai/status")
async def ai_status():
    configured = gemini_is_configured()

    return {
        "provider": "Gemini",
        "configured": configured,
        "model": os.getenv(
            "GEMINI_MODEL",
            "gemini-3.5-flash-lite"
        ),
        "message": (
            "API key detected."
            if configured
            else "API key is missing."
        )
    }


# --------------------------------------------------
# GEMINI CHAT
# --------------------------------------------------

@app.post("/api/chat")
async def captain_chat(request: ChatRequest):

    if not gemini_is_configured():
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing. Check your .env file."
        )

    try:
        history = [
            item.model_dump()
            for item in request.history
        ]

        answer = await run_in_threadpool(
            chat_with_captain,
            request.message.strip(),
            history
        )

        return {
            "success": True,
            "assistant": "Kids Chief",
            "reply": answer
        }

    except Exception as error:
        logger.exception("Gemini chat request failed")

        raise HTTPException(
            status_code=502,
            detail=(
                f"Gemini chat failed: "
                f"{type(error).__name__}: {error}"
            )
        )


# --------------------------------------------------
# GEMINI ACTIVITY GENERATION
# --------------------------------------------------

@app.post("/api/activity/generate")
async def create_activity(request: ActivityRequest):

    if not gemini_is_configured():
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing. Check your .env file."
        )

    try:
        activity = await run_in_threadpool(
            generate_activity,
            request.activity_name.strip(),
            request.age
        )

        return {
            "success": True,
            "activity": activity,
            "generated_by": "Gemini"
        }

    except Exception as error:
        logger.exception("Activity generation failed")

        raise HTTPException(
            status_code=502,
            detail=(
                f"Activity generation failed: "
                f"{type(error).__name__}: {error}"
            )
        )


# --------------------------------------------------
# SQLITE: GET SAVED PROGRESS
# --------------------------------------------------

@app.get("/api/progress")
async def get_progress(
    request: Request,
    response: Response
):
    """Return progress belonging only to this browser session."""

    session_id = get_or_create_session(request, response)

    try:
        with get_db_connection() as connection:
            rows = connection.execute(
                """
                SELECT
                    activity_key,
                    activity_name,
                    completed_steps,
                    total_steps,
                    is_completed,
                    updated_at
                FROM activity_progress
                WHERE session_id = ?
                ORDER BY updated_at DESC
                """,
                (session_id,)
            ).fetchall()

        activities = [
            {
                "activity_key": row["activity_key"],
                "activity_name": row["activity_name"],
                "completed_steps": row["completed_steps"],
                "total_steps": row["total_steps"],
                "is_completed": bool(row["is_completed"]),
                "updated_at": row["updated_at"]
            }
            for row in rows
        ]

        return {
            "success": True,
            "activities": activities,
            "total_activities": len(activities)
        }

    except sqlite3.Error:
        logger.exception("Could not retrieve activity progress")

        raise HTTPException(
            status_code=500,
            detail="Could not retrieve saved progress."
        )


# --------------------------------------------------
# SQLITE: SAVE ACTIVITY PROGRESS
# --------------------------------------------------

@app.post("/api/progress")
async def save_progress(
    data: ProgressRequest,
    request: Request,
    response: Response
):
    """Save activity progress for the current browser session."""

    if data.completed_steps > data.total_steps:
        raise HTTPException(
            status_code=422,
            detail="Completed steps cannot exceed total steps."
        )

    session_id = get_or_create_session(request, response)

    try:
        with get_db_connection() as connection:

            connection.execute(
                """
                INSERT INTO activity_progress (
                    session_id,
                    activity_key,
                    activity_name,
                    completed_steps,
                    total_steps,
                    is_completed,
                    updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)

                ON CONFLICT(session_id, activity_key)
                DO UPDATE SET
                    activity_name = excluded.activity_name,
                    completed_steps = excluded.completed_steps,
                    total_steps = excluded.total_steps,
                    is_completed = excluded.is_completed,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (
                    session_id,
                    data.activity_key,
                    data.activity_name,
                    data.completed_steps,
                    data.total_steps,
                    int(data.is_completed)
                )
            )

            connection.commit()

        return {
            "success": True,
            "message": "Activity progress saved.",
            "activity_key": data.activity_key,
            "completed_steps": data.completed_steps,
            "total_steps": data.total_steps,
            "is_completed": data.is_completed
        }

    except sqlite3.Error:
        logger.exception("Could not save activity progress")

        raise HTTPException(
            status_code=500,
            detail="Could not save activity progress."
        )


# --------------------------------------------------
# START APPLICATION
# --------------------------------------------------

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=int(os.getenv("PORT", "8000")),
        reload=True
    )
