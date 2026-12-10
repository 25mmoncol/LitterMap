#!/usr/bin/env python3
"""Capture a Pi camera photo, run YOLOv4-Tiny locally, and send metadata to LitterMap.

Prerequisites: Raspberry Pi OS with rpicam-still, python3-opencv, and the
three YOLOv4-Tiny files in ~/littermap-detector/.

Set LITTERMAP_INGEST_URL and LITTERMAP_DEVICE_TOKEN in the Pi shell before
running. The JSON is also saved locally if sending fails. GPS is never guessed.
"""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import cv2

FOLDER = Path.home() / "littermap-detector"


def utc_now():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image", type=Path, help="Analyze an existing file (labeled file-input, not camera capture)")
    args = parser.parse_args()

    image_path = args.image or FOLDER / "latest-camera.jpg"
    source = "file-input" if args.image else "pi-camera"

    if not args.image:
        FOLDER.mkdir(parents=True, exist_ok=True)
        print("Capturing Pi Camera Module 3 image...")
        subprocess.run(
            ["rpicam-still", "-n", "-t", "3000", "--width", "1280",
             "--height", "720", "-o", str(image_path)],
            check=True
        )

    captured_at = utc_now()  # For a file input, this is processing time.
    names = (FOLDER / "coco.names").read_text().splitlines()
    image = cv2.imread(str(image_path))
    if image is None:
        sys.exit(f"Image not found or unreadable: {image_path}")
    height, width = image.shape[:2]

    net = cv2.dnn.readNetFromDarknet(
        str(FOLDER / "yolov4-tiny.cfg"),
        str(FOLDER / "yolov4-tiny.weights")
    )
    model = cv2.dnn_DetectionModel(net)
    model.setInputParams(size=(416, 416), scale=1 / 255.0, swapRB=True)
    ids, scores, boxes = model.detect(image, confThreshold=0.30, nmsThreshold=0.40)

    predictions = []
    for class_id, score, coords in zip(ids, scores, boxes):
        class_index = int(class_id)
        if not 0 <= class_index < len(names):
            continue
        x, y, w, h = map(int, coords)
        x = max(0, min(x, width - 1))
        y = max(0, min(y, height - 1))
        w = max(1, min(w, width - x))
        h = max(1, min(h, height - y))
        label = names[class_index]
        confidence = float(score)

        predictions.append({
            "label": label,
            "confidence": confidence,
            "box": {"x": x, "y": y, "width": w, "height": h}
        })
        cv2.rectangle(image, (x, y), (x + w, y + h), (0, 255, 0), 2)
        cv2.putText(image, f"{label} {confidence:.0%}", (x, max(y - 8, 20)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        print(f"Detected: {label} ({confidence:.1%})")

    if not predictions:
        print("No objects detected above the 30% threshold.")

    report = {
        "source": source,
        "capturedAt": captured_at,
        "model": "YOLOv4-Tiny COCO / OpenCV CPU",
        "imageWidth": width,
        "imageHeight": height,
        "detections": predictions
    }

    report_file = FOLDER / "latest-report.json"
    report_file.write_text(json.dumps(report, indent=2))
    annotated_file = FOLDER / "latest-annotated.jpg"
    if not cv2.imwrite(str(annotated_file), image):
        sys.exit("Failed to save annotated image.")
    print(f"Saved report: {report_file}")
    print(f"Saved annotated image: {annotated_file}")

    url = os.environ.get("LITTERMAP_INGEST_URL", "").strip()
    token = os.environ.get("LITTERMAP_DEVICE_TOKEN", "").strip()
    if not url or not token:
        print("Report saved locally. Set LITTERMAP_INGEST_URL and LITTERMAP_DEVICE_TOKEN to send it.")
        return 0

    request = Request(
        url, data=json.dumps(report).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    )
    try:
        with urlopen(request, timeout=15) as response:
            print("LitterMap response:", response.read().decode("utf-8"))
    except (HTTPError, URLError) as exc:
        print(f"Could not reach LitterMap: {exc}. The report remains saved locally.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
