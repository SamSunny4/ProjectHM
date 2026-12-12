"""Uniform error bodies: {code, message}."""

from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def _response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": code, "message": message})


async def api_error_handler(_request: Request, exc: ApiError) -> JSONResponse:
    return _response(exc.status, exc.code, exc.message)


async def validation_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", []))
    msg = f"invalid request: {loc}: {first.get('msg', 'invalid value')}"
    return _response(422, "validation_error", msg)


async def http_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    status = getattr(exc, "status_code", 500)
    detail = getattr(exc, "detail", "request failed")
    if isinstance(detail, str):
        message = detail
    else:
        message = "request failed"
    code = {401: "unauthorized", 403: "forbidden", 404: "not_found", 405: "method_not_allowed"}.get(
        status, "http_error"
    )
    return _response(status, code, message)


async def unhandled_handler(_request: Request, exc: Exception) -> JSONResponse:
    return _response(500, "internal_error", f"internal error: {type(exc).__name__}")
