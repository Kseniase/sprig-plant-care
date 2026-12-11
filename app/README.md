# Sprig • Photo check for houseplants

Open Sprig and choose **Take photo** or **Choose photo**. Fill the frame with a plant in daylight. Include one affected leaf and nearby healthy growth. **Try sample** runs the same analysis with the supplied Monstera photo.

Sprig suggests a plant name when the match is clear. It places numbered markers on possible yellowing, brown areas and dark spots. Tap a marker for an enlarged view or to ignore it. Tap the plant name to change the match. Answer **How does the soil feel?** for a more specific plan. **Edit symptoms & conditions** lets you add clues such as soft stems, pests, the available light or a pot without drainage. Open **See care plan**, check off actions and save to a new or existing plant. Use the journal to compare photos over time.

## Photo pipeline

- `src/photo.ts` decodes the input into pixels and creates a JPEG up to 1,280 px on the long edge. The original file and its metadata are never uploaded by Sprig.
- `src/scan.ts` checks exposure, focus and dimensions. It supplies a normalized 224 × 224 RGB tensor to a same-origin browser worker and retains a 320 × 320 view for locating marks.
- `src/runtime.ts` runs the bundled ONNX graph with a single-threaded WebAssembly runtime. The native app runs the same graph from its resources. No API key, cloud inference or external model host is used.
- `src/vision.ts` combines 110 name scores, a 16 × 16 scene grid and 256 visible-damage scores with the shape and color of leaf regions. It suppresses uncertain names, filters non-plant images and maps candidate regions to the photo. The three outputs are visible signs. A root problem or watering need depends on the conditions the user supplies.
- `src/identity.ts`, `src/garden.ts` and `src/diagnose.ts` connect the observations with houseplant guidance, reference links, likely explanations, actions and a suggested follow-up date. A photo without recognized changes can be saved for comparison.
- `src/store.ts` handles the IndexedDB journal, backup validation, date handling and calendar export. Existing version 1 gardens still work. Session storage preserves an unfinished check in the same tab.

## Install and run

The web build needs WebAssembly SIMD for photo analysis. Use Safari on iOS 16.4 or later. Open once online and let the app cache its interface and the two model resources, about 35 MB combined. The service worker reuses unchanged models after interface updates. For a Home Screen installation, open the app from its icon and load a sample while connected. Use **Settings → Save a backup** to move saved photos and care records between browser profiles, Home Screen installations or the Xcode build.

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

The export checks SHA-256 digests for the upstream graph, label configuration and segmentation head. The patch weights in `scripts/spot-probe.json` are fitted separately. To retrain, run `python3 scripts/train-spots.py .model-cache` after the first export, then repeat the export and the web build. An image-level hash split assigned 472 image and mask pairs to training and 116 to evaluation. The training images are separate from user data.

See [model provenance and modifications](public/licenses/vision.txt) for links to [DINOv2](https://github.com/facebookresearch/dinov2), [Verdant](https://huggingface.co/m3r1al/verdant-plant-model), the [annotated images](https://huggingface.co/datasets/LeafNet75/Leaf-Disease-Segmentation-masks) and [ONNX Runtime](https://github.com/microsoft/onnxruntime). Third-party notices ship in `dist/licenses/`. The interface uses React, Lucide, DM Sans and Fraunces. The botanical artwork and original demo image were created with the built-in image generation tool.
