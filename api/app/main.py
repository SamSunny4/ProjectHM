"""FastAPI BFF assembly: middleware, docs, routers and the optional CDC loop."""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import clock, errors, seed
from .bus import EventBus
from .cache import MemoryCache
from .config import Settings
from .db import Store
from .metrics import Metrics
from .routes import admin, bookings, crowd, events, places, session, walk
from .security import TicketSigner

log = logging.getLogger("roamio")


def _seed_if_missing(settings: Settings, store: Store) -> None:
    store.initialise()
    with store.read() as conn:
        row = conn.execute("SELECT value FROM meta WHERE key='day1'").fetchone()
    if row is None:
        seed.reset(settings, store)
    else:
        seed.ensure_attraction_sources(store)
        seed.ensure_current_window(store)


async def flush_cdc_once(store: Store, bus: EventBus, client_factory=None) -> int:
    """Connect/recover if needed and publish pending SQLite change-log rows to JetStream."""
    if not bus.nats_url:
        return 0
    if not bus.is_connected:
        connected = await bus.connect(client_factory=client_factory)
        if not connected:
            return 0
    await bus.start_consumer()

    sent = 0
    with store.read() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT id,scan_id,place_id,direction,committed_at FROM change_log "
                "WHERE published=0 ORDER BY id LIMIT 50"
            ).fetchall()
        ]
    for row in rows:
        if await bus.publish_cdc_async(row):
            with store.write() as (conn, _):
                conn.execute("UPDATE change_log SET published=1 WHERE id=?", (row["id"],))
            sent += 1
        else:
            return sent

    with store.read() as conn:
        crowd_rows = [
            dict(r)
            for r in conn.execute(
                "SELECT id,obs_id,place_id,source,committed_at FROM crowd_change_log "
                "WHERE published=0 ORDER BY id LIMIT 50"
            ).fetchall()
        ]
    for crow in crowd_rows:
        if await bus.publish_crowd_cdc_async(crow):
            with store.write() as (conn, _):
                conn.execute("UPDATE crowd_change_log SET published=1 WHERE id=?", (crow["id"],))
            sent += 1
        else:
            break
    return sent


async def _cdc_loop(app: FastAPI) -> None:
    """Trigger-based CDC: publish committed change-log rows and recover after broker downtime."""
    store, bus = app.state.store, app.state.bus
    while True:
        try:
            await flush_cdc_once(store, bus)
        except Exception as exc:  # keep the demo alive; polling remains the fallback
            log.warning(json.dumps({"event": "cdc_loop_error", "reason": type(exc).__name__}))
        await asyncio.sleep(0.5)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    settings.ensure_dirs()

    store = Store(settings.db_path)
    cache = MemoryCache(settings.cache_ttl)
    metrics = Metrics()
    bus = EventBus(settings.nats_url, settings.nats_subject)
    signer = TicketSigner(settings.signing_secret)
    store.bus, store.metrics = bus, metrics
    _seed_if_missing(settings, store)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if bus.nats_url:
            await bus.connect()
            if bus.is_connected:
                await bus.start_consumer()
        task = asyncio.create_task(_cdc_loop(app)) if bus.nats_url else None
        log.info(json.dumps({"event": "startup", "eventMode": bus.mode, "api": "/api/v1"}))
        try:
            yield
        finally:
            if task is not None:
                task.cancel()
            await bus.close()

    app = FastAPI(
        title="Roamio API",
        description="Demo BFF for timed museum tickets, gate scans and operator controls. "
        "All ticketing and visitor numbers are simulated.",
        version="0.1.0",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )
    app.state.settings = settings
    app.state.store = store
    app.state.cache = cache
    app.state.metrics = metrics
    app.state.bus = bus
    app.state.signer = signer

    app.add_exception_handler(errors.ApiError, errors.api_error_handler)
    app.add_exception_handler(RequestValidationError, errors.validation_handler)
    app.add_exception_handler(StarletteHTTPException, errors.http_exception_handler)
    app.add_exception_handler(Exception, errors.unhandled_handler)

    @app.middleware("http")
    async def context(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
        started = time.perf_counter()
        metrics.request()
        try:
            response = await call_next(request)
        except Exception:
            metrics.error()
            log.exception(
                json.dumps(
                    {
                        "event": "request_failed",
                        "requestId": rid,
                        "method": request.method,
                        "path": request.url.path,
                    }
                )
            )
            raise
        if response.status_code >= 400:
            metrics.error()
        response.headers["X-Request-ID"] = rid
        log.info(
            json.dumps(
                {
                    "event": "request",
                    "requestId": rid,
                    "method": request.method,
                    "path": request.url.path,
                    "status": response.status_code,
                    "durationMs": round((time.perf_counter() - started) * 1000, 2),
                }
            )
        )
        return response

    api = "/api/v1"
    app.include_router(session.router, prefix=api)
    app.include_router(places.router, prefix=api)
    app.include_router(crowd.router, prefix=api)
    app.include_router(bookings.router, prefix=api)
    app.include_router(walk.router, prefix=api)
    app.include_router(admin.router, prefix=api)
    app.include_router(events.router, prefix=api)

    @app.get("/api/v1/docs", include_in_schema=False)
    def docs_alias():
        return RedirectResponse("/docs")

    @app.get("/", include_in_schema=False)
    def root():
        return {
            "name": "Roamio API",
            "demoData": True,
            "api": "/api/v1",
            "docs": "/docs",
            "openapi": "/openapi.json",
        }

    @app.get("/health", include_in_schema=False)
    def health():
        with store.read() as conn:
            row = conn.execute("SELECT value FROM meta WHERE key='demo_now_utc'").fetchone()
            demo_now = clock.utc_iso(clock.demo_now(conn)) if row else None
        return {"ok": True, "demoNow": demo_now}

    return app


app = create_app()
