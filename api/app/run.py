"""Local development entry point: python -m app.run."""

from __future__ import annotations

import logging
import os

import uvicorn

from .config import Settings


def main() -> None:
    settings = Settings()
    logging.basicConfig(
        level=getattr(logging, settings.log_level, logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    uvicorn.run(
        "app.main:app",
        host=os.getenv("ROAMIQ_HOST", "127.0.0.1"),
        port=int(os.getenv("ROAMIQ_PORT", "8000")),
        workers=1,
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    main()
