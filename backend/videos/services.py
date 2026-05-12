import subprocess
import time
from pathlib import Path
from django.conf import settings

FFMPEG_PATH = r"C:\ffmpeg\bin\ffmpeg.exe"


def convert_video_to_mp4(input_path):
    input_path = Path(input_path)

    output_dir = Path(settings.MEDIA_ROOT) / "videos" / "preview"
    output_dir.mkdir(parents=True, exist_ok=True)

    output_name = input_path.stem + ".mp4"
    output_path = output_dir / output_name

    time.sleep(1)

    command = [
        FFMPEG_PATH,
        "-y",
        "-i", str(input_path),
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-c:a", "aac",
        "-movflags", "+faststart",
        str(output_path)
    ]

    result = subprocess.run(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True
    )

    print("===== ffmpeg stdout =====")
    print(result.stdout)
    print("===== ffmpeg stderr =====")
    print(result.stderr)

    if result.returncode != 0:
        raise RuntimeError("변환 실패")

    return f"videos/preview/{output_name}"