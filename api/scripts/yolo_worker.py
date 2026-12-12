"""Standalone YOLO / OpenCV people-counting worker for RoamIQ gardens.

Run from api/:
    python -m scripts.yolo_worker --source sample --place zoo
    python -m scripts.yolo_worker --source webcam --place zoo
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import cv2

from app.config import Settings
from app.db import Store
from app.services import crowd, vision


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=["sample", "webcam", "video"], default="sample")
    parser.add_argument("--video-path", default="", help="Path to local video when --source video")
    parser.add_argument("--place", default="zoo")
    args = parser.parse_args()

    settings = Settings()
    settings.ensure_dirs()
    store = Store(settings.db_path)
    store.initialise()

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
        details={
            "detector": analysis["detector"],
            "rawDetections": analysis["rawDetections"],
            "framesAnalyzed": analysis["framesAnalyzed"],
            "videoSource": analysis["videoSource"],
        },
    )
    print(json.dumps({"analysis": analysis, "result": result}, indent=2))


if __name__ == "__main__":
    main()
