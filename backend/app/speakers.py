from __future__ import annotations

import logging
import os
import uuid
from pathlib import Path

import numpy as np

from .media import _run

log = logging.getLogger(__name__)

MAX_SPEAKERS = 6
CHUNK = 6.0
SOLO_RATIO = 0.22
MATCH = 0.28


def _cache() -> Path:
    path = Path(__file__).resolve().parents[2] / ".cache" / "speechbrain"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _mono16(src: Path, dest: Path) -> None:
    _run(["ffmpeg", "-y", "-i", str(src), "-ac", "1", "-ar", "16000", str(dest)])


def _write_wav(path: Path, samples: np.ndarray, rate: int = 16000) -> None:
    import torch
    import torchaudio

    peak = float(np.max(np.abs(samples))) if samples.size else 0.0
    wave = samples.astype(np.float32)
    if peak > 1.0:
        wave = wave / peak
    torchaudio.save(str(path), torch.from_numpy(wave).unsqueeze(0), rate)


def _rms(x: np.ndarray) -> float:
    if x.size == 0:
        return 0.0
    return float(np.sqrt(np.mean(np.square(x))))


def _cos(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / ((np.linalg.norm(a) * np.linalg.norm(b)) + 1e-8))


def _turns_from_track(samples: np.ndarray, rate: int, speaker: str) -> list[dict]:
    hop = int(rate * 0.04)
    win = int(rate * 0.08)
    gate = max(0.012, _rms(samples) * 0.18)
    on = False
    start = 0.0
    out: list[dict] = []
    i = 0
    while i + win <= len(samples):
        level = _rms(samples[i : i + win])
        t = i / rate
        if level >= gate and not on:
            on = True
            start = t
        if on and level < gate:
            if t - start >= 0.2:
                out.append({"speakerId": speaker, "start": round(start, 3), "end": round(t, 3)})
            on = False
        i += hop
    if on and (len(samples) / rate) - start >= 0.2:
        out.append({"speakerId": speaker, "start": round(start, 3), "end": round(len(samples) / rate, 3)})
    return out


def assign_speakers(segments: list[dict], turns: list[dict], speaker_ids: list[str]) -> list[dict]:
    fallback = speaker_ids[0] if speaker_ids else "all"
    labeled: list[dict] = []
    for seg in segments:
        start = float(seg["start"])
        end = float(seg["end"])
        hits: dict[str, float] = {}
        for turn in turns:
            a = max(start, float(turn["start"]))
            b = min(end, float(turn["end"]))
            if b - a > 0.05:
                hits[turn["speakerId"]] = hits.get(turn["speakerId"], 0.0) + (b - a)
        if not hits:
            next_seg = dict(seg)
            next_seg["speakerId"] = fallback
            labeled.append(next_seg)
            continue
        ranked = sorted(hits.items(), key=lambda item: item[1], reverse=True)
        top = ranked[0][1]
        chosen = [sid for sid, dur in ranked if dur >= max(0.18, top * 0.45)]
        if not chosen:
            chosen = [ranked[0][0]]
        for i, sid in enumerate(chosen):
            next_seg = dict(seg)
            if i > 0:
                next_seg["id"] = uuid.uuid4().hex[:10]
            next_seg["speakerId"] = sid
            labeled.append(next_seg)
    labeled.sort(key=lambda item: (float(item["start"]), item.get("speakerId") or ""))
    return labeled


def _pyannote(vocals: Path, dest: Path) -> tuple[list[str], list[dict]] | None:
    token = os.environ.get("HF_TOKEN") or os.environ.get("HUGGING_FACE_HUB_TOKEN")
    if not token:
        return None
    try:
        from pyannote.audio import Pipeline
    except ImportError:
        return None
    mix = dest / "_mix16.wav"
    _mono16(vocals, mix)
    pipe = Pipeline.from_pretrained("pyannote/speech-separation-ami-1.0", token=token)
    diarization, sources = pipe(str(mix))
    ids: list[str] = []
    turns: list[dict] = []
    data = np.asarray(sources.data)
    labels = list(diarization.labels())
    for i, label in enumerate(labels):
        if i >= data.shape[1]:
            break
        sid = f"S{i}"
        ids.append(sid)
        _write_wav(dest / f"{sid}.wav", data[:, i], 16000)
    for segment, _, label in diarization.itertracks(yield_label=True):
        try:
            idx = labels.index(label)
        except ValueError:
            continue
        turns.append({"speakerId": f"S{idx}", "start": round(float(segment.start), 3), "end": round(float(segment.end), 3)})
    mix.unlink(missing_ok=True)
    if not ids:
        return None
    log.info("pyannote: %s Sprecher", len(ids))
    return ids, turns


