# Contributing to Sprig

For a bug report, include the steps, what you expected, what happened and the browser or iOS version. The built-in **Try sample** photo makes a good reproduction case. If an issue needs another image, use one you can share publicly. Garden backups contain personal notes and photos.

## Making a change

1. Fork the project and create a branch for the change.
2. Follow the [local setup](README.md#run-it-locally). Edit source files in `app/src/` or the Swift files in `iPhone/Sprig/`.
3. Add a regression test for the behavior you changed. Run the [checks](qa/README.md) that cover it. Keep generated web builds, personal photos, signing credentials and device-specific Xcode files out of commits.
4. Open a pull request with a short explanation and the checks you ran. Include a screenshot for a visible change.

For a care recommendation, link a university extension or equivalent horticultural reference and cover the relevant growing conditions in a test. For example, test how a drooping plant is handled in wet and dry soil.

For a model change, describe the data source, license, evaluation split and changed outputs. Update the export script, model documentation, notices and regression cases together. The [model guide](docs/model.md) explains the pipeline.

Contributions are submitted under the project's [Apache 2.0 license](LICENSE).

## Rebuild the release downloads

From a Git checkout, run `python3 scripts/package-release.py` with Python 3.10 or newer, Node.js and npm. It builds the current commit in a temporary directory, checks the code and model bytes, and writes the web ZIP, Xcode source ZIP and SHA-256 checksums to `releases/`. Local changes are excluded. On macOS or Linux you can check downloaded archives with `shasum -a 256 -c SHA256SUMS.txt` in the download directory.
