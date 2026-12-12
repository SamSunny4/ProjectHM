"""Request schemas. Responses are plain dicts matching the frozen contract."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class SessionRequest(BaseModel):
    role: Literal["visitor", "operator"] = "visitor"
    username: str | None = None
    password: str | None = None


class BookingRequest(BaseModel):
    # A client cannot send totalPaise/price fields: the server prices every order.
    model_config = {"extra": "forbid"}

    product: Literal["single", "pass"]
    slotIds: list[str] = Field(default_factory=list, min_length=1, max_length=2)


class SlotPatch(BaseModel):
    blocked: bool | None = None
    capacity: int | None = None
    reason: str = Field(min_length=1, max_length=500)


class DayBlockRequest(BaseModel):
    blocked: bool
    reason: str = Field(min_length=1, max_length=500)


class CancelRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


class ScanRequest(BaseModel):
    token: str = Field(min_length=1)
    placeId: str = Field(min_length=1)
    direction: Literal["entry", "exit"]
