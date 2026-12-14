"""Rebuild Sprig's on-device recognition and segmentation graph from its pinned inputs.

Use Python 3.12 with onnx, torch and numpy. Pass a cache directory as argv[1].
The two source checkpoints are Apache 2.0. See public/licenses/vision.txt.
"""

import hashlib
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import torch
from onnx import TensorProto, helper, numpy_helper

APP = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1] if len(sys.argv) > 1 else ".model-cache")
cache.mkdir(exist_ok=True, parents=True)
BASE = "https://huggingface.co/m3r1al/verdant-plant-model/resolve/239d591ffc13815a054492d3924966a76740dc01/"


def pinned(name, url, digest):
    path = cache / name
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected version of " + name)
    return path


species = pinned(
    "species.onnx",
    BASE + "species_dinov2_v12_int8.onnx",
    "63fc7e20c9c6fd287dfa38322fa27d0f1c4f8cd84cd26c8bbad48685505a933e",
)
config = pinned(
    "config.json",
    BASE + "config.json",
    "84b1483e4ba51b833fc40129d96d55dfea9f8a61378f8f5261ffcfc2ce4a7c2e",
)
ade = pinned(
    "ade.pth",
    "https://dl.fbaipublicfiles.com/dinov2/dinov2_vits14/dinov2_vits14_ade20k_linear_head.pth",
    "67e10225e0bf1e2c6e8bc9e07020211ab58cbb4aa14efbaa32c52914931c4ade",
)
model = onnx.load(species)
graph = model.graph
# Last 16 x 16 DINOv2 patches, without the class token. Meta's vits14
# ADE20K linear config takes the last block only (in_index=[3]).
patches = "/Slice_output_0"
assert any(patches in node.output for node in graph.node)
state = torch.load(ade, map_location="cpu", weights_only=True)["state_dict"]


def get(key):
    return state["decode_head." + key].float().numpy()


# Fuse inference-time SyncBatchNorm and the 1x1 150-class convolution.
scale = get("bn.weight") / np.sqrt(get("bn.running_var") + 1e-5)
offset = get("bn.bias") - get("bn.running_mean") * scale
W = get("conv_seg.weight")[:, :, 0, 0]
b = get("conv_seg.bias") + W @ offset
graph.initializer.extend(
    [
        numpy_helper.from_array(
            np.ascontiguousarray((W * scale).T), name="scene_weights"
        ),
        numpy_helper.from_array(b, name="scene_bias"),
    ]
)
graph.node.extend(
    [
        helper.make_node("MatMul", [patches, "scene_weights"], ["scene_raw"]),
        helper.make_node("Add", ["scene_raw", "scene_bias"], ["scene"]),
    ]
)
graph.output.append(
    helper.make_tensor_value_info("scene", TensorProto.FLOAT, ["batch", 256, 150])
)
# Binary visual damage score per patch, independently of the plant-name head.
probe = json.loads((APP / "scripts/spot-probe.json").read_bytes())
graph.initializer.extend(
    [
        numpy_helper.from_array(
            np.array(probe["weights"], dtype="f")[:, None], name="patch_weights"
        ),
        numpy_helper.from_array(
            np.array([probe["bias"]], dtype="f"), name="patch_bias"
        ),
    ]
)
graph.node.extend(
    [
        helper.make_node("MatMul", [patches, "patch_weights"], ["patch_raw"]),
        helper.make_node("Add", ["patch_raw", "patch_bias"], ["patch_logit"]),
        helper.make_node("Sigmoid", ["patch_logit"], ["damage"]),
    ]
)
graph.output.append(
    helper.make_tensor_value_info("damage", TensorProto.FLOAT, ["batch", 256, 1])
)
# Sprig's image reference matcher uses the same descriptor as Verdant.
# Keep the original output so older rotation/cached clients can still read it.
reference = np.load(APP / "scripts/reference-head.npz", allow_pickle=False)
names = reference["labels"].tolist()
counts = reference["counts"].tolist()
assert names == json.loads((APP / "scripts/reference-labels.json").read_bytes())
assert sum(counts) == len(reference["codes"]) == len(reference["bias"])
assert len(counts) == len(names)


def constant(name, value):
    graph.initializer.append(numpy_helper.from_array(np.ascontiguousarray(value), name=name))


def node(op, inputs, output, **attrs):
    graph.node.append(helper.make_node(op, inputs, [output], **attrs))


def vector_output(name, n):
    graph.output.append(helper.make_tensor_value_info(name, TensorProto.FLOAT, ["batch", n]))


constant("gallery_center", reference["center"])
constant("gallery_directions", reference["means"].T)
constant("gallery_rank", reference["rank"].T)
constant("gallery_axes", reference["projection"])
constant("gallery_codes", reference["codes"].T)
constant("gallery_bias", reference["bias"])
constant("gallery_temp", np.array([18], dtype="f"))
constant("gallery_floor", np.array([1e-7], dtype="f"))
node("Sub", ["/Div_output_0", "gallery_center"], "offset_query")
node("ReduceL2", ["offset_query"], "query_norm", axes=[1], keepdims=1)
node("Max", ["query_norm", "gallery_floor"], "query_divisor")
node("Div", ["offset_query", "query_divisor"], "query")
node("MatMul", ["query", "gallery_directions"], "similarity")
node("MatMul", ["query", "gallery_rank"], "ranking")
node("MatMul", ["query", "gallery_axes"], "projected")
node("Cast", ["gallery_codes"], "gallery_bank", to=TensorProto.FLOAT)
node("MatMul", ["projected", "gallery_bank"], "distances")
node("Mul", ["distances", "gallery_temp"], "votes")
node("Add", ["votes", "gallery_bias"], "neighbors")
vector_output("similarity", len(names))
vector_output("ranking", len(names))
vector_output("neighbors", sum(counts))
model.doc_string = "Sprig 2.1. Image reference matcher + DINOv2 + Verdant species v1.2 + ADE20K linear semantic segmentation. See licenses/vision.txt."
onnx.checker.check_model(model)
out = APP / "public/vision"
out.mkdir(exist_ok=True, parents=True)
onnx.save(model, out / "sprig.onnx")
labels = json.loads(config.read_bytes())["species_head"]["labels"]
assert names[: len(labels)] == labels
(APP / "src/labels.ts").write_text(
    "// Generated by scripts/build-vision.py\nexport const plantLabels = "
    + ("[\n" + "".join("  " + repr(label) + ",\n" for label in labels) + "]")
    + " as const\n"
    + "export const referenceLabels = [...plantLabels,\n"
    + "".join("  " + repr(label) + ",\n" for label in names[len(labels):])
    + "] as const\n"
    + "export const referenceCounts: readonly number[] = [\n"
    + "".join("  " + ", ".join(map(str, counts[i:i + 16])) + ",\n"
              for i in range(0, len(counts), 16))
    + "]\n"
)
print("Built", out / "sprig.onnx", len(labels), "plant classes")
