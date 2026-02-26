#!/usr/bin/env python3
"""
Scene detection script using PySceneDetect + FFmpeg.
Outputs JSON: list of scenes with timestamps and base64-encoded middle frame.
Usage: python3 detect_scenes.py <video_path>
"""

import sys
import json
import os
import subprocess
import tempfile
import base64
from pathlib import Path

# Resolve ffmpeg/ffprobe — prefer Homebrew, fall back to PATH
def _find_bin(name: str) -> str:
    for candidate in [
        f"/opt/homebrew/bin/{name}",
        f"/usr/local/bin/{name}",
        f"/usr/bin/{name}",
    ]:
        if os.path.isfile(candidate):
            return candidate
    return name  # fallback to PATH

FFMPEG = _find_bin("ffmpeg")
FFPROBE = _find_bin("ffprobe")


def extract_frame(video_path: str, timestamp: float, output_path: str) -> bool:
    """Extract a single frame at given timestamp using ffmpeg."""
    cmd = [
        FFMPEG,
        "-ss", str(timestamp),
        "-i", video_path,
        "-vframes", "1",
        "-q:v", "2",
        "-vf", "scale=1280:-1",
        "-y",
        output_path
    ]
    result = subprocess.run(cmd, capture_output=True, timeout=30)
    return result.returncode == 0 and os.path.exists(output_path)


def get_video_duration(video_path: str) -> float:
    """Get video duration in seconds using ffprobe."""
    cmd = [
        FFPROBE,
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        video_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except (ValueError, AttributeError):
        return 0.0


def detect_scenes(video_path: str) -> list:
    """Detect scenes using PySceneDetect."""
    from scenedetect import detect, AdaptiveDetector, ContentDetector

    try:
        scene_list = detect(video_path, AdaptiveDetector(adaptive_threshold=3.0))
    except Exception:
        # Fallback to ContentDetector
        scene_list = detect(video_path, ContentDetector(threshold=27.0))

    return scene_list


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No video path provided"}))
        sys.exit(1)

    video_path = sys.argv[1]
    max_scenes = int(sys.argv[2]) if len(sys.argv) > 2 else 30

    if not os.path.exists(video_path):
        print(json.dumps({"error": f"Video not found: {video_path}"}))
        sys.exit(1)

    duration = get_video_duration(video_path)
    scene_list = detect_scenes(video_path)

    # If no scenes detected, treat whole video as one scene
    if not scene_list:
        scene_list = []

    scenes = []
    with tempfile.TemporaryDirectory() as tmp_dir:
        # Limit to max_scenes for API cost control
        limited_scenes = scene_list[:max_scenes]

        for i, (start, end) in enumerate(limited_scenes):
            start_sec = start.get_seconds()
            end_sec = end.get_seconds()
            mid_sec = start_sec + (end_sec - start_sec) / 2.0

            frame_path = os.path.join(tmp_dir, f"scene_{i:03d}.jpg")
            frame_b64 = None

            if extract_frame(video_path, mid_sec, frame_path):
                with open(frame_path, "rb") as f:
                    frame_b64 = base64.b64encode(f.read()).decode("utf-8")

            scenes.append({
                "id": i + 1,
                "start_time": start.get_timecode(),
                "end_time": end.get_timecode(),
                "start_seconds": round(start_sec, 3),
                "end_seconds": round(end_sec, 3),
                "duration": round(end_sec - start_sec, 3),
                "frame_b64": frame_b64,
            })

        # If no scenes were detected, extract frames at intervals
        if not scenes and duration > 0:
            interval = max(1.0, duration / 10)
            t = 0.0
            i = 0
            while t < duration and i < max_scenes:
                frame_path = os.path.join(tmp_dir, f"frame_{i:03d}.jpg")
                frame_b64 = None

                if extract_frame(video_path, t, frame_path):
                    with open(frame_path, "rb") as f:
                        frame_b64 = base64.b64encode(f.read()).decode("utf-8")

                end_t = min(t + interval, duration)
                scenes.append({
                    "id": i + 1,
                    "start_time": format_tc(t),
                    "end_time": format_tc(end_t),
                    "start_seconds": round(t, 3),
                    "end_seconds": round(end_t, 3),
                    "duration": round(end_t - t, 3),
                    "frame_b64": frame_b64,
                })
                t += interval
                i += 1

    result = {
        "total_scenes": len(scenes),
        "video_duration": round(duration, 3),
        "scenes": scenes,
    }
    print(json.dumps(result))


def format_tc(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"


if __name__ == "__main__":
    main()
