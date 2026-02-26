#!/usr/bin/env python3
"""
Download video from YouTube, Google Drive, or direct URL using yt-dlp.
Usage: python3 download_video.py <url> <output_path>
"""

import sys
import json
import os


class _SilentLogger:
    """Discard all yt-dlp log output so stdout stays clean for JSON."""
    def debug(self, msg): pass
    def info(self, msg): pass
    def warning(self, msg): pass
    def error(self, msg): sys.stderr.write(msg + "\n")


def download(url: str, output_path: str) -> dict:
    try:
        import yt_dlp
    except ImportError:
        return {"error": "yt-dlp not installed"}

    # Find ffmpeg for yt-dlp merging
    ffmpeg_location = None
    for candidate in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"]:
        if os.path.isfile(os.path.join(candidate, "ffmpeg")):
            ffmpeg_location = candidate
            break

    ydl_opts = {
        "outtmpl": output_path,
        "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best[height<=1080]/best",
        "merge_output_format": "mp4",
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "noplaylist": True,
        "logger": _SilentLogger(),
    }
    if ffmpeg_location:
        ydl_opts["ffmpeg_location"] = ffmpeg_location

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            # yt-dlp may append extension
            actual_path = output_path
            if not os.path.exists(actual_path):
                actual_path = output_path + ".mp4"

            return {
                "success": True,
                "title": info.get("title", ""),
                "duration": info.get("duration", 0),
                "path": actual_path,
            }
    except Exception as e:
        return {"error": str(e)}


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: download_video.py <url> <output_path>"}))
        sys.exit(1)

    url = sys.argv[1]
    output_path = sys.argv[2]
    result = download(url, output_path)
    print(json.dumps(result))
