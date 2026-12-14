# How Sprig reads a plant photo

The browser and Swift app run the same [ONNX graph](../app/public/vision/sprig.onnx). In the browser, a worker runs ONNX Runtime Web using single-threaded WebAssembly SIMD. The iPhone bundle loads the same weights locally.

## From pixels to a care plan

1. [Photo preparation](../app/src/photo.ts) creates a JPEG up to 1,280 pixels on the long edge. The [scan pipeline](../app/src/scan.ts) checks size, brightness, contrast and sharpness. It retains a 320 × 320 view to locate changes and sends two normalized 224 × 224 RGB views to the model. One contains the full frame with padding. The other centers a square spanning 87.5% of the shorter edge.
2. A shared DINOv2 ViT-S/14 backbone supplies six outputs. Verdant scores 110 plant labels. The scene head scores 150 categories over 256 patches. A logistic classifier estimates visible damage per patch. Three reference outputs provide class similarities, a learned ranking and neighbor votes.
3. The [matcher](../app/src/match.ts) combines the original scores with the reference results, pools two pairs of aliases and checks that the views agree. It considers the absolute strength of the match, the margin over the runner-up and how much tissue looks damaged. The scores rank candidates. Sprig shows up to three suggestions and waits for confirmation before applying plant-specific guidance.
4. The [marker rules](../app/src/vision.ts) map both patch grids back to image coordinates. They combine nearby colors, texture and shapes with scene and damage scores, discounting repeated leaf patterns, flowers and containers. Each visible sign gets at most one representative pin. The app asks whether it is a new change.
5. With two photographs the [comparison](../app/src/match.ts) gives the whole plant priority for the name and keeps each pin on the close-up. Clear disagreement suppresses the single suggestion. A manual selection stays in force.
6. The [care engine](../app/src/diagnose.ts) uses [confirmed changes](../app/src/evidence.ts), plant type and growing conditions. A checkup can also record a baseline with no changes. See the [evaluation](evaluation.md) for separate tests of names, markers and care logic.

## Plant coverage

The [directory](../app/src/botany.ts) contains 168 labels, including broader groups and aliases. The reference matcher has 4,943 public photographs for 155 labels, including 49 outside the original 110. Some guide entries are available only through search. The [guide index](../app/specimens/index.json) maps 153 labels to bundled CC0 reference photos. Builds verify their checksums and licenses against the [attribution manifest](../app/public/licenses/references.csv).

## Export the graph

Normal app development requires only Node.js. To regenerate the graph, use Python 3.12 in an isolated environment. From the repository root on macOS or Linux, run the following.

```sh
cd app
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r scripts/requirements-vision.txt
python scripts/build-vision.py .model-cache
```

The [exporter](../app/scripts/build-vision.py) downloads a pinned Verdant graph, label configuration and DINOv2 segmentation head. It verifies the upstream SHA-256 digests, fuses normalization and linear layers, attaches both fitted classifiers and the compressed reference index, then validates the graph. The [model notice](../app/public/licenses/vision.txt) lists the revisions and modifications.

| Version 2.1.0 file | SHA-256 |
| --- | --- |
| `public/vision/sprig.onnx` | `673647afd43536f2b578ca2126ee575a34af999bd0cd5c9f3b2ff752f99fcdb8` |
| `scripts/reference-head.npz` | `661fa72b8857e2161eec7047da33263779d13486c827617f2b603d12bb138ca2` |

## Refit the reference matcher

After the initial export, run these commands in `app/`. The optional download retrieves the public small JPEGs in the manifest. Omit `--download` to use an existing cache. The script checks the image hash before use.

```sh
python scripts/train-reference.py .model-cache --download
python scripts/build-vision.py .model-cache
npm run build
```

The [fitting script](../app/scripts/train-reference.py) averages two views for each observation. It centers and normalizes 768-dimensional descriptors, then fits weighted class prototypes and a ridge regression. A 128-dimensional projection and signed 8-bit index store examples of individual plants. Per-image weights reduce the influence of outliers and compensate for uneven class counts. The full image collection stays in the local training cache.

## Refit the damage classifier

```sh
python scripts/train-spots.py .model-cache
python scripts/build-vision.py .model-cache
npm run build
```

The [training script](../app/scripts/train-spots.py) splits 588 annotated image and mask pairs by image hash, keeping every patch of a photo together. It fits a logistic regression on unambiguous patches from 472 images and measures patch-level performance using the remaining 116. [Marker evaluation](evaluation.md) checks where Sprig places the pins after mapping and filtering.
