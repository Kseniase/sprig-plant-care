# What improved in Sprig 2.1

A photo check makes three decisions. It can suggest a name, put a pin on a changed part of a leaf and use observations to recommend care. Each needs a different test.

## Plant names

Both versions processed the same Wikimedia Commons photos in WebKit at 390 × 844 through the photo library input. We used the model’s first-pass results before any manual selections or second photo. A single suggestion is the model’s proposed name. A comparison list can have up to three candidates even if the model offers no single name.

| Plants in the updated catalog | 2.0 | 2.1 |
| --- | ---: | ---: |
| Photos scored | 41 | 41 |
| Correct single suggestion | 17 | 27 |
| Wrong single suggestion | 1 | 1 |
| No single suggestion | 23 | 13 |
| Expected label first in the list | 25 | 33 |
| Expected label anywhere in the list | 26 | 38 |

The set includes 27 photos with labels available in both versions and 14 with labels added to the guide in 2.1. On the shared labels, correct single suggestions went from 17 to 20. Both versions had the right label in the list on 26 of 27 photos. The new labels contributed seven more correct single suggestions and 12 more correct comparison lists. For the single error in 2.1, the model suggested weeping fig for a wax plant (*Hoya carnosa*).

On 42 photos outside the catalog, 2.0 offered a single name on seven and 2.1 on six. Both requested another photo on three. Similar-looking plants outside the catalog can still get a name. An unconfirmed suggestion leaves the care plan on general guidance or the plant’s saved type.

The [manifest](../qa/evaluation/commons.json) was assembled without using the predictions. It includes potted and outdoor plants, both full plants and close-ups. One photo of *Goeppertia makoyana* also appeared in the iNaturalist fitting set at another resolution. A visual check of the closest feature matches caught it. Its two results remain in the [prediction file](../qa/evaluation/predictions.json) for inspection and the scoring code excludes it from both versions. Expected labels follow the catalog, which includes species and broader groups. The source model’s original training collection was unavailable for a duplicate check.

## Leaf markers

The [LeafNet75 masks](https://huggingface.co/datasets/LeafNet75/Leaf-Disease-Segmentation-masks) outline affected tissue. We took the 116 images held out from fitting the patch classifier and used them to develop the marker placement rules. The table measures location on this development set. It does not measure disease diagnosis.

| Marker check | 2.0 | 2.1 |
| --- | ---: | ---: |
| Photos scored | 116 | 116 |
| Photos with a pin | 80 | 95 |
| Photos with at least one pin on the annotated area | 79 | 93 |
| Individual pins on an annotated area | 120 of 125 | 119 of 125 |
| Photos that prompted a retake | 2 | 2 |

The app covered more affected leaves with the same number of pins. One fewer individual pin hit an annotated area. Each mask is thresholded, resampled to 128 × 128 by area and thresholded at 128. A hit requires an affected pixel within two pixels of the pin along each axis. All 116 images count, including pictures with no pins.

## Care guidance

[Rule tests](../app/tests/accuracy.test.mjs) distinguish an aging leaf, a familiar pattern, several changing leaves, new interveinal yellowing, spreading or stable patches, pest signs and moisture history. They cover six symptom scenarios and four moisture states across all 169 guide entries. [Browser tests](../qa/accuracy.cjs) check that corrections, photos and observations reach the saved plan. These are consistency checks. The photo sets have no verified root, pest or watering diagnoses.

## Reproduce the comparisons

From the repository root, run the [browser test setup](../qa/README.md) to build the app and install Playwright. The first command below summarizes the published predictions without fetching images. The second downloads the public thumbnails on the first run, verifies their SHA-256 digests and runs the current app. The optional download stops if any thumbnail has changed. On subsequent runs omit `--download`.

```sh
node qa/evaluation/run.cjs summary
node qa/evaluation/run.cjs names --download
```

For marker placement, follow the [damage classifier instructions](model.md) to obtain the pinned dataset. With the model environment active, run the following from the repository root.

```sh
python qa/evaluation/masks.py app/.model-cache/masks.parquet
node qa/evaluation/run.cjs marks
```

The harness reads the static build in `app/dist/` and writes results to `qa/reports/`. To score 2.0, point the same harness at a copy of the [2.0 web build](https://github.com/Kseniase/sprig-plant-care/releases/tag/v2.0.0) by putting its extracted contents in `app/dist/`, then rebuild to return to 2.1. Browser image resampling and runtime versions can affect individual results.
