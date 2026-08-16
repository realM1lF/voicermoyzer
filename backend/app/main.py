from __future__ import annotations

import threading
import uuid
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from . import store
from .analyze import transcribe
from .export import export_video
from .media import MediaError, extract_wav, probe_duration, trim_video
from .separate import debleed_beds, extract_wav_hi, fit_take, measure_bands, separate_stems
from .speakers import assign_speakers, separate_speakers

ALLOWED = {".mp4", ".webm", ".mkv", ".mov", ".m4v"}

app = FastAPI(title="Voicermoyzer")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5180",
        "http://localhost:5180",
        "http://127.0.0.1:5173",
        "http://localhost:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TrimBody(BaseModel):
    inSec: float = Field(ge=0)
    outSec: float = Field(gt=0)


class SkipBody(BaseModel):
    skipped: bool = True


class AnalyzeBody(BaseModel):
    sep: str = "cfs"


SEP_ENGINES = {"cfs", "bandit", "bandit2"}


def _sep(value: str | None) -> str:
    engine = (value or "cfs").strip().lower()
    if engine not in SEP_ENGINES:
        raise HTTPException(400, "Trenner ist cfs, bandit oder bandit2")
    if engine == "bandit2":
        from .bandit_v2 import prefetch

        prefetch()
    return engine


def _get(project_id: str) -> dict:
    try:
        return store.load(project_id)
    except FileNotFoundError as exc:
        raise HTTPException(404, "Projekt nicht gefunden") from exc


def _segment(project: dict, segment_id: str) -> dict:
    for seg in project.get("segments", []):
        if seg["id"] == segment_id:
            return seg
    raise HTTPException(404, "Stelle nicht gefunden")


def _stem_for(project_id: str, seg: dict):
    stem = store.speaker_path(project_id, seg.get("speakerId") or "all")
    if not stem.exists():
        stem = store.vocals_path(project_id)
    return stem


def _apply_take_match(project_id: str, seg: dict) -> None:
    dest = store.take_path(project_id, seg["id"])
    if not dest.exists():
        return
    orig, gain, bands = fit_take(_stem_for(project_id, seg), dest, seg["start"], seg["end"])
    seg["vocalRms"] = orig["rms"]
    seg["vocalBands"] = {"low": orig["low"], "mid": orig["mid"], "high": orig["high"]}
    seg["takeGain"] = round(gain, 4)
    seg["takeBands"] = bands


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.post("/api/projects")
async def create_project(file: UploadFile = File(...), sep: str = Form("cfs")) -> dict:
    suffix = Path(file.filename or "clip.mp4").suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(400, "Nur mp4, webm, mkv, mov")
    project_id = uuid.uuid4().hex[:12]
    source_name = f"source{suffix}"
    dest = store.project_dir(project_id) / source_name
    dest.write_bytes(await file.read())
    try:
        duration = probe_duration(dest)
    except MediaError as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(400, f"Video unlesbar: {exc}") from exc
    try:
        extract_wav(dest, store.audio_path(project_id))
    except MediaError:
        pass
    project = {
        "id": project_id,
        "name": Path(file.filename or "clip").stem,
        "sourceName": source_name,
        "duration": round(duration, 3),
        "inSec": 0.0,
        "outSec": round(duration, 3),
        "status": "uploaded",
        "phase": None,
        "stems": False,
        "speakers": [],
        "error": None,
        "segments": [],
        "sep": _sep(sep),
    }
    return store.save(project)


@app.get("/api/projects/{project_id}")
def get_project(project_id: str) -> dict:
    project = _get(project_id)
    if project.get("status") == "ready" and project.get("mix") != 2:
        for seg in project.get("segments") or []:
            if seg.get("hasTake"):
                _apply_take_match(project_id, seg)
        project["mix"] = 2
        store.save(project)
    return project


@app.get("/api/projects/{project_id}/audio")
def get_audio(project_id: str) -> FileResponse:
    path = store.audio_path(project_id)
    if not path.exists():
        project = _get(project_id)
        src = store.trimmed_path(project_id)
        if not src.exists():
            src = store.source_path(project)
        try:
            extract_wav(src, path)
        except MediaError as exc:
            raise HTTPException(404, "Tonspur fehlt") from exc
    if not path.exists():
        raise HTTPException(404, "Tonspur fehlt")
    return FileResponse(path, media_type="audio/wav")


