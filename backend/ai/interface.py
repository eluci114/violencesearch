import os
from .inference import run_inference


def analyze_video(video_path: str):
    if not video_path:
        return {
            "success": False,
            "video_path": video_path,
            "events": [],
            "event_count": 0,
            "max_risk_score": 0.0,
            "error": "video_path가 비어 있습니다."
        }

    if not os.path.exists(video_path):
        return {
            "success": False,
            "video_path": video_path,
            "events": [],
            "event_count": 0,
            "max_risk_score": 0.0,
            "error": f"파일을 찾을 수 없습니다: {video_path}"
        }

    try:
        result = run_inference(video_path)

        events = result.get("events", [])
        max_risk_score = float(result.get("max_risk_score", 0.0))

        return {
            "success": True,
            "video_path": video_path,
            "events": events,
            "event_count": len(events),
            "max_risk_score": max_risk_score,
            "error": None
        }

    except Exception as e:
        return {
            "success": False,
            "video_path": video_path,
            "events": [],
            "event_count": 0,
            "max_risk_score": 0.0,
            "error": str(e)
        }