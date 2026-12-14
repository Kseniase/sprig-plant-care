"""Prepare LeafNet75's held-out rows, using train-spots.py's split and threshold.
Run in the model export environment. No image or mask is committed.
"""

import hashlib
import io
import json
import sys
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
from PIL import Image

source = Path(sys.argv[1] if len(sys.argv) > 1 else "app/.model-cache/masks.parquet")
folder = Path(__file__).resolve().parents[1] / "validation/leaves"
folder.mkdir(parents=True, exist_ok=True)
digest = "7b44b3e7435f782eb7ed4d94e4720a365910f4b51cd742660a7ba64c3f727a87"
if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
    raise ValueError("Unexpected dataset revision")
table = pq.read_table(source)
records = []
for i in range(len(table)):
    image = table["image"][i].as_py()["bytes"]
    sha = hashlib.sha256(image)
    if int.from_bytes(sha.digest()[:4], "big") % 5:
        continue
    pixels = np.array(Image.open(io.BytesIO(table["mask"][i].as_py()["bytes"])))
    if pixels.ndim == 3:
        pixels = pixels[:, :, :3].max(-1)
    if not pixels.any():
        continue
    mask = Image.fromarray(np.uint8(pixels > (0 if pixels.max() < 16 else 127)) * 255)
    downsampled = mask.resize((128, 128), Image.Resampling.BOX)
    (folder / f"{i}.bin").write_bytes(downsampled.tobytes())
    (folder / f"{i}.jpg").write_bytes(image)
    records.append({"row": i, "sha256": sha.hexdigest()})
if len(records) != 116:
    raise ValueError("Unexpected evaluation split")
(folder / "manifest.json").write_text(json.dumps(records))
print(len(records), "images prepared")
