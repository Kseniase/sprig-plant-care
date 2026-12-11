# How Sprig reads a leaf photo

The browser and the Swift app use the same [ONNX graph](../app/public/vision/sprig.onnx). A browser worker runs it through ONNX Runtime Web with single-threaded WebAssembly SIMD. The iPhone bundle loads the same weights from its resources.

## From pixels to a care plan

1. [Photo preparation](../app/src/photo.ts) creates a JPEG up to 1,280 pixels on the long edge. The [scan pipeline](../app/src/scan.ts) checks size, brightness, contrast and sharpness. It keeps a 320 × 320 image for locating marks and sends a normalized 224 × 224 RGB image to the model.
2. A shared DINOv2 ViT-S/14 backbone supplies three outputs. The name classifier scores [110 labels](../app/src/labels.ts). The scene classifier assigns 150 category scores to each of 256 patches. A small logistic classifier estimates visible damage in each patch.
3. [Photo interpretation](../app/src/vision.ts) combines the leaf mask and damage estimates with neighboring colors and shapes. It reports up to one representative area per visible sign. Coordinates are fractions of the original image dimensions. A numbered pin identifies an area to inspect.
4. Plant labels with the same common name are grouped. A suggested name needs a grouped score of at least 0.42 and a lead of at least 0.12 over the next group. These are selection thresholds. Scores do not represent the probability of a correct diagnosis.
5. The [care engine](../app/src/diagnose.ts) uses the confirmed plant, selected signs and growing conditions. It ranks likely causes, chooses compatible actions and suggests a follow-up. The user can correct the name and signs or save an unmarked photo for comparison.

Leaf patterns, shadows, bright reflections, background objects and older growth can resemble damage. Unknown varieties may resemble one of the listed plants. The app uses separate questions for conditions that a photo cannot show.

## Export the model

The repository ships the model once, in `app/public/vision/`. It is included in both release builds. Normal development requires only Node.js. To regenerate the graph, use Python 3.12 in an isolated environment. From the repository root on macOS or Linux, run the following.

```sh
cd app
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r scripts/requirements-vision.txt
python scripts/build-vision.py .model-cache
```

The [export script](../app/scripts/build-vision.py) downloads the pinned Verdant model, label configuration and DINOv2 segmentation head. It verifies their SHA-256 digests, fuses the normalization and linear layers, attaches the [damage classifier](../app/scripts/spot-probe.json) and validates the resulting graph. See the [model attribution](../app/public/licenses/vision.txt) for the original files and changes.

The exported graph for version 2.0.0 has SHA-256 digest `7a9b0a3c2be28f9003fb96a69c3103bf68fc74b402669786cebc615599fb681c`.

## Refit the damage classifier

After the first export, the following commands also download the annotated image dataset and compute patch features locally.

```sh
python scripts/train-spots.py .model-cache
python scripts/build-vision.py .model-cache
npm run build
```

The [training script](../app/scripts/train-spots.py) splits 588 image and mask pairs by image hash. This keeps patches from each photo together. The original run used 472 images for training and 116 for evaluation. It fits a logistic regression on unambiguous patches and prints patch-level metrics on the held-out images. Those metrics describe the damage classifier alone. They do not measure identification or care-plan accuracy. Reference images and training data are omitted from the application and repository.
