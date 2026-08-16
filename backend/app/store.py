from __future__ import annotations

import json
import shutil
import threading
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "projects"
DATA.mkdir(parents=True, exist_ok=True)

_lock = threading.Lock()


def project_dir(project_id: str) -> Path:
    path = DATA / project_id
    path.mkdir(parents=True, exist_ok=True)
    return path


def project_json(project_id: str) -> Path:
    return project_dir(project_id) / "project.json"


def load(project_id: str) -> dict[str, Any]:
    path = project_json(project_id)
    if not path.exists():
        raise FileNotFoundError(project_id)
    with _lock:
        return json.loads(path.read_text(encoding="utf-8"))


def save(project: dict[str, Any]) -> dict[str, Any]:
    path = project_json(project["id"])
    with _lock:
        path.write_text(json.dumps(project, indent=2, ensure_ascii=False), encoding="utf-8")
    return project


def source_path(project: dict[str, Any]) -> Path:
    return project_dir(project["id"]) / project["sourceName"]


def trimmed_path(project_id: str) -> Path:
    return project_dir(project_id) / "trimmed.mp4"


def audio_path(project_id: str) -> Path:
    return project_dir(project_id) / "audio.wav"


def audio_hi_path(project_id: str) -> Path:
    return project_dir(project_id) / "audio_hi.wav"


def vocals_path(project_id: str) -> Path:
    return project_dir(project_id) / "vocals.wav"


def beds_path(project_id: str) -> Path:
    return project_dir(project_id) / "beds.wav"


def beds_clean_path(project_id: str) -> Path:
    return project_dir(project_id) / "beds_clean.wav"


def take_path(project_id: str, segment_id: str) -> Path:
    folder = project_dir(project_id) / "takes"
    folder.mkdir(exist_ok=True)
    wav = folder / f"{segment_id}.wav"
    webm = folder / f"{segment_id}.webm"
    if wav.exists() or not webm.exists():
        return wav
    return webm


def take_write_path(project_id: str, segment_id: str) -> Path:
    folder = project_dir(project_id) / "takes"
    folder.mkdir(exist_ok=True)
    (folder / f"{segment_id}.webm").unlink(missing_ok=True)
    return folder / f"{segment_id}.wav"


def speakers_dir(project_id: str) -> Path:
    path = project_dir(project_id) / "speakers"
    path.mkdir(exist_ok=True)
    return path


def speaker_path(project_id: str, speaker_id: str) -> Path:
    if speaker_id == "all":
        return vocals_path(project_id)
    return speakers_dir(project_id) / f"{speaker_id}.wav"


def take_clear(project_id: str, segment_id: str) -> None:
    folder = project_dir(project_id) / "takes"
    (folder / f"{segment_id}.wav").unlink(missing_ok=True)
    (folder / f"{segment_id}.webm").unlink(missing_ok=True)


def take_archive(segments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [seg for seg in segments if seg.get("hasTake")]


def take_relink(project_id: str, old_id: str, new_id: str) -> bool:
    src = take_path(project_id, old_id)
    if not src.exists():
        return False
    if old_id == new_id:
        return True
    dest = project_dir(project_id) / "takes" / f"{new_id}{src.suffix}"
    if dest.resolve() != src.resolve():
        shutil.copy2(src, dest)
    return dest.exists()


def rematch_takes(
    project_id: str,
    old_segs: list[dict[str, Any]],
    new_segs: list[dict[str, Any]],
) -> None:
    used: set[int] = set()
    for new in new_segs:
        span = max(0.05, float(new["end"]) - float(new["start"]))
        best_i: int | None = None
        best_overlap = 0.0
        best_score = 0.0
        for i, old in enumerate(old_segs):
            if i in used or not old.get("hasTake"):
                continue
            overlap = min(float(new["end"]), float(old["end"])) - max(float(new["start"]), float(old["start"]))
            if overlap <= 0:
                continue
            score = overlap
            if old.get("speakerId") and old.get("speakerId") == new.get("speakerId"):
                score += 0.05
            if score > best_score:
                best_score = score
                best_overlap = overlap
                best_i = i
        if best_i is None or best_overlap < 0.4 * span:
            continue
        old = old_segs[best_i]
        if not take_relink(project_id, old["id"], new["id"]):
            continue
        used.add(best_i)
        new["hasTake"] = True
        new["takeGain"] = old.get("takeGain", 1.0)
        new["takeBands"] = old.get("takeBands") or {"low": 1.0, "mid": 1.0, "high": 1.0}
