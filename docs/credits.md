# Credits and licenses

Sprig’s application code, written guidance and original visual assets are distributed under [Apache 2.0](../LICENSE). The botanical illustrations and demo Monstera image were created with an image generation tool for this project. The screenshots show the demo and CC0 guide photos.

## Photo analysis

- The [DINOv2](https://github.com/facebookresearch/dinov2) backbone and ADE20K segmentation head are from Meta Platforms, Inc. and affiliates, under Apache 2.0.
- The quantized [Verdant plant model](https://huggingface.co/m3r1al/verdant-plant-model) by m3r1al supplies the species classifier under Apache 2.0.
- The additional patch classifier was fitted with [LeafNet75 image and mask pairs](https://huggingface.co/datasets/LeafNet75/Leaf-Disease-Segmentation-masks), labeled Apache 2.0 by the dataset publisher. The source photographs are separate from this repository.
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) is distributed under the [MIT license](../app/public/licenses/onnxruntime.txt) with [third-party notices](../app/public/licenses/onnxruntime-notices.txt). The build bundles the WebAssembly loader into the worker and removes the unused Node.js thread bootstrap.

The [model notice](../app/public/licenses/vision.txt) identifies modifications, revisions and the upstream weight files. The [model guide](model.md) explains how to rebuild the graph.

## Reference photos

The reference matcher was fitted from 4,943 [iNaturalist Licensed Observation Images](https://registry.opendata.aws/inaturalist-open-data/) accessed on December 14, 2026. The [photo manifest](../app/public/licenses/references.csv) credits each source and records the plant label, observation and photo IDs, license, link, file extension, cultivated flag and SHA-256 digest. The set contains 4,095 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) and 848 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) photos. The training script resizes each image, computes two views and fits numeric features and weights. The source and app include only the 153 unmodified CC0 JPEGs listed in the [photo index](../app/specimens/index.json).

The [evaluation manifest](../qa/evaluation/commons.json) lists separate Wikimedia Commons images, their authors, source pages and individual licenses. The repository contains links and results. The optional evaluation downloads thumbnails to a local cache.

## Interface

The production build copies the license files for [React, React DOM and Scheduler](https://github.com/facebook/react) (MIT), [Lucide](https://github.com/lucide-icons/lucide) (ISC and MIT) and [DM Sans](https://fontsource.org/fonts/dm-sans) and [Fraunces](https://fontsource.org/fonts/fraunces) (SIL Open Font License) from the locked packages into `licenses/`. The iPhone bundle includes that same directory.

## Care guidance

The [source registry](../app/src/garden.ts) names the university extension resources used for care profiles and recommendations. The [botanical directory](../app/src/botany.ts) also links to plant profiles from horticultural institutions, including NC State Extension and the Royal Horticultural Society. The app links to them from the relevant plans and guides.