def _speechbrain(vocals: Path, dest: Path) -> tuple[list[str], list[dict]] | None:
    try:
        import torch
        import torchaudio
        from speechbrain.inference.separation import SepformerSeparation
        from speechbrain.inference.speaker import EncoderClassifier
    except ImportError:
        log.warning("SpeechBrain fehlt, ein Sprecher")
        return None

    mix = dest / "_mix16.wav"
    _mono16(vocals, mix)
    wav, sr = torchaudio.load(str(mix))
    if wav.shape[0] > 1:
        wav = wav.mean(dim=0, keepdim=True)
    if sr != 16000:
        wav = torchaudio.functional.resample(wav, sr, 16000)
        sr = 16000
    samples = wav.squeeze(0).cpu().numpy()
    n = len(samples)
    if n < sr:
        mix.unlink(missing_ok=True)
        return None

    cache = _cache()
    sep = SepformerSeparation.from_hparams(source="speechbrain/sepformer-wsj02mix", savedir=str(cache / "sep"))
    enc = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb", savedir=str(cache / "enc"))
    device = torch.device("cpu")
    sep = sep.to(device)
    enc = enc.to(device)

    tracks: list[np.ndarray] = []
    cents: list[np.ndarray] = []

    def embed(audio: np.ndarray) -> np.ndarray:
        t = torch.from_numpy(audio.astype(np.float32)).unsqueeze(0)
        with torch.no_grad():
            vec = enc.encode_batch(t).squeeze().cpu().numpy()
        return vec.astype(np.float32).reshape(-1)

    def attach(audio: np.ndarray, emb: np.ndarray) -> int:
        best_i = -1
        best = -1.0
        for i, cent in enumerate(cents):
            score = _cos(emb, cent)
            if score > best:
                best = score
                best_i = i
        if best_i >= 0 and best >= MATCH:
            cents[best_i] = cents[best_i] * 0.7 + emb * 0.3
            return best_i
        if len(tracks) >= MAX_SPEAKERS:
            return max(range(len(cents)), key=lambda i: _cos(emb, cents[i]))
        tracks.append(np.zeros(n, dtype=np.float32))
        cents.append(emb)
        return len(tracks) - 1

    step = int(CHUNK * sr)
    pos = 0
    while pos < n:
        end = min(n, pos + step)
        chunk = samples[pos:end]
        if _rms(chunk) < 0.008:
            pos = end
            continue
        mix8 = torchaudio.functional.resample(
            torch.from_numpy(chunk.astype(np.float32)).unsqueeze(0),
            16000,
            8000,
        )
        with torch.no_grad():
            est = sep.separate_batch(mix8)
        # speechbrain: (batch, time, spk) or (batch, spk, time)
        arr = est.detach().cpu().numpy()
        if arr.ndim == 3 and arr.shape[-1] <= 4 and arr.shape[1] > 8:
            voices = [arr[0, :, i] for i in range(arr.shape[-1])]
        elif arr.ndim == 3:
            voices = [arr[0, i, :] for i in range(arr.shape[1])]
        else:
            voices = [chunk]
        up: list[np.ndarray] = []
        for voice in voices:
            v = torchaudio.functional.resample(
                torch.from_numpy(voice.astype(np.float32)).unsqueeze(0),
                8000,
                16000,
            ).squeeze(0).cpu().numpy()
            if len(v) < len(chunk):
                v = np.pad(v, (0, len(chunk) - len(v)))
            up.append(v[: len(chunk)])
        voices = up
        levels = [_rms(v) for v in voices]
        order = sorted(range(len(voices)), key=lambda i: levels[i], reverse=True)
        keep = [order[0]]
        if len(order) > 1 and levels[order[1]] >= levels[order[0]] * SOLO_RATIO:
            keep.append(order[1])
        for idx in keep:
            voice = voices[idx]
            if _rms(voice) < 0.006:
                continue
            sid = attach(voice, embed(voice))
            tracks[sid][pos : pos + len(voice)] += voice.astype(np.float32)
        pos = end

    mix.unlink(missing_ok=True)
    if not tracks:
        return None
    if len(tracks) == 2 and _rms(tracks[1]) < _rms(tracks[0]) * SOLO_RATIO:
        tracks = [tracks[0]]
    ids: list[str] = []
    turns: list[dict] = []
    for i, track in enumerate(tracks):
        sid = f"S{i}"
        ids.append(sid)
        _write_wav(dest / f"{sid}.wav", track, 16000)
        turns.extend(_turns_from_track(track, 16000, sid))
    log.info("SpeechBrain: %s Sprecher", len(ids))
    return ids, turns


def separate_speakers(vocals: Path, dest: Path) -> tuple[list[str], list[dict]]:
    dest.mkdir(parents=True, exist_ok=True)
    for old in dest.glob("S*.wav"):
        old.unlink()
    result = None
    try:
        result = _pyannote(vocals, dest)
    except Exception as exc:
        log.warning("pyannote Sprecher: %s", exc)
    if result is None:
        try:
            result = _speechbrain(vocals, dest)
        except Exception as exc:
            log.warning("SpeechBrain Sprecher: %s", exc)
    if result is None:
        return ["all"], []
    return result
