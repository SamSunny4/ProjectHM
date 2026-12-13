"""Opt-in, short-lived GPS check-ins at mapped outdoor venues."""

from __future__ import annotations

import math
import time

from .. import auth, clock
from ..errors import ApiError
from . import crowd

CHECK_IN_MINUTES = 5
MAX_ACCURACY_METERS = 50
METERS_PER_DEGREE = math.pi * 6371000 / 180

# Approximate polygons for venue-wide outdoor check-ins.
GEOFENCE_ZONES: dict[str, dict] = {
    "palace": {
        "polygon": [
            (76.9566, 8.5094),
            (76.9596, 8.5094),
            (76.9598, 8.5112),
            (76.9587, 8.5122),
            (76.9568, 8.5119),
        ],
        "capacity": 100,
    },
    "zoo": {
        "polygon": [
            (76.9532, 8.5108),
            (76.9550, 8.5108),
            (76.95518, 8.50998),
            (76.95595, 8.50998),
            (76.95612, 8.5108),
            (76.9566, 8.5108),
            (76.9568, 8.5135),
            (76.9542, 8.5138),
            (76.9530, 8.5126),
        ],
        "capacity": 100,
    },
}


def point_in_polygon(lng: float, lat: float, polygon: list[tuple[float, float]]) -> bool:
    """Ray-casting check for whether (lng, lat) lies inside a GeoJSON-order polygon."""
    inside = False
    n = len(polygon)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        intersects = ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


def boundary_distance(lng: float, lat: float, polygon: list[tuple[float, float]]) -> float:
    """Distance to the nearest edge using a local projection for these small polygons."""
    lng_scale = METERS_PER_DEGREE * math.cos(math.radians(lat))
    points = [((x - lng) * lng_scale, (y - lat) * METERS_PER_DEGREE) for x, y in polygon]
    distances = []
    for (x, y), (next_x, next_y) in zip(points, points[1:] + points[:1], strict=True):
        dx, dy = next_x - x, next_y - y
        fraction = max(0.0, min(1.0, -(x * dx + y * dy) / (dx * dx + dy * dy)))
        distances.append(math.hypot(x + fraction * dx, y + fraction * dy))
    return min(distances)


def _zone(place_id: str) -> dict:
    zone = GEOFENCE_ZONES.get(place_id)
    if zone is None:
        supported = ", ".join(GEOFENCE_ZONES)
        raise ApiError(422, "geofence_unsupported", f"geofencing is configured only for open spaces ({supported})")

    return zone


def check_in_counts(store) -> dict:
    """Return live aggregates without caching them past check-in expiry."""
    by_place = dict.fromkeys(GEOFENCE_ZONES, 0)
    with store.read() as conn:
        rows = conn.execute(
            "SELECT place_id, COUNT(*) AS n FROM geofence_pings "
            "WHERE inside=1 AND simulated=0 AND expires_at>? GROUP BY place_id",
            (int(time.time()),),
        ).fetchall()
    for row in rows:
        if row["place_id"] in by_place:
            by_place[row["place_id"]] = row["n"]
    return {"windowMinutes": CHECK_IN_MINUTES, "byPlace": by_place}


def check_in_status(store, session_id: str) -> dict:
    with store.read() as conn:
        row = conn.execute(
            "SELECT place_id FROM geofence_pings WHERE session_hash=? "
            "AND inside=1 AND simulated=0 AND expires_at>? LIMIT 1",
            (auth.session_fingerprint(session_id), int(time.time())),
        ).fetchone()
    return {"placeId": row["place_id"] if row else None}


def process_ping(store, session_id: str, body) -> dict:
    polygon = _zone(body.placeId)["polygon"]
    inside = False
    if body.optIn:
        if body.lng is None or body.lat is None or body.accuracy is None:
            raise ApiError(422, "gps_required", "A device location and its accuracy are required.")
        if body.accuracy > MAX_ACCURACY_METERS:
            raise ApiError(422, "gps_accuracy", "Location is too imprecise. Try again outdoors with precise location.")
        if boundary_distance(body.lng, body.lat, polygon) <= body.accuracy:
            raise ApiError(422, "gps_boundary", "Location overlaps the venue boundary. Try again farther inside.")
        inside = point_in_polygon(body.lng, body.lat, polygon)

    session_hash = auth.session_fingerprint(session_id)
    with store.write() as (conn, events):
        now = int(time.time())
        conn.execute("DELETE FROM geofence_pings WHERE expires_at IS NULL OR expires_at <= ?", (now,))
        if inside:
            if conn.execute("SELECT 1 FROM sessions WHERE id=?", (session_id,)).fetchone() is None:
                raise ApiError(401, "unauthorized", "A valid visitor session is required.")
            conn.execute("DELETE FROM geofence_pings WHERE session_hash=?", (session_hash,))
            conn.execute(
                "INSERT INTO geofence_pings(session_hash, place_id, inside, pinged_at, expires_at) "
                "VALUES(?,?,1,?,?)",
                (session_hash, body.placeId, clock.wall_iso(), now + CHECK_IN_MINUTES * 60),
            )
            events.append({"type": "refresh", "placeId": body.placeId, "source": "geofencing", "at": clock.wall_iso()})
        else:
            removed = conn.execute(
                "DELETE FROM geofence_pings WHERE session_hash=? AND place_id=?",
                (session_hash, body.placeId),
            )
            if removed.rowcount:
                events.append(
                    {"type": "refresh", "placeId": body.placeId, "source": "geofencing", "at": clock.wall_iso()}
                )
    return {"placeId": body.placeId, "inside": inside, "zoneMode": "polygon"}


def publish_demo(store, cache, body) -> dict:
    """Publish the operator's simulation without adding a live GPS check-in."""
    zone = _zone(body.placeId)
    sim_count = body.simulatedVisitors
    count = min(zone["capacity"], sim_count + int(body.optIn))
    result = crowd.record_observation(
        store,
        cache,
        place_id=body.placeId,
        count=count,
        capacity=zone["capacity"],
        source="geofencing",
        confidence=0.5,
        details={"simulatedVisitors": sim_count, "simulatedCheckIns": int(body.optIn)},
    )
    return {"count": count, "simulatedVisitors": sim_count, "primary": result["primary"]}