@app.get("/api/projects/{project_id}/video")
def get_video(project_id: str, kind: str = "auto") -> FileResponse:
    project = _get(project_id)
    trimmed = store.trimmed_path(project_id)
    if kind == "trimmed" or (kind == "auto" and trimmed.exists()):
        if not trimmed.exists():
            raise HTTPException(404, "Noch kein Zuschnitt")
        return FileResponse(trimmed, media_type="video/mp4")
    source = store.source_path(project)
    if not source.exists():
        raise HTTPException(404, "Quelle fehlt")
    return FileResponse(source)


@app.post("/api/projects/{project_id}/trim")
def trim_project(project_id: str, body: TrimBody) -> dict:
    project = _get(project_id)
    if body.outSec <= body.inSec:
        raise HTTPException(400, "Ende muss nach dem Start liegen")
    if body.outSec - body.inSec < 0.5:
        raise HTTPException(400, "Bereich ist zu kurz")
    if body.outSec > project["duration"] + 0.05:
        raise HTTPException(400, "Ende liegt hinter dem Video")
    if project.get("status") == "analyzing":
        raise HTTPException(409, "Analyse läuft noch")
    try:
        trim_video(
            store.source_path(project),
            store.trimmed_path(project_id),
            body.inSec,
            body.outSec,
        )
        extract_wav(store.trimmed_path(project_id), store.audio_path(project_id))
        extract_wav_hi(store.trimmed_path(project_id), store.audio_hi_path(project_id))
    except MediaError as exc:
        raise HTTPException(500, str(exc)) from exc
    project["inSec"] = round(body.inSec, 3)
    project["outSec"] = round(body.outSec, 3)
    project["status"] = "trimmed"
    project["phase"] = None
    project["stems"] = False
    project["speakers"] = []
    kept = store.take_archive(project.get("segments") or [])
    if kept:
        project["takeArchive"] = kept
    project["segments"] = []
    project["error"] = None
    return store.save(project)


def _run_analyze(project_id: str) -> None:
    project = store.load(project_id)
    wav = store.audio_path(project_id)
    try:
        if not wav.exists():
            raise RuntimeError("Tonspur fehlt, zuerst zuschneiden")
        old_segs = list(project.get("segments") or []) + list(project.get("takeArchive") or [])
        archived = store.take_archive(old_segs)
        if archived:
            project["takeArchive"] = archived
        project["phase"] = "transcribing"
        store.save(project)
        segments, engine = transcribe(wav)
        project["segments"] = segments
        project["engine"] = engine
        project["phase"] = "separating"
        store.save(project)
        hi = store.audio_hi_path(project_id)
        if not hi.exists():
            extract_wav_hi(store.trimmed_path(project_id), hi)
        vocals = store.vocals_path(project_id)
        beds = store.beds_path(project_id)
        engine = _sep(project.get("sep"))
        separate_stems(hi, vocals, beds, engine)
        project["sep"] = engine
        debleed_beds(beds, vocals, store.beds_clean_path(project_id))
        project["phase"] = "speakers"
        store.save(project)
        speaker_ids, turns = separate_speakers(vocals, store.speakers_dir(project_id))
        segments = assign_speakers(segments, turns, speaker_ids)
        for seg in segments:
            stem = store.speaker_path(project_id, seg.get("speakerId") or "all")
            if not stem.exists():
                stem = vocals
            bands = measure_bands(stem, seg["start"], seg["end"])
            seg["vocalRms"] = bands["rms"]
            seg["vocalBands"] = {"low": bands["low"], "mid": bands["mid"], "high": bands["high"]}
            seg["takeGain"] = 1.0
            seg["takeBands"] = {"low": 1.0, "mid": 1.0, "high": 1.0}
        store.rematch_takes(project_id, old_segs, segments)
        project.pop("takeArchive", None)
        project["segments"] = segments
        project["speakers"] = [{"id": sid} for sid in speaker_ids]
        project["stems"] = True
        project["phase"] = None
        project["status"] = "ready"
        project["error"] = None
    except Exception as exc:
        project["status"] = "error"
        project["phase"] = None
        project["error"] = str(exc)
    store.save(project)


