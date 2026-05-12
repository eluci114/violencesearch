import cv2
import torch
from torchvision import transforms

from .model_loader import get_model, DEVICE

IMG_SIZE = 112
NUM_FRAMES = 16
WINDOW_STRIDE = 4

SMOOTH_WINDOW = 3
START_THRESHOLD = 0.55
KEEP_THRESHOLD = 0.40
GAP_THRESHOLD = 1.0
MIN_EVENT_DURATION = 0.8

FIGHT_CLASS_INDEX = 0

transform = transforms.Compose([
    transforms.ToPILImage(),
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=[0.43216, 0.394666, 0.37645],
        std=[0.22803, 0.22145, 0.216989]
    )
])


def load_video_frames(video_path):
    cap = cv2.VideoCapture(video_path)
    frames = []
    fps = cap.get(cv2.CAP_PROP_FPS)

    if not cap.isOpened():
        return [], 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        frames.append(frame)

    cap.release()

    if fps is None or fps == 0:
        fps = 30.0

    return frames, fps


def generate_clips(frames, num_frames=16, stride=4):
    clips = []
    indices = []

    total_frames = len(frames)

    if total_frames < num_frames:
        return clips, indices

    for start in range(0, total_frames - num_frames + 1, stride):
        end = start + num_frames
        clips.append(frames[start:end])
        indices.append((start, end))

    return clips, indices


def preprocess_clip(clip):
    processed = [transform(frame) for frame in clip]
    clip_tensor = torch.stack(processed).permute(1, 0, 2, 3)  # [C, T, H, W]
    return clip_tensor


def predict_clip_score(clip_tensor, model, device):
    with torch.no_grad():
        x = clip_tensor.unsqueeze(0).to(device)  # [1, C, T, H, W]
        outputs = model(x)
        probs = torch.softmax(outputs, dim=1)
        fight_prob = probs[0][FIGHT_CLASS_INDEX].item()
    return float(fight_prob)


def analyze_video_sliding_window(video_path, model, device):
    frames, fps = load_video_frames(video_path)

    if len(frames) == 0:
        return [], fps

    clips, indices = generate_clips(
        frames,
        num_frames=NUM_FRAMES,
        stride=WINDOW_STRIDE
    )

    results = []

    for clip_id, (clip, (start, end)) in enumerate(zip(clips, indices)):
        clip_tensor = preprocess_clip(clip)
        score = predict_clip_score(clip_tensor, model, device)

        results.append({
            "clip_id": clip_id,
            "start_frame": start,
            "end_frame": end,
            "start": float(start / fps),
            "end": float(end / fps),
            "score": float(score),
        })

    return results, fps


def smooth_scores(results, window_size=3):
    if not results:
        return results

    scores = [float(r["score"]) for r in results]
    smoothed = []
    half = window_size // 2

    for i in range(len(scores)):
        left = max(0, i - half)
        right = min(len(scores), i + half + 1)
        avg_score = sum(scores[left:right]) / (right - left)

        item = results[i].copy()
        item["raw_score"] = float(item["score"])
        item["score"] = float(avg_score)
        smoothed.append(item)

    return smoothed


def merge_events(events, gap_threshold=1.0):
    if not events:
        return []

    events = sorted(events, key=lambda x: x["start"])
    merged = []
    current = events[0].copy()

    for next_event in events[1:]:
        if float(next_event["start"]) - float(current["end"]) <= gap_threshold:
            current["end"] = max(float(current["end"]), float(next_event["end"]))
            current["end_frame"] = max(int(current["end_frame"]), int(next_event["end_frame"]))
            current["score"] = max(float(current["score"]), float(next_event["score"]))

            if float(next_event["score"]) > float(current.get("peak_score", current["score"])):
                current["peak_score"] = float(next_event["score"])
                current["peak_clip_id"] = int(next_event["clip_id"])
                current["peak_start"] = float(next_event["start"])
                current["peak_end"] = float(next_event["end"])
        else:
            merged.append(current)
            current = next_event.copy()

    merged.append(current)
    return merged


def detect_events_hysteresis(results, start_th=0.55, keep_th=0.40, gap_threshold=1.0):
    events = []
    current = None

    for r in results:
        score = float(r["score"])

        if current is None:
            if score >= start_th:
                current = {
                    "clip_id": int(r["clip_id"]),
                    "start_frame": int(r["start_frame"]),
                    "end_frame": int(r["end_frame"]),
                    "start": float(r["start"]),
                    "end": float(r["end"]),
                    "score": float(score),
                    "peak_score": float(score),
                    "peak_clip_id": int(r["clip_id"]),
                    "peak_start": float(r["start"]),
                    "peak_end": float(r["end"]),
                    "label": "violence",
                }
        else:
            if score >= keep_th:
                current["end"] = float(r["end"])
                current["end_frame"] = int(r["end_frame"])
                current["score"] = max(float(current["score"]), float(score))

                if score > float(current["peak_score"]):
                    current["peak_score"] = float(score)
                    current["peak_clip_id"] = int(r["clip_id"])
                    current["peak_start"] = float(r["start"])
                    current["peak_end"] = float(r["end"])
            else:
                events.append(current)
                current = None

    if current is not None:
        events.append(current)

    return merge_events(events, gap_threshold=gap_threshold)


def remove_short_events(events, min_duration=0.8):
    filtered = []

    for e in events:
        duration = float(e["end"]) - float(e["start"])
        if duration >= min_duration:
            item = e.copy()
            item["duration"] = float(duration)
            filtered.append(item)

    return filtered


def detect_suspicious_events_improved(
    video_path,
    model,
    device,
    smooth_window=3,
    start_th=0.55,
    keep_th=0.40,
    gap_threshold=1.0,
    min_duration=0.8
):
    results, fps = analyze_video_sliding_window(video_path, model, device)

    if not results:
        return [], [], fps

    smoothed_results = smooth_scores(results, window_size=smooth_window)

    events = detect_events_hysteresis(
        smoothed_results,
        start_th=start_th,
        keep_th=keep_th,
        gap_threshold=gap_threshold
    )

    events = remove_short_events(events, min_duration=min_duration)

    return events, smoothed_results, fps


def run_inference(video_path):
    model = get_model()

    events, smoothed_results, fps = detect_suspicious_events_improved(
        video_path=video_path,
        model=model,
        device=DEVICE,
        smooth_window=SMOOTH_WINDOW,
        start_th=START_THRESHOLD,
        keep_th=KEEP_THRESHOLD,
        gap_threshold=GAP_THRESHOLD,
        min_duration=MIN_EVENT_DURATION
    )

    max_risk_score = max(
        (float(r.get("score", 0.0)) for r in smoothed_results),
        default=0.0
    )

    return {
        "events": events,
        "clip_results": smoothed_results,
        "fps": float(fps),
        "max_risk_score": float(max_risk_score),
    }