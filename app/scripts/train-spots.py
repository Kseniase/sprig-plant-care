"""Train the small visible-damage probe. No user images or network inference.
Run with an absolute or relative cache path containing the source files for
build-vision.py and the pinned, unmodified public image/mask dataset.
"""

import hashlib
import io
import json
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import pyarrow.parquet as pq
from onnx import TensorProto, helper
from PIL import Image
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from threadpoolctl import threadpool_limits

app = Path(__file__).resolve().parents[1]
root = Path(sys.argv[1] if len(sys.argv) > 1 else ".model-cache")
graph_path = root / "species.onnx"
if not graph_path.is_file():
    raise SystemExit("Run scripts/build-vision.py first with the same cache directory.")
masks = root / "masks.parquet"
if not masks.exists():
    urllib.request.urlretrieve(
        "https://huggingface.co/datasets/LeafNet75/Leaf-Disease-Segmentation-masks/resolve/5c9e83204a7ded1f642709269290919023620f8e/data/train-00000-of-00001.parquet",
        masks,
    )


def verify_file(path, digest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected version of {path.name}")


verify_file(masks, "7b44b3e7435f782eb7ed4d94e4720a365910f4b51cd742660a7ba64c3f727a87")
verify_file(
    graph_path, "63fc7e20c9c6fd287dfa38322fa27d0f1c4f8cd84cd26c8bbad48685505a933e"
)
model = onnx.load(graph_path)
model.graph.output.append(
    helper.make_tensor_value_info(
        "/Slice_output_0", TensorProto.FLOAT, ["batch", 256, 384]
    )
)
opt = ort.SessionOptions()
opt.intra_op_num_threads = 4
run = ort.InferenceSession(
    model.SerializeToString(), opt, providers=["CPUExecutionProvider"]
)


def extract(im):
    rgb = np.asarray(
        im.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR), dtype="f"
    )
    data = ((rgb / 255.0 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).astype("f")
    return run.run(
        ["/Slice_output_0"], {"pixel_values": data.transpose(2, 0, 1)[None]}
    )[0][0]


if __name__ == "__main__":
    cache = root / "activations-v1.npz"
    if not cache.exists():
        table = pq.read_table(masks)
        X, Y, train = [], [], []
        t = time.time()
        for i in range(len(table)):
            x = table["image"][i].as_py()["bytes"]
            y = table["mask"][i].as_py()["bytes"]
            image = Image.open(io.BytesIO(x))
            mask = Image.open(io.BytesIO(y))
            a = np.array(mask)
            if a.ndim == 3:
                a = a[:, :, :3].max(-1)
            if not a.any():
                continue
            threshold = 0 if a.max() < 16 else 127
            mask = Image.fromarray(np.uint8(a > threshold) * 255)
            ratio = (
                np.asarray(
                    mask.resize((16, 16), Image.Resampling.BOX), dtype="f"
                ).reshape(-1)
                / 255.0
            )
            X.append(extract(image))
            Y.append(ratio)
            train.append(int.from_bytes(hashlib.sha256(x).digest()[:4], "big") % 5 != 0)
            if i % 100 == 0:
                print(i, round(time.time() - t, 1), flush=True)
        X, Y, train = np.array(X), np.array(Y), np.array(train)
        np.savez(cache, X=X, Y=Y, train=train)
    else:
        with np.load(cache) as data:
            X, Y, train = (data[k] for k in ("X", "Y", "train"))
    # Learn only from annotated or clearly negative patches. Split by whole
    # source image, never by random adjacent patches in one photo.
    known = (Y < 0.015) | (Y >= 0.24)
    fit = known & train[:, None]
    test = known & ~train[:, None]
    print(
        "Images",
        len(X),
        "train",
        sum(train),
        "held-out",
        sum(~train),
        "train patches",
        sum(fit.ravel()),
        "test patches",
        sum(test.ravel()),
        flush=True,
    )
    with threadpool_limits(limits=3):
        head = LogisticRegression(solver="lbfgs", C=0.0005, max_iter=180, tol=1e-5)
        head.fit(X[fit], Y[fit] > 0.1)
        gt = Y[test] > 0.1
        scored = head.predict_proba(X[test])[:, 1]
        print(
            "Patch AUROC",
            roc_auc_score(gt, scored),
            "AP",
            average_precision_score(gt, scored),
            "positive fraction",
            gt.mean(),
        )
        for t in [0.25, 0.4, 0.5, 0.65, 0.75, 0.85]:
            print(
                "threshold",
                t,
                "precision",
                np.mean(gt[scored >= t]),
                "recall",
                np.mean(scored[gt] >= t),
            )
    (app / "scripts/spot-probe.json").write_text(
        json.dumps(
            {
                "weights": np.round(head.coef_.ravel(), 9).tolist(),
                "bias": round(float(head.intercept_[0]), 9),
            }
        )
        + "\n"
    )
