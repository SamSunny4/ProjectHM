"""Standalone YOLO / OpenCV people-counting worker for RoamIQ gardens.

Run from api/:
    python -m scripts.yolo_worker --source sample --place zoo
    python -m scripts.yolo_worker --source sample --place zoo --api-url http://127.0.0.1:8173
    python -m scripts.yolo_worker --source webcam --place zoo
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import cv2
import httpx

from app.config import Settings
from app.db import Store
from app.services import crowd, vision


def ingest_via_api(api_url: str, username: str, password: str, payload: dict) -> dict:
    """Authenticate as operator and push a normalized CV reading to POST /api/v1/crowd/ingest."""
    base = api_url.rstrip("/")
    with httpx.Client(base_url=base, timeout=10.0) as client:
        login = client.post(
            "/api/v1/session",
            json={"role": "operator", "username": username, "password": password},
        )
        login.raise_for_status()
        csrf = login.json()["csrfToken"]
        resp = client.post(
            "/api/v1/crowd/ingest",
            json=payload,
            headers={"X-CSRF-Token": csrf},
        )
        resp.raise_for_status()
        return resp.json()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=["sample", "webcam", "video"], default="sample")
    parser.add_argument("--video-path", default="", help="Path to local video when --source video")
    parser.add_argument("--place", default="zoo")
    parser.add_argument(
        "--api-url",
        default=os.getenv("ROAMIQ_API_URL", ""),
        help="Optional running API base URL (posts via POST /api/v1/crowd/ingest)",
    )
    parser.add_argument("--username", default="", help="Operator username when --api-url is set")
    parser.add_argument("--password", default="", help="Operator password when --api-url is set")
    args = parser.parse_args()

    settings = Settings()
    settings.ensure_dirs()

    if args.source == "sample":
        analysis = vision.analyze_sample_garden_video(settings.state_dir)
    elif args.source == "video":
        if not args.video_path:
            sys.exit("--video-path is required with --source video")
        analysis = vision.analyze_video(Path(args.video_path))
    else:
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            sys.exit("No local webcam detected; use --source sample instead.")
        try:
            ok, frame = cap.read()
        finally:
            cap.release()
        if not ok:
            sys.exit("Unable to capture webcam frame.")
        res = vision.detect_people_in_frame(frame)
        analysis = {
            **res,
            "framesAnalyzed": 1,
            "rawDetections": res["detections"],
            "zoneScale": 4,
            "estimatedCount": min(100, res["detections"] * 4),
            "videoSource": "webcam:0",
        }

    details = {
        "detector": analysis["detector"],
        "rawDetections": analysis["rawDetections"],
        "framesAnalyzed": analysis["framesAnalyzed"],
        "videoSource": analysis["videoSource"],
    }

    if args.api_url.strip():
        result = ingest_via_api(
            args.api_url.strip(),
            args.username or settings.operator_user,
            args.password or settings.operator_password,
            {
                "placeId": args.place,
                "count": analysis["estimatedCount"],
                "source": "computer_vision",
                "confidence": analysis["confidence"],
                "estimated": True,
                "details": details,
            },
        )
    else:
        store = Store(settings.db_path)
        store.initialise()

        class _NoCache:
            def invalidate(self, _prefix: str) -> None:
                return None

        result = crowd.record_observation(
            store,
            _NoCache(),
            place_id=args.place,
            count=analysis["estimatedCount"],
            source="computer_vision",
            confidence=analysis["confidence"],
            estimated=True,
            details=details,
        )
    print(json.dumps({"analysis": analysis, "result": result}, indent=2))


if __name__ == "__main__":
    main()
