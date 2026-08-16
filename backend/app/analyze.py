from __future__ import annotations

import logging
import math
import re
import uuid
from pathlib import Path

from .media import detect_speech_ffmpeg

log = logging.getLogger(__name__)

_model = None
_SENTENCE = re.compile(r"(?<=[.!?…])\s+")


def merge_segments(
    segments: list[dict],
    gap: float = 0.2,
    min_len: float = 0.25,
    max_len: float = 6.5,
) -> list[dict]:
    cleaned = [s for s in segments if (s["end"] - s["start"]) >= min_len]
    if not cleaned:
        return []
    out = [dict(cleaned[0])]
    for seg in cleaned[1:]:
        prev = out[-1]
        joined = seg["end"] - prev["start"]
        if seg["start"] - prev["end"] <= gap and joined <= max_len:
            prev["end"] = seg["end"]
            prev["text"] = f"{prev.get('text', '')} {seg.get('text', '')}".strip()
        else:
            out.append(dict(seg))
    split: list[dict] = []
    for seg in out:
        split.extend(split_long(seg, max_len))
    return split


def split_long(seg: dict, max_len: float = 6.5) -> list[dict]:
    start = float(seg["start"])
    end = float(seg["end"])
    text = (seg.get("text") or "").strip()
    dur = end - start
    if dur <= max_len:
        return [dict(seg)]
    parts = [p.strip() for p in _SENTENCE.split(text) if p.strip()]
    if len(parts) <= 1:
        n = max(2, math.ceil(dur / max_len))
        piece = dur / n
        return [
            {
                "start": start + i * piece,
                "end": start + (i + 1) * piece,
                "text": text if i == 0 else "",
            }
            for i in range(n)
        ]
    total = sum(len(part) for part in parts) or 1
    out: list[dict] = []
    cursor = start
    for i, part in enumerate(parts):
        span = dur * (len(part) / total)
        stop = end if i == len(parts) - 1 else cursor + span
        chunk = {"start": cursor, "end": stop, "text": part}
        out.extend(split_long(chunk, max_len) if stop - cursor > max_len + 0.4 else [chunk])
        cursor = stop
    return out


def _load_whisper():
    global _model
    if _model is not None:
        return _model
    from faster_whisper import WhisperModel

    _model = WhisperModel("small", device="cpu", compute_type="int8")
    return _model


def transcribe(wav: Path) -> tuple[list[dict], str]:
    try:
        model = _load_whisper()
        raw, _info = model.transcribe(
            str(wav),
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 350},
        )
        segments = [
            {"start": float(s.start), "end": float(s.end), "text": (s.text or "").strip()}
            for s in raw
            if (s.text or "").strip()
        ]
        engine = "whisper"
        if not segments:
            log.info("Whisper ohne Text, suche Stille")
            segments = detect_speech_ffmpeg(wav)
            engine = "silence"
    except Exception as exc:
        log.warning("Whisper nicht nutzbar, suche Stille: %s", exc)
        segments = detect_speech_ffmpeg(wav)
        engine = "silence"

    merged = merge_segments(segments)
    labeled = []
    for seg in merged:
        labeled.append(
            {
                "id": uuid.uuid4().hex[:10],
                "start": round(float(seg["start"]), 3),
                "end": round(float(seg["end"]), 3),
                "text": seg.get("text") or "",
                "hasTake": False,
                "skipped": False,
                "vocalRms": 0.0,
                "takeGain": 1.0,
            }
        )
    return labeled, engine
