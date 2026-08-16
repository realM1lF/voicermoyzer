from __future__ import annotations

import json
import subprocess
from pathlib import Path


class MediaError(RuntimeError):
    pass


def _run(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise MediaError(result.stderr.strip() or "ffmpeg failed")
    return result


def probe_duration(path: Path) -> float:
    result = _run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "json",
            str(path),
        ]
    )
    data = json.loads(result.stdout)
    duration = float(data["format"]["duration"])
    if duration <= 0:
        raise MediaError("Video hat keine Dauer")
    return duration


def trim_video(source: Path, dest: Path, in_sec: float, out_sec: float) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(f"{dest.stem}.tmp{dest.suffix}")
    _run(
        [
            "ffmpeg",
            "-y",
            "-ss",
            f"{in_sec:.3f}",
            "-to",
            f"{out_sec:.3f}",
            "-i",
            str(source),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            str(tmp),
        ]
    )
    tmp.replace(dest)


def extract_wav(video: Path, dest: Path) -> None:
    tmp = dest.with_name(f"{dest.stem}.tmp{dest.suffix}")
    _run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video),
            "-ac",
            "1",
            "-ar",
            "16000",
            str(tmp),
        ]
    )
    tmp.replace(dest)


def detect_speech_ffmpeg(wav: Path, min_len: float = 0.35) -> list[dict]:
    """Fallback ohne Whisper: Sprechstellen über Stille."""
    result = subprocess.run(
        [
            "ffmpeg",
            "-i",
            str(wav),
            "-af",
            "silencedetect=noise=-28dB:d=0.35",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
    )
    duration = probe_duration(wav)
    silences: list[tuple[float, float]] = []
    start: float | None = None
    for line in (result.stderr or "").splitlines():
        if "silence_start:" in line:
            start = float(line.split("silence_start:")[1].strip().split()[0])
        elif "silence_end:" in line and start is not None:
            end = float(line.split("silence_end:")[1].strip().split()[0])
            silences.append((start, end))
            start = None
    if start is not None:
        silences.append((start, duration))

    speech: list[dict] = []
    cursor = 0.0
    for silence_start, silence_end in silences:
        if silence_start - cursor >= min_len:
            speech.append({"start": cursor, "end": silence_start, "text": ""})
        cursor = silence_end
    if duration - cursor >= min_len:
        speech.append({"start": cursor, "end": duration, "text": ""})
    return speech
