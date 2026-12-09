"""Real-time YOLOv8n ONNX Object Detection, Multi-Object Centroid Tracking & Motion Analysis."""
import io
import os
import time
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image

try:
    import onnxruntime as ort
except ImportError:
    ort = None

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "models", "yolov8n.onnx")

COCO_CLASSES = [
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat",
    "traffic light", "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat",
    "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe", "backpack",
    "umbrella", "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard", "sports ball",
    "kite", "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket",
    "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
    "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair",
    "couch", "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse",
    "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink",
    "refrigerator", "book", "clock", "vase", "scissors", "teddy bear", "hair drier", "toothbrush",
]

ANIMAL_CLASSES = {"bird", "cat", "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe"}
VEHICLE_CLASSES = {"bicycle", "car", "motorcycle", "bus", "train", "truck", "boat"}

_SESSION = None
_TRACK_STATE: Dict[str, dict] = {}


def _get_session():
    global _SESSION
    if _SESSION is not None:
        return _SESSION
    if ort is None or not os.path.isfile(MODEL_PATH):
        return None
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    _SESSION = ort.InferenceSession(MODEL_PATH, sess_options=opts, providers=["CPUExecutionProvider"])
    return _SESSION


def _letterbox(img: Image.Image, target: int = 640) -> Tuple[np.ndarray, float, int, int]:
    w, h = img.size
    scale = min(target / w, target / h)
    nw, nh = int(round(w * scale)), int(round(h * scale))
    resized = img.resize((nw, nh), Image.Resampling.BILINEAR)
    canvas = Image.new("RGB", (target, target), (114, 114, 114))
    pad_x = (target - nw) // 2
    pad_y = (target - nh) // 2
    canvas.paste(resized, (pad_x, pad_y))
    arr = np.asarray(canvas, dtype=np.float32) / 255.0
    arr = np.transpose(arr, (2, 0, 1))[None, ...]  # [1, 3, 640, 640]
    return arr, scale, pad_x, pad_y


def _nms(boxes: np.ndarray, scores: np.ndarray, iou_thresh: float = 0.45) -> List[int]:
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = (x2 - x1) * (y2 - y1)
    order = scores.argsort()[::-1]
    keep = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        iou = inter / np.maximum(1e-6, areas[i] + areas[order[1:]] - inter)
        order = order[np.where(iou <= iou_thresh)[0] + 1]
    return keep


def _assign_tracks(session_key: str, dets: List[dict]) -> List[dict]:
    state = _TRACK_STATE.setdefault(session_key, {"next_id": 1, "tracks": []})
    prev_tracks = state["tracks"]
    now = time.time()
    # Keep tracks seen within last 3 seconds
    prev_tracks = [t for t in prev_tracks if now - t["last_seen"] < 3.0]

    used_prev = set()
    new_tracks = []
    for d in dets:
        x1, y1, x2, y2 = d["bbox"]
        cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
        best_idx = -1
        best_dist = 0.16  # normalized centroid matching radius
        for idx, pt in enumerate(prev_tracks):
            if idx in used_prev or pt["label"] != d["label"]:
                continue
            dist = ((cx - pt["cx"]) ** 2 + (cy - pt["cy"]) ** 2) ** 0.5
            if dist < best_dist:
                best_dist = dist
                best_idx = idx
        if best_idx >= 0:
            tid = prev_tracks[best_idx]["track_id"]
            used_prev.add(best_idx)
        else:
            tid = state["next_id"]
            state["next_id"] += 1
        d["track_id"] = tid
        new_tracks.append({"track_id": tid, "label": d["label"], "cx": cx, "cy": cy, "last_seen": now})

    state["tracks"] = new_tracks
    return dets


def _compute_motion(session_key: str, img: Image.Image) -> float:
    gray = np.asarray(img.convert("L").resize((64, 48)), dtype=np.float32)
    state = _TRACK_STATE.setdefault(session_key, {"next_id": 1, "tracks": []})
    prev = state.get("prev_gray")
    state["prev_gray"] = gray
    if prev is None:
        return 0.0
    diff = np.abs(gray - prev)
    changed_ratio = float(np.mean(diff > 18.0) * 100.0)
    return round(min(100.0, changed_ratio), 1)


def detect_frame(
    image_bytes: bytes,
    session_key: str = "default",
    conf_thresh: float = 0.35,
) -> dict:
    """Run YOLOv8n ONNX object detection, centroid tracking, and temporal motion score."""
    t0 = time.perf_counter()
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    orig_w, orig_h = img.size
    motion_pct = _compute_motion(session_key, img)

    sess = _get_session()
    if sess is None:
        return {
            "model": "Motion-Only Fallback (yolov8n.onnx missing)",
            "inference_ms": round((time.perf_counter() - t0) * 1000, 1),
            "motion_pct": motion_pct,
            "detections": [],
            "trigger_record": motion_pct >= 6.0,
        }

    inp, scale, pad_x, pad_y = _letterbox(img, 640)
    input_name = sess.get_inputs()[0].name
    preds = sess.run(None, {input_name: inp})[0][0]  # [84, 8400]
    preds = preds.T  # [8400, 84]

    boxes_cxcywh = preds[:, :4]
    class_scores = preds[:, 4:]
    class_ids = np.argmax(class_scores, axis=1)
    confs = class_scores[np.arange(len(preds)), class_ids]

    mask = confs >= conf_thresh
    boxes_cxcywh = boxes_cxcywh[mask]
    confs = confs[mask]
    class_ids = class_ids[mask]

    detections: List[dict] = []
    if len(boxes_cxcywh) > 0:
        cx, cy, bw, bh = boxes_cxcywh[:, 0], boxes_cxcywh[:, 1], boxes_cxcywh[:, 2], boxes_cxcywh[:, 3]
        x1 = (cx - bw / 2.0 - pad_x) / scale
        y1 = (cy - bh / 2.0 - pad_y) / scale
        x2 = (cx + bw / 2.0 - pad_x) / scale
        y2 = (cy + bh / 2.0 - pad_y) / scale
        boxes_xyxy = np.stack([x1, y1, x2, y2], axis=1)

        keep = _nms(boxes_xyxy, confs, 0.45)
        for idx in keep[:20]:
            bx1, by1, bx2, by2 = boxes_xyxy[idx]
            nx1 = round(float(max(0.0, min(1.0, bx1 / orig_w))), 4)
            ny1 = round(float(max(0.0, min(1.0, by1 / orig_h))), 4)
            nx2 = round(float(max(0.0, min(1.0, bx2 / orig_w))), 4)
            ny2 = round(float(max(0.0, min(1.0, by2 / orig_h))), 4)
            cid = int(class_ids[idx])
            label = COCO_CLASSES[cid] if cid < len(COCO_CLASSES) else f"class_{cid}"
            cat = (
                "person" if label == "person"
                else "animal" if label in ANIMAL_CLASSES
                else "vehicle" if label in VEHICLE_CLASSES
                else "object"
            )
            detections.append({
                "label": label,
                "category": cat,
                "confidence": round(float(confs[idx]), 2),
                "bbox": [nx1, ny1, nx2, ny2],
            })

    detections = _assign_tracks(session_key, detections)
    has_priority_target = any(d["category"] in ("person", "animal", "vehicle") for d in detections)
    trigger_record = has_priority_target or motion_pct >= 6.0 or len(detections) > 0

    return {
        "model": "YOLOv8n-ONNX",
        "inference_ms": round((time.perf_counter() - t0) * 1000, 1),
        "motion_pct": motion_pct,
        "detections": detections,
        "trigger_record": trigger_record,
    }