@app.post("/api/projects/{project_id}/analyze")
def analyze_project(project_id: str, body: AnalyzeBody = AnalyzeBody()) -> dict:
    project = _get(project_id)
    if not store.audio_path(project_id).exists():
        raise HTTPException(400, "Zuerst Bereich festlegen")
    project["sep"] = _sep(body.sep)
    project["status"] = "analyzing"
    project["phase"] = "transcribing"
    project["error"] = None
    store.save(project)
    threading.Thread(target=_run_analyze, args=(project_id,), daemon=True).start()
    return project


@app.post("/api/projects/{project_id}/segments/{segment_id}/take")
async def upload_take(project_id: str, segment_id: str, file: UploadFile = File(...)) -> dict:
    project = _get(project_id)
    seg = _segment(project, segment_id)
    dest = store.take_write_path(project_id, segment_id)
    dest.write_bytes(await file.read())
    seg["hasTake"] = True
    seg["skipped"] = False
    _apply_take_match(project_id, seg)
    return store.save(project)


@app.delete("/api/projects/{project_id}/segments/{segment_id}/take")
def delete_take(project_id: str, segment_id: str) -> dict:
    project = _get(project_id)
    seg = _segment(project, segment_id)
    store.take_clear(project_id, segment_id)
    seg["hasTake"] = False
    return store.save(project)


@app.post("/api/projects/{project_id}/segments/{segment_id}/skip")
def skip_segment(project_id: str, segment_id: str, body: SkipBody) -> dict:
    project = _get(project_id)
    seg = _segment(project, segment_id)
    seg["skipped"] = body.skipped
    if body.skipped:
        store.take_clear(project_id, segment_id)
        seg["hasTake"] = False
        seg["takeGain"] = 1.0
        seg["takeBands"] = {"low": 1.0, "mid": 1.0, "high": 1.0}
    return store.save(project)


@app.get("/api/projects/{project_id}/stems/speaker/{speaker_id}")
def get_speaker_stem(project_id: str, speaker_id: str) -> FileResponse:
    _get(project_id)
    path = store.speaker_path(project_id, speaker_id)
    if not path.exists():
        raise HTTPException(404, "Sprecher-Spur fehlt")
    return FileResponse(path, media_type="audio/wav")


@app.get("/api/projects/{project_id}/stems/{kind}")
def get_stem(project_id: str, kind: str) -> FileResponse:
    _get(project_id)
    if kind == "vocals":
        path = store.vocals_path(project_id)
    elif kind == "beds":
        clean = store.beds_clean_path(project_id)
        path = clean if clean.exists() else store.beds_path(project_id)
    else:
        raise HTTPException(404, "Unbekannter Stem")
    if not path.exists():
        raise HTTPException(404, "Stem fehlt, Analyse erneut starten")
    return FileResponse(path, media_type="audio/wav", headers={"Cache-Control": "no-store"})


@app.get("/api/projects/{project_id}/export")
def get_export(
    project_id: str,
    bedGain: float = 1.0,
    voiceGain: float = 1.0,
) -> FileResponse:
    project = _get(project_id)
    if project.get("status") != "ready" or not project.get("stems"):
        raise HTTPException(400, "Zuerst aufnehmen, dann holen")
    try:
        path = export_video(project_id, project, bed_gain=bedGain, voice_gain=voiceGain)
    except MediaError as exc:
        raise HTTPException(500, str(exc)) from exc
    name = "".join(ch if ch.isalnum() or ch in "-_" else "-" for ch in (project.get("name") or "clip"))
    return FileResponse(
        path,
        media_type="video/mp4",
        filename=f"{name or 'clip'}-sync.mp4",
        headers={"Cache-Control": "no-store"},
    )


@app.get("/api/projects/{project_id}/takes/{segment_id}")
def get_take(project_id: str, segment_id: str) -> FileResponse:
    path = store.take_path(project_id, segment_id)
    if not path.exists():
        raise HTTPException(404, "Keine Aufnahme")
    mime = "audio/wav" if path.suffix == ".wav" else "audio/webm"
    return FileResponse(path, media_type=mime, headers={"Cache-Control": "no-store"})
