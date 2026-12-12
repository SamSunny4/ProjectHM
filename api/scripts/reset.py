"""Deterministic reset: python -m scripts.reset [--walk PATH]."""

from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Settings  # noqa: E402
from app.db import Store  # noqa: E402
from app.seed import reset  # noqa: E402
from app.walk import load_source  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset RoamIQ demo state deterministically")
    parser.add_argument("--walk", help="override guide/content/walk.json path")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")

    settings = Settings()
    if args.walk:
        settings.walk_source = Path(args.walk)
    doc, used_fallback = load_source(settings.walk_source)
    result = reset(settings, Store(settings.db_path), doc)
    result["usingBundledFixture"] = used_fallback
    result["dbPath"] = str(settings.db_path)
    result["guideDbPath"] = str(settings.guide_db_path)
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
