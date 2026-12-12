"""Import and validate the bilingual walk manifest into TinyDB."""

from __future__ import annotations

from datetime import UTC, datetime

from tinydb import Query, TinyDB

from .errors import ApiError

STOP_ORDER = ["napier", "gallery", "palace"]
LOCALES = {"en-IN", "ml-IN"}

# Used only when Antigravity's guide/content/walk.json is not present yet.
FALLBACK = {
    "version": "seed-1",
    "routeUrl": "/map/walk.geojson",
    "stops": [
        {
            "id": "napier",
            "name": "Napier Museum",
            "sourceUrl": "https://www.napiermuseum.org/history",
            "imageUrl": "/map/napier.svg",
            "tracks": {
                "en-IN": {
                    "transcript": (
                        "Look up at the roof of Napier Museum. Let your eyes follow it from one end to the "
                        "other. The architect, Robert Chisholm, drew inspiration from Kerala’s traditional "
                        "buildings. This museum building opened its doors to the public in eighteen eighty."
                    ),
                    "baseUrl": "/guide/audio/napier/en-IN.mp3",
                },
                "ml-IN": {
                    "transcript": (
                        "നേപ്പിയർ മ്യൂസിയത്തിന്റെ മേൽക്കൂരയിലേക്ക് ഒന്നു നോക്കൂ. ഒരറ്റം മുതൽ മറ്റേ അറ്റം "
                        "വരെ കണ്ണോടിക്കൂ. ഈ കെട്ടിടം രൂപകൽപ്പന ചെയ്ത റോബർട്ട് ചിഷോമിന് പ്രചോദനമായത് "
                        "കേരളത്തിന്റെ പരമ്പരാഗത വാസ്തുശൈലിയാണ്. ആയിരത്തി എണ്ണൂറ്റി എൺപതിലാണ് ഈ "
                        "കെട്ടിടം പൊതുജനങ്ങൾക്കായി തുറന്നത്."
                    ),
                    "baseUrl": "/guide/audio/napier/ml-IN.mp3",
                },
            },
        },
        {
            "id": "gallery",
            "name": "Sree Chithra Art Gallery",
            "sourceUrl": (
                "https://museumandzoo.kerala.gov.in/eng/index.php/institution/"
                "thiruvananthapuram/sree-chithra-art-gallery"
            ),
            "imageUrl": "/map/gallery.svg",
            "tracks": {
                "en-IN": {
                    "transcript": (
                        "Sree Chithra Art Gallery first welcomed visitors in nineteen thirty-five. Among "
                        "its best-known works are paintings by Raja Ravi Varma. Choose a painting that "
                        "catches your eye. Where does the light fall first, and where does it lead you next?"
                    ),
                    "baseUrl": "/guide/audio/gallery/en-IN.mp3",
                },
                "ml-IN": {
                    "transcript": (
                        "ആയിരത്തി തൊള്ളായിരത്തി മുപ്പത്തിയഞ്ചിലാണ് ശ്രീചിത്ര ആർട്ട് ഗാലറി തുറന്നത്. "
                        "ഇവിടത്തെ പ്രധാന ആകർഷണങ്ങളിലൊന്നാണ് രാജാ രവിവർമ്മയുടെ ചിത്രങ്ങൾ. "
                        "നിങ്ങളുടെ കണ്ണിൽപ്പെട്ട ഒരു ചിത്രം തിരഞ്ഞെടുക്കൂ. അതിൽ വെളിച്ചം ആദ്യം "
                        "പതിക്കുന്നത് എവിടെയാണ്? പിന്നെ നിങ്ങളുടെ നോട്ടം എങ്ങോട്ടാണ് നീങ്ങുന്നത്?"
                    ),
                    "baseUrl": "/guide/audio/gallery/ml-IN.mp3",
                },
            },
        },
        {
            "id": "palace",
            "name": "Kanakakkunnu Palace grounds",
            "sourceUrl": "https://www.keralatourism.org/kerala-article/2022/kanakakunnu-palace/1151",
            "imageUrl": "/map/palace.svg",
            "tracks": {
                "en-IN": {
                    "transcript": (
                        "Take a moment to listen to the sounds around Kanakakkunnu Palace. These grounds "
                        "have hosted classical dance performances that draw audiences from across India. "
                        "Imagine the evening before a performance, when the crowd falls quiet and the "
                        "first notes of music begin."
                    ),
                    "baseUrl": "/guide/audio/palace/en-IN.mp3",
                },
                "ml-IN": {
                    "transcript": (
                        "കനകക്കുന്ന് കൊട്ടാരത്തിന് ചുറ്റുമുള്ള ശബ്ദങ്ങൾക്കായി ഒന്നു കാതോർക്കൂ. ഇവിടെ "
                        "അരങ്ങേറുന്ന ശാസ്ത്രീയ നൃത്തം കാണാൻ ഇന്ത്യയുടെ പല ഭാഗങ്ങളിൽനിന്നും ആളുകൾ "
                        "എത്താറുണ്ട്. ഒരു നൃത്തസന്ധ്യ സങ്കൽപ്പിച്ചുനോക്കൂ. സദസ്സ് നിശ്ശബ്ദമാകുന്നു. "
                        "സംഗീതത്തിന്റെ ആദ്യസ്വരങ്ങൾ കേട്ടുതുടങ്ങുന്നു."
                    ),
                    "baseUrl": "/guide/audio/palace/ml-IN.mp3",
                },
            },
        },
    ],
}


