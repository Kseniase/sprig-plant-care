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
