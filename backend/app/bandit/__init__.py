from __future__ import annotations

import sys
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
import torch
import yaml

from ..cfs import _read_wav, _write_wav

CACHE = Path(__file__).resolve().parents[2] / ".cache" / "bandit"
WEIGHTS = CACHE / "model_bandit_plus_dnr_sdr_11.47.chpt"
CONFIG = CACHE / "config_dnr_bandit_bsrnn_multi_mus64.yaml"
VENDOR = CACHE / "vendor"
WEIGHTS_URL = (
    "https://github.com/ZFTurbo/Music-Source-Separation-Training/releases/"
    "download/v.1.0.3/model_bandit_plus_dnr_sdr_11.47.chpt"
)
CONFIG_URL = (
    "https://github.com/ZFTurbo/Music-Source-Separation-Training/releases/"
    "download/v.1.0.3/config_dnr_bandit_bsrnn_multi_mus64.yaml"
)
RAW = "https://raw.githubusercontent.com/ZFTurbo/Music-Source-Separation-Training/main/"
MODEL_FILES = [
    "models/bandit/core/model/__init__.py",
    "models/bandit/core/model/_spectral.py",
    "models/bandit/core/model/bsrnn/__init__.py",
    "models/bandit/core/model/bsrnn/bandsplit.py",
    "models/bandit/core/model/bsrnn/core.py",
    "models/bandit/core/model/bsrnn/maskestim.py",
    "models/bandit/core/model/bsrnn/tfmodel.py",
    "models/bandit/core/model/bsrnn/utils.py",
    "models/bandit/core/model/bsrnn/wrapper.py",
]

_model = None
_stems: list[str] = []
_chunk = 264600
_overlap = 4


def _fetch(url: str, dest: Path, min_size: int = 1) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size >= min_size:
        return
    tmp = dest.with_suffix(dest.suffix + ".part")
    urlretrieve(url, tmp)
    tmp.replace(dest)


def _patch_vendor() -> None:
    wrapper = VENDOR / "models/bandit/core/model/bsrnn/wrapper.py"
    text = wrapper.read_text(encoding="utf-8")
    text = text.replace("import pytorch_lightning as pl\n", "")
    text = text.replace("class BandSplitWrapperBase(pl.LightningModule):", "class BandSplitWrapperBase(nn.Module):")
    wrapper.write_text(text, encoding="utf-8")
    utils = VENDOR / "models/bandit/core/model/bsrnn/utils.py"
    raw = utils.read_text(encoding="utf-8")
    raw = raw.replace("from librosa import hz_to_midi, midi_to_hz\n", "")
    raw = raw.replace("from spafe.fbanks import bark_fbanks\n", "")
    raw = raw.replace("from spafe.utils.converters import erb2hz, hz2bark, hz2erb\n", "")
    raw = raw.replace(
        "from torchaudio.functional.functional import _create_triangular_filterbank\n",
        (
            "def hz_to_midi(hz):\n"
            "    hz = np.asarray(hz)\n"
            "    return 12.0 * np.log2(np.maximum(hz, 1e-6) / 440.0) + 69.0\n\n"
            "def midi_to_hz(midi):\n"
            "    midi = np.asarray(midi)\n"
            "    return 440.0 * np.power(2.0, (midi - 69.0) / 12.0)\n\n"
        ),
    )
    utils.write_text(raw, encoding="utf-8")


def _ensure() -> None:
    _fetch(CONFIG_URL, CONFIG, 200)
    _fetch(WEIGHTS_URL, WEIGHTS, 1_000_000)
    for rel in MODEL_FILES:
        dest = VENDOR / rel
        _fetch(RAW + rel, dest, 20)
    for rel in (
        "models/__init__.py",
        "models/bandit/__init__.py",
        "models/bandit/core/__init__.py",
        "models/bandit/core/model/bsrnn/__init__.py",
    ):
        path = VENDOR / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists():
            path.write_text("", encoding="utf-8")
    marker = VENDOR / ".patched"
    if not marker.exists():
        _patch_vendor()
        marker.write_text("1", encoding="utf-8")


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
    from models.bandit.core.model import MultiMaskMultiSourceBandSplitRNNSimple

    cfg = yaml.safe_load(CONFIG.read_text(encoding="utf-8"))
    model_cfg = dict(cfg["model"])
    _stems = list(model_cfg["stems"])
    _chunk = int(cfg.get("audio", {}).get("chunk_size") or 264600)
    _overlap = max(1, int(cfg.get("inference", {}).get("num_overlap") or 4))
    model = MultiMaskMultiSourceBandSplitRNNSimple(**model_cfg)
    state = torch.load(WEIGHTS, map_location="cpu", weights_only=False)
    if isinstance(state, dict) and "state_dict" in state:
        state = state["state_dict"]
    if isinstance(state, dict) and state and next(iter(state)).startswith("model."):
        state = {key[6:]: val for key, val in state.items() if key.startswith("model.")}
    model.load_state_dict(state, strict=False)
    model.eval()
    _model = model
    return model


def _separate_chunk(model, mix: torch.Tensor) -> torch.Tensor:
    with torch.no_grad():
        out = model(mix.unsqueeze(0))
    if out.ndim == 4:
        return out[0]
    if out.ndim == 3:
        return out
    raise RuntimeError(f"Bandit-Ausgabe unerwartet: {tuple(out.shape)}")


def separate_film(src: Path, speech: Path, beds: Path) -> None:
    mix = _read_wav(src)
    if mix.shape[0] != 2:
        mix = mix.repeat(2, 1) if mix.shape[0] == 1 else mix[:2]
    model = _load()
    total = mix.shape[-1]
    if total <= _chunk:
        acc = _separate_chunk(model, mix)[:, :, :total]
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
        acc = acc / weight.clamp_min(1e-6)
    names = {name: acc[i] for i, name in enumerate(_stems)}
    voice = names.get("speech")
    if voice is None:
        raise RuntimeError("Bandit hat keine speech-Spur")
    _write_wav(speech, voice)
    _write_wav(beds, mix - voice)