def _same_origin_path(value, field: str, errors: list[str]) -> str:
    if not isinstance(value, str) or not value.startswith("/") or value.startswith("//"):
        errors.append(f"{field} must be a same-origin absolute path")
        return ""
    if "?" in value or "#" in value:
        errors.append(f"{field} must not contain a query or fragment")
    return value


def validate_manifest(doc: object) -> dict:
    """Return a normalized public manifest or raise a 422 ApiError."""
    errors: list[str] = []
    if not isinstance(doc, dict):
        raise ApiError(422, "walk_invalid", "walk manifest must be a JSON object")

    version = doc.get("version")
    if not isinstance(version, str) or not version.strip():
        errors.append("version must be a non-empty string")
    if doc.get("routeUrl") != "/map/walk.geojson":
        errors.append("routeUrl must be /map/walk.geojson")

    for key, value in doc.items():
        if key not in {"version", "routeUrl", "stops"} and isinstance(value, str):
            if value.startswith(("http://", "https://", "//")) and "audio" in key.lower():
                errors.append(f"remote audio is not allowed in field {key}")

    stops = doc.get("stops")
    if not isinstance(stops, list) or len(stops) != 3:
        errors.append("stops must contain exactly three entries")
        stops = []
    elif [s.get("id") for s in stops if isinstance(s, dict)] != STOP_ORDER:
        errors.append("stops must be ordered napier, gallery, palace")

    normalized_stops = []
    for stop in stops:
        if not isinstance(stop, dict):
            errors.append("each stop must be an object")
            continue
        sid = stop.get("id")
        name = stop.get("name")
        source = stop.get("sourceUrl")
        image = stop.get("imageUrl")
        if not isinstance(sid, str) or not sid:
            errors.append("stop id must be a non-empty string")
        if not isinstance(name, str) or not name:
            errors.append(f"{sid}: name must be a non-empty string")
        if not isinstance(source, str) or not source.startswith(("http://", "https://")):
            errors.append(f"{sid}: sourceUrl must be an absolute link")
        if not isinstance(image, str) or not image.startswith("/") or image.startswith("//"):
            errors.append(f"{sid}: imageUrl must be a same-origin path")

        tracks = stop.get("tracks")
        if not isinstance(tracks, dict) or set(tracks) != LOCALES:
            errors.append(f"{sid}: tracks must contain exactly en-IN and ml-IN")
            tracks = {}
        normalized_tracks = {}
        for locale, track in tracks.items():
            if not isinstance(track, dict):
                errors.append(f"{sid}/{locale}: track must be an object")
                continue
            extra = set(track) - {"transcript", "baseUrl", "demoUrl"}
            if extra:
                errors.append(f"{sid}/{locale}: unexpected track fields {sorted(extra)}")
            transcript = track.get("transcript")
            if not isinstance(transcript, str) or not transcript.strip():
                errors.append(f"{sid}/{locale}: transcript must not be empty")
            base = _same_origin_path(track.get("baseUrl"), f"{sid}/{locale}/baseUrl", errors)
            normalized = {"transcript": transcript, "baseUrl": base}
            if "demoUrl" in track:
                if sid != "napier" or locale != "ml-IN":
                    errors.append(f"{sid}/{locale}: demoUrl is only allowed for napier/ml-IN")
                else:
                    normalized["demoUrl"] = _same_origin_path(track.get("demoUrl"), f"{sid}/{locale}/demoUrl", errors)
            normalized_tracks[locale] = normalized
        normalized_stops.append(
            {
                "id": sid,
                "name": name,
                "sourceUrl": source,
                "imageUrl": image,
                "tracks": normalized_tracks,
            }
        )

    if errors:
        raise ApiError(422, "walk_invalid", "; ".join(dict.fromkeys(errors)))

    return {
        "version": version,
        "routeUrl": "/map/walk.geojson",
        "stops": normalized_stops,
    }


def load_source(path) -> tuple[dict, bool]:
    if path.exists():
        import json

        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh), True
    return FALLBACK, False


def import_walk(settings, doc: dict | None = None) -> dict:
    """Replace the TinyDB manifest. Returns the normalized public manifest."""
    if doc is None:
        doc, _ = load_source(settings.walk_source)
    manifest = validate_manifest(doc)
    db = TinyDB(str(settings.guide_db_path), encoding="utf-8")
    try:
        table = db.table("walk")
        table.truncate()
        table.insert(
            {
                "key": "manifest",
                "manifest": manifest,
                "version": manifest["version"],
                "importedAt": datetime.now(UTC).isoformat(),
            }
        )
    finally:
        db.close()
    return manifest


def read_walk(settings) -> dict:
    db = TinyDB(str(settings.guide_db_path), encoding="utf-8")
    try:
        rows = db.table("walk").search(Query().key == "manifest")
    finally:
        db.close()
    if not rows:
        raise ApiError(503, "walk_unavailable", "walk manifest has not been imported")
    return rows[0]["manifest"]
