# Sprig • Photo check for houseplants

Choose **Take photo** or **Choose photo**. Start with the whole plant in daylight. Frame one plant with **Focus**, then use **Add second photo** to show an affected leaf and nearby healthy tissue. **Try sample** runs the same analysis with the supplied Monstera photo.

Tap the plant name or comparison list. **Side by side** shows your photo and one reference at a time. Use the arrows to compare leaf shapes and stems. Choose the closest match or continue with general care. You can also search by common name, scientific name or shape.

Tap a marker to inspect it, then confirm the change or ignore a normal pattern. Add observations about moisture, light, drainage and pests. **See care plan** opens the steps for this plant. Save both views, log care and compare progress in the journal. When you change a plant’s type, earlier checkups retain their original type.

## Photo pipeline

- `src/photo.ts` creates a JPEG up to 1,280 pixels on the long edge. Sprig never uploads the original photo or its metadata.
- `src/scan.ts` checks exposure, focus and dimensions. It sends the full frame and a central crop to the worker at 224 × 224 pixels, retaining a 320 × 320 view to locate marks.
- `src/runtime.ts` runs the bundled ONNX graph with single-threaded WebAssembly. The native app runs the same graph from its resources.
- `src/match.ts` evaluates the two views against a 110-label classifier and 4,943 reference photographs. It can combine a whole plant photo and a leaf detail. When the two leads conflict, the app offers a comparison.
- `src/vision.ts` maps possible changes to the original image from scene masks, damage scores and local colors. `src/evidence.ts` keeps tentative marks separate from confirmed observations.
- `src/botany.ts`, `src/identity.ts`, `src/garden.ts`, `src/care.ts` and `src/diagnose.ts` connect plant names, visual distinctions and growing conditions to the care plan and its sources.
- `src/store.ts` handles IndexedDB, backup validation, dates and calendar export. Existing version 1 gardens still work. Session storage preserves an unfinished check in the same tab.

## Install and run

The web build needs WebAssembly SIMD for photo analysis. Use Safari on iOS 16.4 or later. Open once online and let the app cache its interface, 8.8 MB of guide photos and about 37 MB of photo tools. The service worker reuses unchanged models after interface updates. For a Home Screen installation, open the app from its icon and load a sample while connected. Use **Settings → Save a backup** to move saved photos and care records between browser profiles, Home Screen installations or the Xcode build.

For local development use Node 22.22 or later.

```sh
npm ci
npm run check
npm test
npm run build
npm run dev
```

Open [the local preview](http://127.0.0.1:4397/). The preview serves the last build in `dist/`. Rebuild after edits. Serve this directory from the root of an HTTPS origin in production. Serve JavaScript, fonts, WebAssembly, CSS and the web manifest with their correct content types. Allow same-origin workers, scripts and model requests, WebAssembly compilation and blob and data images. The app requires no cross-origin isolation. The `qa` directory in the full project contains end-to-end tests for WebKit and Chromium. Run `node ../iPhone/sync-web.mjs` after a build to update the optional Xcode app.

## Model provenance and reproducibility

The exported model and label list are already included. To regenerate them, use Python 3.12 in an isolated environment and the following optional commands from this directory.

```sh
python3 -m pip install -r scripts/requirements-vision.txt
python3 scripts/build-vision.py .model-cache
```

The export checks SHA-256 digests for the upstream graph, label configuration and segmentation head. The patch weights in `scripts/spot-probe.json` are fitted separately. To retrain, run `python3 scripts/train-spots.py .model-cache` after the first export, then repeat the export and the web build. An image-level hash split assigned 472 image and mask pairs to training and 116 to evaluation. The reference weights in `scripts/reference-head.npz` come from [licensed public photos](public/licenses/references.csv). To refit those weights, use `python3 scripts/train-reference.py .model-cache --download` after the first export, then repeat the export and web build. User photos stay on the device.

See [model provenance and modifications](public/licenses/vision.txt) for links to [DINOv2](https://github.com/facebookresearch/dinov2), [Verdant](https://huggingface.co/m3r1al/verdant-plant-model), the [annotated images](https://huggingface.co/datasets/LeafNet75/Leaf-Disease-Segmentation-masks) and [ONNX Runtime](https://github.com/microsoft/onnxruntime). Third-party notices ship in `dist/licenses/`. The interface uses React, Lucide, DM Sans and Fraunces. The botanical artwork and original demo image were created with the built-in image generation tool.
