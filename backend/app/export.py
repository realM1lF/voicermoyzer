from __future__ import annotations

import math
import subprocess
from pathlib import Path

import numpy as np

from .media import MediaError
from .separate import _f32_stereo
from . import store

SR = 44100
FADE = 0.02
MIX_GAIN_MAX = 2.0


def clamp_mix_gain(value: object) -> float:
    try:
        gain = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 1.0
    if not math.isfinite(gain):
        return 1.0
    return max(0.0, min(MIX_GAIN_MAX, gain))


def _write_wav(path: Path, stereo: np.ndarray, sr: int = SR) -> None:
    tmp = path.with_name(f"{path.stem}.tmp.wav")
    result = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "f32le",
            "-ac",
            "2",
            "-ar",
            str(sr),
            "-i",
            "pipe:0",
            str(tmp),
        ],
        input=stereo.astype(np.float32).tobytes(),
        capture_output=True,
    )
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise MediaError(result.stderr.decode("utf-8", "ignore") or "Mix schreiben fehlgeschlagen")
    tmp.replace(path)


def mix_takes(
    project_id: str,
    project: dict,
    bed_gain: float = 1.0,
    voice_gain: float = 1.0,
) -> np.ndarray:
    beds = store.beds_clean_path(project_id)
    if not beds.exists():
        beds = store.beds_path(project_id)
    if not beds.exists():
        raise MediaError("Musikspur fehlt")
    bed_gain = clamp_mix_gain(bed_gain)
    voice_gain = clamp_mix_gain(voice_gain)
    out = np.array(_f32_stereo(beds, SR), dtype=np.float32, copy=True) * bed_gain
    n = len(out)
    fade = max(1, int(FADE * SR))
    for seg in project.get("segments") or []:
        if not seg.get("hasTake"):
            continue
        take_file = store.take_path(project_id, seg["id"])
        if not take_file.exists():
            continue
        take = _f32_stereo(take_file, SR)
        start = int(float(seg.get("start") or 0) * SR)
        if start >= n:
            continue
        gain = float(seg.get("takeGain") or 1) * voice_gain
        length = min(len(take), n - start)
        if length <= 0:
            continue
        chunk = take[:length] * gain
        if length > fade * 2:
            ramp = np.linspace(0, 1, fade, dtype=np.float32)[:, None]
            chunk[:fade] *= ramp
            chunk[-fade:] *= ramp[::-1]
        out[start : start + length] += chunk
    peak = float(np.max(np.abs(out))) if n else 0
    if peak > 0.99:
        out *= 0.99 / peak
    return out


def export_video(
    project_id: str,
    project: dict,
    bed_gain: float = 1.0,
    voice_gain: float = 1.0,
) -> Path:
    video = store.trimmed_path(project_id)
    if not video.exists():
        raise MediaError("Zuschnitt fehlt")
    mix = mix_takes(project_id, project, bed_gain=bed_gain, voice_gain=voice_gain)
    mix_path = store.project_dir(project_id) / "export_mix.wav"
    dest = store.project_dir(project_id) / "export.mp4"
    _write_wav(mix_path, mix)
    tmp = dest.with_name("export.tmp.mp4")
    result = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video),
            "-i",
            str(mix_path),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(tmp),
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise MediaError(result.stderr.strip() or "Video packen fehlgeschlagen")
    tmp.replace(dest)
    return dest
