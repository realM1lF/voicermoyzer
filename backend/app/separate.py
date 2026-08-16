from __future__ import annotations

import array
import logging
import shutil
import subprocess
import sys
from pathlib import Path

from .media import MediaError, _run

log = logging.getLogger(__name__)

GAIN_MIN = 0.2
GAIN_MAX = 5.0
BAND_MIN = 0.3
BAND_MAX = 3.0


def extract_wav_hi(video: Path, dest: Path) -> None:
    tmp = dest.with_name(f"{dest.stem}.tmp{dest.suffix}")
    _run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video),
            "-ac",
            "2",
            "-ar",
            "44100",
            str(tmp),
        ]
    )
    tmp.replace(dest)


def take_gain(vocal_rms: float, take_rms: float) -> float:
    if take_rms <= 1e-6:
        return 1.0
    if vocal_rms <= 1e-6:
        return 1.0
    return max(GAIN_MIN, min(GAIN_MAX, vocal_rms / take_rms))


def _pcm(path: Path, start: float | None = None, end: float | None = None, af: str | None = None) -> array.array:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error"]
    if start is not None:
        cmd += ["-ss", f"{start:.3f}"]
    cmd += ["-i", str(path)]
    if start is not None and end is not None:
        cmd += ["-t", f"{max(0.05, end - start):.3f}"]
    if af:
        cmd += ["-af", af]
    cmd += ["-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1"]
    result = subprocess.run(cmd, capture_output=True)
    raw = result.stdout
    samples = array.array("h")
    if result.returncode != 0 or not raw:
        return samples
    samples.frombytes(raw[: len(raw) - (len(raw) % 2)])
    return samples


def _gated_rms(samples: array.array, gate: float = 0.012) -> float:
    if not samples:
        return 0.0
    hop = 320
    kept: list[int] = []
    for i in range(0, len(samples) - hop, hop):
        chunk = samples[i : i + hop]
        acc = sum(int(s) * int(s) for s in chunk) / len(chunk)
        level = (acc**0.5) / 32768.0
        if level >= gate:
            kept.extend(chunk)
    use = kept or list(samples)
    acc = sum(int(s) * int(s) for s in use) / len(use)
    return (acc**0.5) / 32768.0


def _peak(samples: array.array) -> float:
    if not samples:
        return 0.0
    return max(abs(int(s)) for s in samples) / 32768.0


def _loud(bands: dict[str, float]) -> float:
    rms = float(bands.get("rms") or 0)
    mid = float(bands.get("mid") or 0)
    return 0.55 * rms + 0.45 * mid


def measure_rms(path: Path, start: float | None = None, end: float | None = None) -> float:
    return _gated_rms(_pcm(path, start, end))


def measure_bands(path: Path, start: float | None = None, end: float | None = None) -> dict[str, float]:
    full = _pcm(path, start, end)
    return {
        "rms": round(_gated_rms(full), 5),
        "peak": round(_peak(full), 5),
        "low": round(_gated_rms(_pcm(path, start, end, "lowpass=f=300")), 5),
        "mid": round(_gated_rms(_pcm(path, start, end, "highpass=f=300,lowpass=f=3000")), 5),
        "high": round(_gated_rms(_pcm(path, start, end, "highpass=f=3000")), 5),
    }


def take_match(orig: dict[str, float], take: dict[str, float]) -> tuple[float, dict[str, float]]:
    gain = take_gain(_loud(orig), _loud(take))
    take_peak = float(take.get("peak") or 0)
    if take_peak > 1e-6 and take_peak * gain > 0.95:
        gain = max(GAIN_MIN, 0.95 / take_peak)

    def band(key: str) -> float:
        src = float(orig.get(key) or 0)
        dst = float(take.get(key) or 0)
        if src <= 1e-6 or dst <= 1e-6:
            return 1.0
        return max(BAND_MIN, min(BAND_MAX, (src / dst) / max(gain, 1e-6)))

    return gain, {"low": round(band("low"), 3), "mid": round(band("mid"), 3), "high": round(band("high"), 3)}


