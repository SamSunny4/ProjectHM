"""Runtime settings. Secrets come from the environment, never from git."""

from __future__ import annotations

import os
import secrets

# IST has no daylight saving in the demo period; a fixed offset is deterministic
# and avoids a tzdata dependency on Windows.
from datetime import timedelta, timezone
from pathlib import Path

IST = timezone(timedelta(hours=5, minutes=30), name="Asia/Kolkata")


class Settings:
    """All paths and credentials used by the service."""

    def __init__(self) -> None:
        api_dir = Path(__file__).resolve().parents[1]
        repo_root = api_dir.parent
        self.api_dir = api_dir
        self.repo_root = repo_root
        self.state_dir = Path(os.getenv("ROAMIQ_STATE_DIR", str(api_dir / "var")))
        self.db_path = Path(os.getenv("ROAMIQ_DB_PATH", str(self.state_dir / "roamiq.sqlite3")))
        self.guide_db_path = Path(os.getenv("ROAMIQ_GUIDE_DB", str(self.state_dir / "guide.json")))
        self.walk_source = Path(os.getenv("ROAMIQ_WALK_SOURCE", str(repo_root / "guide" / "content" / "walk.json")))
        # No predictable secret in source: env override or a local gitignored key.
        self.signing_secret = os.getenv("ROAMIQ_SIGNING_SECRET") or self._local_secret("signing.key")
        self.operator_user = os.getenv("ROAMIQ_OPERATOR_USER", "admin")
        self.operator_password = os.getenv("ROAMIQ_OPERATOR_PASSWORD") or self._local_secret("operator.key")
        self.secure_cookies = os.getenv("ROAMIQ_SECURE_COOKIES", "").lower() in {"1", "true", "on"}
        self.allowed_origins = [
            o.strip()
            for o in os.getenv(
                "ROAMIQ_ALLOWED_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,"
                "http://127.0.0.1:8000,http://localhost:4173,http://127.0.0.1:4173",
            ).split(",")
            if o.strip()
        ]
        self.nats_url = os.getenv("ROAMIQ_NATS_URL", "").strip()
        self.nats_subject = os.getenv("ROAMIQ_NATS_SUBJECT", "roamiq.occupancy")
        self.log_level = os.getenv("ROAMIQ_LOG_LEVEL", "INFO").upper()
        self.cache_ttl = float(os.getenv("ROAMIQ_CACHE_TTL", "60"))

    def _local_secret(self, name: str) -> str:
        """Keep a separate secret per installation and per purpose."""
        path = self.state_dir / name
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            value = path.read_text(encoding="utf-8").strip()
            if value:
                return value
        value = secrets.token_hex(32)
        descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8") as file:
            file.write(value)
        return value

    def ensure_dirs(self) -> None:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.guide_db_path.parent.mkdir(parents=True, exist_ok=True)
