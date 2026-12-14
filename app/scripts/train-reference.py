"""Fit Sprig's reference matcher from the public photo manifest.

Run build-vision.py once to cache species.onnx. Only the optional --download
mode contacts the image archive. An existing collection is verified offline.
See docs/model.md for the data sources, version pins and rebuild steps.
"""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import onnx
import onnxruntime as ort
from onnx import TensorProto, helper
from PIL import Image, ImageOps

APP = Path(__file__).resolve().parents[1]
SCRIPTS = APP / "scripts"
LABELS = json.loads((SCRIPTS / "reference-labels.json").read_bytes())
DIM = 128
ORIGINAL = 110
MODEL_SHA = "63fc7e20c9c6fd287dfa38322fa27d0f1c4f8cd84cd26c8bbad48685505a933e"


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-7)


def inputs():
    with (APP / "public/licenses/references.csv").open(encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for key in ("sha256", "observation_id", "photo_id"):
        assert len(set(r[key] for r in rows)) == len(rows)
    order = [LABELS.index(r["plant"]) for r in rows]
    assert order == sorted(order)
    return rows


def read_photo(row, photos, download):
    photo_id, ext = row["photo_id"], row["extension"]
    if not photo_id.isdecimal() or ext.lower() not in ("jpg", "jpeg"):
        raise ValueError("Invalid photo locator")
    path = photos / (photo_id + ".jpg")
    if path.exists():
        data = path.read_bytes()
    elif download:
        url = f"https://inaturalist-open-data.s3.amazonaws.com/photos/{photo_id}/small.{ext}"
        request = Request(url, headers={"User-Agent": "Sprig reference training/2.1"})
        with urlopen(request, timeout=30) as response:
            data = response.read(1024 * 1024)
    else:
        raise FileNotFoundError(path)
    if hashlib.sha256(data).hexdigest() != row["sha256"]:
        raise ValueError(f"Photo {photo_id} has changed")
    if not path.exists():
        path.write_bytes(data)
    with Image.open(path) as source:
        return ImageOps.exif_transpose(source).convert("RGB")


def extract(rows, checkpoint, photos, download):
    if hashlib.sha256(checkpoint.read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError("Unexpected feature extractor version")
    model = onnx.load(checkpoint)
    model.graph.output.append(
        helper.make_tensor_value_info("/Div_output_0", TensorProto.FLOAT, ["batch", 768])
    )
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    encoder = ort.InferenceSession(
        model.SerializeToString(), options, providers=["CPUExecutionProvider"]
    )
    photos.mkdir(exist_ok=True, parents=True)
    norm = np.array([0.485, 0.456, 0.406], dtype="f")
    sd = np.array([0.229, 0.224, 0.225], dtype="f")
    views = []
    for i, row in enumerate(rows):
        raw = read_photo(row, photos, download)
        method = Image.Resampling.BILINEAR
        pair = (
            ImageOps.pad(raw, (224, 224), method=method, color=(124, 116, 104)),
            ImageOps.fit(raw, (224, 224), method=method, bleed=0.0625),
        )
        ref = []
        for view in pair:
            rgb = (np.asarray(view, dtype="f") / 255 - norm) / sd
            pixels = np.ascontiguousarray(rgb.transpose(2, 0, 1)[None])
            logits, vector = encoder.run(None, {"pixel_values": pixels})
            ref.append(np.concatenate((logits.ravel(), vector.ravel())))
        views.append(ref)
        if (i + 1) % 100 == 0:
            print(i + 1, "of", len(rows), flush=True)
    return np.array(views)


def fit(rows, views, output):
    # Share a single feature space across the two views of each observation.
    assert views.shape == (len(rows), 2, ORIGINAL + 768)
    y = np.array([LABELS.index(r["plant"]) for r in rows])
    potted = np.array([int(r["cultivated"]) for r in rows])
    counts = np.bincount(y, minlength=len(LABELS))
    features = unit(views[:, :, ORIGINAL:].mean(axis=1))
    center = features.mean(axis=0)
    x = unit(features - center)
    weights = np.zeros(len(x))
    means = np.zeros((len(LABELS), x.shape[1]), dtype="f")
    for k, count in enumerate(counts):
        if not count:
            continue
        assert count >= 5
        select = y == k
        v = x[select]
        # Downweight outliers and favor the appearance of cultivated plants.
        w = np.maximum(0.05, v @ unit(v.mean(axis=0)) - 0.1) ** 0.9
        w *= np.where(potted[select], 1.4, 0.9)
        if k < ORIGINAL:
            logits = views[select, :, :ORIGINAL]
            exp = np.exp(logits - logits.max(axis=-1, keepdims=True))
            votes = (exp / exp.sum(axis=2, keepdims=True))[:, :, k]
            w *= 0.5 + np.sqrt(votes.mean(axis=1))
        weights[select] = w / w.mean()
        means[k] = unit(np.average(v, axis=0, weights=w))

    # Ridge regression supports the distinctions between similar plants. A
    # second vote uses actual neighbors, including unusual leaf forms.
    train = x * np.sqrt(weights[:, None])
    targets = np.eye(len(LABELS))[y] * np.sqrt(weights[:, None])
    cov = train.T @ train
    reg = 0.5 * cov.trace() / len(cov)
    rank = unit(np.linalg.solve(cov + reg * np.eye(len(cov)), train.T @ targets).T)
    axes = np.linalg.eigh(x.T @ x)[1][:, -DIM:][:, ::-1].copy()
    # Choose a deterministic sign for every principal component.
    axes *= np.sign(axes[np.abs(axes).argmax(axis=0), np.arange(DIM)])
    vectors = x @ axes
    scale = np.maximum(1e-8, np.abs(vectors).max(axis=0) / 127)
    codes = np.rint(vectors / scale).clip(-127, 127).astype(np.int8)
    # Pre-scale the query projection instead of materializing float vectors.
    # The prior compensates for unequal numbers of photos per class.
    bias = np.log(weights) - 0.73 * np.log(counts[y])
    np.savez_compressed(
        output,
        center=center,
        means=means,
        rank=rank.astype("f"),
        projection=(axes * scale).astype("f"),
        codes=codes,
        bias=bias.astype("f"),
        counts=counts.astype("i"),
        labels=np.array(LABELS),
    )
    print(len(y), "references across", int(np.count_nonzero(counts)), "labels")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("--photos", type=Path)
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--output", type=Path, default=SCRIPTS / "reference-head.npz")
    args = parser.parse_args()
    manifest = inputs()
    training = extract(
        manifest,
        args.cache / "species.onnx",
        args.photos or args.cache / "photos",
        args.download,
    )
    fit(manifest, training, args.output)