def fit_take(stem: Path, take_path: Path, start: float, end: float) -> tuple[dict[str, float], float, dict[str, float]]:
    orig = measure_bands(stem, start, end)
    take = measure_bands(take_path)
    gain, bands = take_match(orig, take)
    return orig, gain, bands


def separate_stems(src: Path, vocals: Path, beds: Path, engine: str = "cfs") -> None:
    if engine == "bandit":
        from .bandit import separate_film as separate_bandit

        separate_bandit(src, vocals, beds)
        log.info("Stems Bandit: %s + %s", vocals.name, beds.name)
        return
    if engine == "bandit2":
        from .bandit_v2 import separate_film as separate_bandit2

        separate_bandit2(src, vocals, beds)
        log.info("Stems Bandit v2: %s + %s", vocals.name, beds.name)
        return
    try:
        from .cfs import separate_film

        separate_film(src, vocals, beds)
        log.info("Stems CFS: %s + %s", vocals.name, beds.name)
        return
    except Exception as exc:
        log.warning("CFS fehlgeschlagen, Demucs: %s", exc)
    out_root = src.parent / "demucs_out"
    if out_root.exists():
        shutil.rmtree(out_root)
    out_root.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "demucs",
            "--two-stems=vocals",
            "-n",
            "htdemucs",
            "-o",
            str(out_root),
            str(src),
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise MediaError(result.stderr.strip() or result.stdout.strip() or "Demucs fehlgeschlagen")
    found_v = next(out_root.rglob("vocals.wav"), None)
    found_b = next(out_root.rglob("no_vocals.wav"), None)
    if found_v is None or found_b is None:
        raise MediaError("Demucs hat keine Stems geschrieben")
    shutil.copy2(found_v, vocals)
    shutil.copy2(found_b, beds)
    shutil.rmtree(out_root, ignore_errors=True)
    log.info("Stems: %s + %s", vocals.name, beds.name)


def _f32_stereo(path: Path, sr: int = 44100):
    import numpy as np

    result = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(path),
            "-ac",
            "2",
            "-ar",
            str(sr),
            "-f",
            "f32le",
            "pipe:1",
        ],
        capture_output=True,
    )
    raw = result.stdout
    if result.returncode != 0 or not raw:
        raise MediaError(result.stderr.decode("utf-8", "ignore") or "Stem unlesbar")
    data = np.frombuffer(raw, dtype=np.float32)
    if data.size % 2:
        data = data[: data.size - 1]
    return data.reshape(-1, 2)


def debleed_beds(beds: Path, vocals: Path, dest: Path) -> None:
    import numpy as np
    from scipy.signal import istft, stft

    sr = 44100
    nperseg = 2048
    noverlap = 1536
    bed = _f32_stereo(beds, sr)
    voice = _f32_stereo(vocals, sr)
    n = min(len(bed), len(voice))
    bed = bed[:n]
    voice = voice[:n]
    freqs = np.fft.rfftfreq(nperseg, 1 / sr)
    mid = (freqs >= 200) & (freqs <= 4000)
    alpha = np.where(mid, 14.0, 2.0)
    out = np.zeros_like(bed)
    for ch in range(2):
        _, _, spec_b = stft(bed[:, ch], fs=sr, nperseg=nperseg, noverlap=noverlap)
        _, _, spec_v = stft(voice[:, ch], fs=sr, nperseg=nperseg, noverlap=noverlap)
        keep = np.abs(spec_b) / (np.abs(spec_b) + alpha[:, None] * np.abs(spec_v) + 1e-8)
        _, clean = istft(spec_b * keep, fs=sr, nperseg=nperseg, noverlap=noverlap)
        out[: min(n, len(clean)), ch] = clean[:n]
    tmp = dest.with_name(f"{dest.stem}.tmp.wav")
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
        input=out.astype(np.float32).tobytes(),
        capture_output=True,
    )
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise MediaError(result.stderr.decode("utf-8", "ignore") or "Beds-Clean fehlgeschlagen")
    tmp.replace(dest)
    log.info("Beds clean: %s", dest.name)
