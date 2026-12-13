"""Request schemas. Responses are plain dicts matching the frozen contract."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class SessionRequest(BaseModel):
    role: Literal["visitor", "operator", "staff"] = "visitor"
    username: str | None = None
    password: str | None = None


class StaffCreateRequest(BaseModel):
    model_config = {"extra": "forbid"}

    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9._-]+$")
    password: str = Field(min_length=6, max_length=128)
    displayName: str | None = Field(default=None, max_length=64)


class StaffUpdateRequest(BaseModel):
    model_config = {"extra": "forbid"}

    active: bool | None = None
    displayName: str | None = Field(default=None, max_length=64)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    reason: str = Field(min_length=1, max_length=500)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9._-]+$")
    password: str = Field(min_length=6, max_length=128)
    displayName: str | None = Field(default=None, max_length=64)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class CrowdFeedbackRequest(BaseModel):
    model_config = {"extra": "forbid"}

    placeId: str = Field(min_length=1, max_length=64)
    rating: int = Field(ge=1, le=5)
    ticketId: str | None = Field(default=None, max_length=64)
    visitDay: str | None = Field(default=None, max_length=16)
    visitHour: int | None = Field(default=None, ge=0, le=23)
    comment: str | None = Field(default=None, max_length=280)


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


class CrowdIngestRequest(BaseModel):
    model_config = {"extra": "forbid"}

    placeId: str = Field(min_length=1, max_length=64)
    count: int = Field(ge=0, le=50000)
    capacity: int | None = Field(default=None, ge=1, le=50000)
    source: Literal["computer_vision", "geofencing", "prediction", "simulation"]
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    estimated: bool = True
    details: dict[str, Any] | None = None


class YoloSampleRequest(BaseModel):
    placeId: str = Field(default="zoo", min_length=1, max_length=64)


class YoloFrameRequest(BaseModel):
    placeId: str = Field(default="zoo", min_length=1, max_length=64)
    imageBase64: str = Field(min_length=16, max_length=8_000_000)


class GeofencePingRequest(BaseModel):
    placeId: str = Field(default="palace", min_length=1, max_length=64)
    optIn: bool = True
    lng: float | None = Field(default=None, ge=-180.0, le=180.0)
    lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    accuracy: float | None = Field(default=None, ge=0.0, allow_inf_nan=False)
    simulatedVisitors: int | None = Field(default=None, ge=0, le=500)
