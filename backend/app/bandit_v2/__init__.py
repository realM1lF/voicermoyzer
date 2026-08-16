from __future__ import annotations

import logging
import subprocess
import sys
import threading
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import torch
import yaml

log = logging.getLogger(__name__)

CACHE = Path(__file__).resolve().parents[3] / ".cache" / "bandit_v2"
WEIGHTS = CACHE / "checkpoint-multi.ckpt"
CONFIG = CACHE / "config_dnr_bandit_v2_mus64.yaml"
VENDOR = CACHE / "vendor"
WEIGHTS_URLS = [
    "https://huggingface.co/jsoncx/bandit-v2/resolve/main/checkpoint-multi.ckpt",
    "https://zenodo.org/api/records/12701995/files/checkpoint-multi.ckpt/content",
    "https://zenodo.org/records/12701995/files/checkpoint-multi.ckpt?download=1",
]
CONFIG_URL = (
    "https://raw.githubusercontent.com/ZFTurbo/Music-Source-Separation-Training/"
    "main/configs/config_dnr_bandit_v2_mus64.yaml"
)
RAW = "https://raw.githubusercontent.com/ZFTurbo/Music-Source-Separation-Training/main/"
MODEL_FILES = [
    "models/bandit_v2/bandit.py",
    "models/bandit_v2/bandsplit.py",
    "models/bandit_v2/film.py",
    "models/bandit_v2/maskestim.py",
    "models/bandit_v2/tfmodel.py",
    "models/bandit_v2/utils.py",
]
SR = 48000
OUT_SR = 44100

_model = None
_stems: list[str] = []
_chunk = 384000
_overlap = 4
_prefetch_lock = threading.Lock()


def _fetch(url: str, dest: Path, min_size: int = 1) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size >= min_size:
        return
    tmp = dest.with_suffix(dest.suffix + ".part")
    last = None
    urls = WEIGHTS_URLS if dest == WEIGHTS else [url]
    for candidate in urls:
        try:
            req = Request(candidate, headers={"User-Agent": "voicermoyzer"})
            with urlopen(req, timeout=120) as src, tmp.open("wb") as dst:
                while True:
                    chunk = src.read(1024 * 1024)
                    if not chunk:
                        break
                    dst.write(chunk)
            if tmp.exists() and tmp.stat().st_size >= min_size:
                tmp.replace(dest)
                return
            last = RuntimeError(f"Download zu klein: {candidate}")
        except Exception as exc:
            last = exc
    raise RuntimeError(f"Download fehlgeschlagen: {dest.name}") from last


def _patch_vendor() -> None:
    bandit = VENDOR / "models/bandit_v2/bandit.py"
    text = bandit.read_text(encoding="utf-8")
    text = text.replace("import pytorch_lightning as pl\n", "")
    text = text.replace("class BaseEndToEndModule(pl.LightningModule):", "class BaseEndToEndModule(nn.Module):")
    bandit.write_text(text, encoding="utf-8")
    utils = VENDOR / "models/bandit_v2/utils.py"
    raw = utils.read_text(encoding="utf-8")
    raw = raw.replace("from librosa import hz_to_midi, midi_to_hz\n", "")
    raw = raw.replace(
        "from torchaudio import functional as taF\n",
        (
            "from torchaudio import functional as taF\n\n"
            "def hz_to_midi(hz):\n"
            "    hz = np.asarray(hz)\n"
            "    return 12.0 * np.log2(np.maximum(hz, 1e-6) / 440.0) + 69.0\n\n"
            "def midi_to_hz(midi):\n"
            "    midi = np.asarray(midi)\n"
            "    return 440.0 * np.power(2.0, (midi - 69.0) / 12.0)\n"
        ),
    )
    utils.write_text(raw, encoding="utf-8")


def _ensure() -> None:
    _fetch(CONFIG_URL, CONFIG, 200)
    _fetch(WEIGHTS_URLS[0], WEIGHTS, 400_000_000)
    for rel in MODEL_FILES:
        _fetch(RAW + rel, VENDOR / rel, 20)
    for rel in ("models/__init__.py", "models/bandit_v2/__init__.py"):
        path = VENDOR / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            path.write_text("", encoding="utf-8")
    marker = VENDOR / ".patched"
    if not marker.exists():
        _patch_vendor()
        marker.write_text("1", encoding="utf-8")


def _read_wav(path: Path) -> torch.Tensor:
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
            str(SR),
            "-f",
            "f32le",
            "pipe:1",
        ],
        capture_output=True,
    )
    if result.returncode != 0 or not result.stdout:
        raise RuntimeError(result.stderr.decode("utf-8", "ignore") or "Tonspur unlesbar")
    data = np.frombuffer(result.stdout, dtype=np.float32)
    if data.size % 2:
        data = data[: data.size - 1]
    return torch.from_numpy(np.ascontiguousarray(data.reshape(-1, 2).T))


