#!/usr/bin/env python3
"""Compare YOLOv4-Tiny and YOLOv8n ONNX on the SAME saved Raspberry Pi photos.

No PyTorch, Ultralytics, CUDA, network access, or retraining needed.
Only OpenCV and NumPy installed on Raspberry Pi OS are used.

Usage on Pi:
    python3 compare_detectors.py
    python3 compare_detectors.py bottle4.jpg dog.jpg

Each model uses its conventional image preprocessing and class-aware NMS.
Confidence scores are NOT calibrated probabilities or directly comparable
between models. Correctness still requires inspecting the original images.
"""
import argparse
from collections import defaultdict
from pathlib import Path
from time import perf_counter

import cv2
import numpy as np


def yolo4_predictions(image, model, names):
    ids, confidences, boxes = model.detect(
        image, confThreshold=0.25, nmsThreshold=0.45
    )
    predictions = []
    for class_id, conf, box in zip(ids, confidences, boxes):
        index = int(np.asarray(class_id).item())
        score = float(np.asarray(conf).item())
        if 0 <= index < len(names):
            predictions.append((names[index], score))
    return sorted(predictions, key=lambda item: item[1], reverse=True)


def letterbox(image, target_width=640, target_height=480):
    height, width = image.shape[:2]
    scale = min(target_width / width, target_height / height)
    new_width, new_height = round(width * scale), round(height * scale)
    resized = cv2.resize(image, (new_width, new_height))
    left = (target_width - new_width) // 2
    right = target_width - new_width - left
    top = (target_height - new_height) // 2
    bottom = target_height - new_height - top
    padded = cv2.copyMakeBorder(
        resized, top, bottom, left, right,
        cv2.BORDER_CONSTANT, value=(114, 114, 114)
    )
    return padded, scale, left, top


def yolo8_predictions(image, net, names):
    height, width = image.shape[:2]
    padded, scale, left, top = letterbox(image)
    blob = cv2.dnn.blobFromImage(
        padded, scalefactor=1 / 255.0, size=(640, 480),
        swapRB=True, crop=False
    )
    net.setInput(blob)
    raw = net.forward()

    if raw.ndim != 3 or raw.shape[0] != 1:
        raise ValueError(f'Unsupported YOLOv8 output shape: {raw.shape}')
    candidates = raw[0].T if raw.shape[1] == len(names) + 4 else raw[0]
    if candidates.shape[1] != len(names) + 4:
        raise ValueError(
            f'Expected 4 box coordinates and {len(names)} COCO class scores, '
            f'got {raw.shape}'
        )

    class_scores = candidates[:, 4:]
    best_classes = np.argmax(class_scores, axis=1)
    best_scores = class_scores[np.arange(class_scores.shape[0]), best_classes]
    valid_indices = np.flatnonzero(best_scores >= 0.25)

    # Filter by confidence BEFORE running NMS to avoid huge candidate sets.
    by_class = defaultdict(list)
    for i in valid_indices:
        cx, cy, box_w, box_h = [float(n) for n in candidates[i, :4]]
        # Model predicts coordinates in letterboxed 640x480 image.
        x = max(0.0, min(width - 1.0, (cx - box_w / 2 - left) / scale))
        y = max(0.0, min(height - 1.0, (cy - box_h / 2 - top) / scale))
        x2 = max(0.0, min(float(width), (cx + box_w / 2 - left) / scale))
        y2 = max(0.0, min(float(height), (cy + box_h / 2 - top) / scale))
        if x2 <= x or y2 <= y:
            continue
        label_index = int(best_classes[i])
        by_class[label_index].append(
            ([int(x), int(y), max(1, int(x2 - x)), max(1, int(y2 - y))],
             float(best_scores[i]))
        )

    predictions = []
    for label_index, possible in by_class.items():
        boxes = [pair[0] for pair in possible]
        scores = [pair[1] for pair in possible]
        keep = cv2.dnn.NMSBoxes(boxes, scores, score_threshold=0.25,
                                nms_threshold=0.45)
        for index in np.asarray(keep).reshape(-1):
            predictions.append((names[label_index], scores[int(index)]))

    return sorted(predictions, key=lambda item: item[1], reverse=True)


def print_results(model_name, predictions, seconds):
    formatted = ', '.join(
        f'{label} {score:.1%}' for label, score in predictions[:5]
    ) or '(none above 25%)'
    if len(predictions) > 5:
        formatted += f' ... +{len(predictions) - 5} more'
    print(f'  {model_name:<11} {seconds:5.2f}s | {formatted}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', nargs='*', default=[
        'bottle2.jpg', 'bottle3.jpg', 'bottle4.jpg',
        'bottle-test.jpg', 'dog.jpg', 'latest-camera.jpg'
    ])
    args = parser.parse_args()

    folder = Path.home() / 'littermap-detector'
    names = (folder / 'coco.names').read_text().splitlines()
    if len(names) != 80:
        raise SystemExit(f'Expected 80 COCO labels; found {len(names)}.')

    v4_net = cv2.dnn.readNetFromDarknet(
        str(folder / 'yolov4-tiny.cfg'),
        str(folder / 'yolov4-tiny.weights')
    )
    v4_model = cv2.dnn_DetectionModel(v4_net)
    v4_model.setInputParams(size=(416, 416), scale=1 / 255.0, swapRB=True)

    v8_net = cv2.dnn.readNetFromONNX(str(folder / 'yolov8n.onnx'))

    print('Saved-photo comparison: YOLOv4-Tiny vs YOLOv8 Nano')
    print('Both use class-aware NMS; confidence threshold 25%.')
    print('Original bottle photos can be cropped or blurry.')
    print('NOTE: Class confidence does not establish that an item is litter.\n')

    for supplied_path in args.images:
        path = Path(supplied_path).expanduser()
        if not path.is_file():
            path = folder / supplied_path
        image = cv2.imread(str(path))
        if image is None:
            print(f'WARNING: Skipping unreadable image: {path}')
            continue

        height, width = image.shape[:2]
        print(f'{path.name} ({width}x{height})')
        for model_name, detector in [
            ('YOLOv4-Tiny', lambda: yolo4_predictions(image, v4_model, names)),
            ('YOLOv8 Nano', lambda: yolo8_predictions(image, v8_net, names))
        ]:
            start = perf_counter()
            try:
                results = detector()
                print_results(model_name, results, perf_counter() - start)
            except Exception as exc:
                print(f'  {model_name}: ERROR: {type(exc).__name__}: {exc}')
        print()

    print('Review predictions against the real photo. A higher score does not')
    print('automatically mean a better detector; check false positives too.')


if __name__ == '__main__':
    main()
