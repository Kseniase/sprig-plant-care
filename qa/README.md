# Release checks

The suite uses the included Monstera example, CC0 reference photos and generated solid-color fixtures. It creates temporary browser profiles, starts loopback servers on available ports and closes them after the tests. You do not need a running development server.

From the repository root, with Node.js 22.22 or newer, run the following.

```sh
npm --prefix app ci
npm --prefix app run check
npm --prefix app test
npm --prefix app run build
cd qa
npm ci
npx playwright install chromium webkit
AXE=1 npm test
```

On Linux, use `npx playwright install --with-deps chromium webkit` to install required system libraries. The environment variable `AXE=1` includes automated accessibility checks. Run `npm run screens` in this directory to capture additional viewport sizes.

- `vision-engine.cjs` runs the model in both engines and checks all six outputs.
- `photo-flow.cjs` exercises both file inputs, markers and zoom, name correction, soil changes, retakes, saving and comparisons. It checks that no photo is posted to a server.
- `accuracy.cjs` checks confirmation, focusing and undo, conflicting photos, reference comparisons, changes in soil history, duplicate and damaged files, saved plant corrections, and two-photo journal entries. These fixture photos test the controls and are excluded from the accuracy measurements.
- `flow.cjs` covers manual observations, care plans, the journal, calendar exports and backup restoration. WebKit simulates the Web Share API and checks each shared file. Chromium exercises direct downloads. Set `DOWNLOAD=1` to check downloads in both engines.
- `resume.cjs` reloads a partially completed checkup and verifies scheduling.
- `offline.cjs` shuts down its preview server, processes a photo offline and opens the saved result in a new tab.

Reports and screenshots go to ignored local directories. The optional `npm run links` command checks the botanical and extension references over the network.

To exercise a release upgrade, extract the [2.0 web archive](https://github.com/Kseniase/sprig-plant-care/releases/tag/v2.0.0). From the repository root, run `node qa/upgrade.cjs /path/to/sprig-web`. The test starts with a saved plant and a draft, serves a truncated model, then completes the upgrade and rechecks the photo with the server offline. See the [evaluation guide](../docs/evaluation.md) to reproduce the separate photo measurements.

## Swift and WKWebView

On macOS, run the following from the repository root after installing the web dependencies.

```sh
npm --prefix app run ios
npm --prefix qa run native
```

The first Swift test exercises revision checks, export handling and check-in dates. The second runs the offline bundle in a local macOS WKWebView and checks the photo and journal bridge. The GitHub workflow also compiles the iOS target for the simulator. To test camera hardware, signing and local notifications, follow the [iPhone instructions](../iPhone/README.md).