def _write_wav(path: Path, wav: torch.Tensor) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    stereo = wav.detach().cpu().numpy().T.astype(np.float32)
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
            str(SR),
            "-i",
            "pipe:0",
            "-ar",
            str(OUT_SR),
            str(tmp),
        ],
        input=stereo.tobytes(),
        capture_output=True,
    )
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(result.stderr.decode("utf-8", "ignore") or "Stem schreiben fehlgeschlagen")
    tmp.replace(path)


def _load():
    global _model, _stems, _chunk, _overlap
    if _model is not None:
        return _model
    _ensure()
    if str(VENDOR) not in sys.path:
        sys.path.insert(0, str(VENDOR))
    for key in list(sys.modules):
        if key == "models" or key.startswith("models."):
            origin = getattr(sys.modules[key], "__file__", "") or ""
            if str(VENDOR) not in origin:
                del sys.modules[key]
    from models.bandit_v2.bandit import Bandit

    cfg = yaml.safe_load(CONFIG.read_text(encoding="utf-8").replace("!!python/tuple", ""))
    kwargs = dict(cfg["kwargs"])
    _stems = list(kwargs["stems"])
    _chunk = int(cfg.get("audio", {}).get("chunk_size") or 384000)
    _overlap = max(1, int(cfg.get("inference", {}).get("num_overlap") or 4))
    fs = int(cfg.get("audio", {}).get("sample_rate") or SR)
    model = Bandit(fs=fs, **kwargs)
    state = torch.load(WEIGHTS, map_location="cpu", weights_only=False)
    if isinstance(state, dict) and "state_dict" in state:
        state = state["state_dict"]
    if isinstance(state, dict):
        cleaned = {}
        for key, val in state.items():
            if key.startswith("loss_handler"):
                continue
            cleaned[key[6:] if key.startswith("model.") else key] = val
        state = cleaned
    incompat = model.load_state_dict(state, strict=False)
    if incompat.missing_keys:
        log.warning("Bandit v2 missing %s keys, z.B. %s", len(incompat.missing_keys), incompat.missing_keys[:4])
    model.eval()
    _model = model
    return model


def prefetch() -> None:
    if WEIGHTS.exists() and WEIGHTS.stat().st_size >= 400_000_000:
        return

    def run() -> None:
        if not _prefetch_lock.acquire(blocking=False):
            return
        try:
            _ensure()
            log.info("Bandit v2 bereit: %s", WEIGHTS)
        except Exception:
            log.exception("Bandit-v2-Download fehlgeschlagen")
        finally:
            _prefetch_lock.release()

    threading.Thread(target=run, daemon=True, name="bandit2-prefetch").start()


def _separate_chunk(model, mix: torch.Tensor) -> torch.Tensor:
    with torch.no_grad():
        out = model(mix.unsqueeze(0))
    if out.ndim == 4:
        return out[0]
    if out.ndim == 3:
        return out
    raise RuntimeError(f"Bandit-v2-Ausgabe unerwartet: {tuple(out.shape)}")


def separate_film(src: Path, speech: Path, beds: Path) -> None:
    mix = _read_wav(src)
    if mix.shape[0] != 2:
        mix = mix.repeat(2, 1) if mix.shape[0] == 1 else mix[:2]
    model = _load()
    total = mix.shape[-1]
    if total <= _chunk:
        stems = _separate_chunk(model, mix)[:, :, :total]
    else:
        hop = max(1, _chunk // 2)
        acc = None
        weight = torch.zeros(total)
        win = torch.hann_window(_chunk, periodic=False)
        start = 0
        while start < total:
            stop = min(total, start + _chunk)
            chunk = mix[:, start:stop]
            if chunk.shape[-1] < _chunk:
                chunk = torch.nn.functional.pad(chunk, (0, _chunk - chunk.shape[-1]))
            part = _separate_chunk(model, chunk)[:, :, : stop - start]
            if acc is None:
                acc = torch.zeros(part.shape[0], mix.shape[0], total)
            fade = win[: stop - start]
            acc[:, :, start:stop] += part * fade
            weight[start:stop] += fade
            if stop >= total:
                break
            start += hop
        stems = acc / weight.clamp_min(1e-6)
    names = {name: stems[i] for i, name in enumerate(_stems)}
    voice = names.get("speech")
    if voice is None:
        raise RuntimeError("Bandit v2 hat keine speech-Spur")
    _write_wav(speech, voice)
    _write_wav(beds, mix - voice)
