"""Advance the simulated clock: python -m scripts.advance_clock --minutes 90."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import clock  # noqa: E402
from app.config import Settings  # noqa: E402
from app.db import Store  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Advance the Roamio demo clock in simulated minutes")
    parser.add_argument("--minutes", type=int, default=90)
    args = parser.parse_args()
    settings = Settings()
    store = Store(settings.db_path)
    store.initialise()
    with store.write() as (conn, _):
        updated = clock.advance(conn, args.minutes)
    print(json.dumps({"minutes": args.minutes, "demoNow": clock.utc_iso(updated)}, indent=2))


if __name__ == "__main__":
    main()
