"""Bilingual walk manifest (imported from the guide build; no TTS endpoint)."""

from __future__ import annotations

from fastapi import APIRouter, Request

from ..walk import read_walk

router = APIRouter(tags=["guide"])


@router.get("/walk", summary="Ordered three-stop, two-language walk manifest")
def get_walk(request: Request) -> dict:
    app = request.app
    settings = app.state.settings
    # The key follows the guide DB's mtime, so an external reset or a new
    # Antigravity version invalidates the cached manifest immediately.
    signature = str(settings.guide_db_path.stat().st_mtime_ns) if settings.guide_db_path.exists() else "none"
    return app.state.cache.get(f"walk:{signature}", lambda: read_walk(settings))
