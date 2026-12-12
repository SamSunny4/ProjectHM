"""P2 GPS geofencing for open public spaces (opt-in tracking + simulated visitors)."""

from __future__ import annotations

import hashlib
import math

from .. import clock
from ..errors import ApiError
from . import crowd

# Approximate centers and radii (meters) for open public spaces.
GEOFENCE_ZONES: dict[str, dict] = {
    "palace": {
        "name": "Kanakakkunnu Palace grounds",
        "lng": 76.95810,
        "lat": 8.51068,
        "radiusMeters": 240.0,
        "defaultSimulatedVisitors": 78,
        "capacity": 100,
    },
    "zoo": {
        "name": "Thiruvananthapuram Zoo & Gardens",
        "lng": 76.95500,
        "lat": 8.51200,
        "radiusMeters": 260.0,
        "defaultSimulatedVisitors": 48,
        "capacity": 100,
    },
}


def haversine_meters(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    """Great-circle distance in meters between two WGS84 points."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def process_ping(store, cache, session_id: str, body) -> dict:
    """Update anonymized opt-in geofence state and publish aggregate geofencing occupancy."""
    zone = GEOFENCE_ZONES.get(body.placeId)
    if zone is None:
        supported = ", ".join(GEOFENCE_ZONES)
        raise ApiError(422, "geofence_unsupported", f"geofencing is configured only for open spaces ({supported})")

    if body.lng is not None and body.lat is not None:
        distance = haversine_meters(body.lng, body.lat, zone["lng"], zone["lat"])
    else:
        distance = 0.0 if body.optIn else zone["radiusMeters"] + 100.0

    inside = bool(body.optIn and distance <= zone["radiusMeters"])
    session_hash = hashlib.sha256(session_id.encode("utf-8")).hexdigest()[:24]
    sim_count = (
        int(body.simulatedVisitors)
        if body.simulatedVisitors is not None
        else int(zone["defaultSimulatedVisitors"])
    )

    with store.write() as (conn, _events):
        if body.optIn:
            conn.execute(
                "INSERT INTO geofence_pings(session_hash, place_id, inside, simulated, pinged_at) "
                "VALUES(?,?,?,0,?) "
                "ON CONFLICT(session_hash, place_id) DO UPDATE "
                "SET inside=excluded.inside, pinged_at=excluded.pinged_at",
                (session_hash, body.placeId, int(inside), clock.wall_iso()),
            )
        else:
            conn.execute(
                "DELETE FROM geofence_pings WHERE session_hash=? AND place_id=?",
                (session_hash, body.placeId),
            )
        opt_in_inside = conn.execute(
            "SELECT COUNT(*) AS n FROM geofence_pings WHERE place_id=? AND inside=1",
            (body.placeId,),
        ).fetchone()["n"]

    total_count = min(zone["capacity"], max(0, sim_count + int(opt_in_inside)))
    confidence = round(min(0.92, 0.72 + min(0.20, int(opt_in_inside) * 0.04)), 2)

    ingest_res = crowd.record_observation(
        store,
        cache,
        place_id=body.placeId,
        count=total_count,
        capacity=zone["capacity"],
        source="geofencing",
        confidence=confidence,
        estimated=True,
        details={
            "optInVisitors": int(opt_in_inside),
            "simulatedVisitors": sim_count,
            "radiusMeters": zone["radiusMeters"],
        },
    )

    return {
        "placeId": body.placeId,
        "optIn": bool(body.optIn),
        "inside": inside,
        "distanceMeters": round(distance, 1),
        "optInVisitors": int(opt_in_inside),
        "simulatedVisitors": sim_count,
        "count": total_count,
        "source": "geofencing",
        "confidence": confidence,
        "estimated": True,
        "primary": ingest_res["primary"],
    }
