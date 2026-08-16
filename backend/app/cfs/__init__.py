from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
import torch

from .consistency import dnr_consistency
from .dnr_dataset import SAMPLE_RATE, SOURCE_NAMES
from .mrx import MRX

WEIGHTS = Path(__file__).resolve().parents[2] / ".cache" / "cfs" / "default_mrx_pre_trained_weights.pth"
WEIGHTS_URL = (
    "https://media.githubusercontent.com/media/merlresearch/cocktail-fork-separation/"
    "main/checkpoints/default_mrx_pre_trained_weights.pth"
)

_model: MRX | None = None


def _load() -> MRX:
    global _model
    if _model is not None:
        return _model
    if not WEIGHTS.exists() or WEIGHTS.stat().st_size < 1_000_000:
        WEIGHTS.parent.mkdir(parents=True, exist_ok=True)
        from urllib.request import urlretrieve

        urlretrieve(WEIGHTS_URL, WEIGHTS)
    model = MRX().eval()
    state = torch.load(WEIGHTS, map_location="cpu", weights_only=True)
    model.load_state_dict(state)
    _model = model
    return model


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
            str(SAMPLE_RATE),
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
            str(SAMPLE_RATE),
            "-i",
            "pipe:0",
            str(tmp),
        ],
        input=stereo.tobytes(),
        capture_output=True,
    )
    if result.returncode != 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(result.stderr.decode("utf-8", "ignore") or "Stem schreiben fehlgeschlagen")
    tmp.replace(path)


def separate_film(src: Path, speech: Path, beds: Path) -> None:
    mix = _read_wav(src)
    model = _load()
    with torch.no_grad():
        out = model(mix)
        out = dnr_consistency(mix, out, mode="music_sfx")
    stems = {name: out[i] for i, name in enumerate(SOURCE_NAMES)}
    _write_wav(speech, stems["speech"])
    _write_wav(beds, stems["music"] + stems["sfx"])
