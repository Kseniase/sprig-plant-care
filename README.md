# Sprig

**Take a photo of a struggling houseplant and get a care plan.** Sprig works in a browser and as an iPhone app. Photo analysis runs on the device. No account, API key or inference server is required.

<p align="center">
  <img src="docs/images/home.png" width="23%" alt="Take a photo or choose an existing one">
  <img src="docs/images/photo-check.png" width="23%" alt="Sprig marks a yellow leaf and asks which leaves changed">
  <img src="docs/images/matches.png" width="23%" alt="Compare the Monstera photo with a reference and check the leaf shape">
  <img src="docs/images/care-plan.png" width="23%" alt="A care plan for wet soil recommends pausing watering and emptying the saucer">
</p>

Tap **Try sample**, compare the matches and choose **Monstera**. Choose **One older leaf**, then change that answer to **Several leaves**. Try **Wet** and switch between **Just watered, then drained** and **Mix stays wet for days**. The same yellow leaf can call for different next steps.

- Start with the whole plant. Use **Focus** to frame one plant, or **Add second photo** to check a leaf up close.
- Compare up to three suggestions side by side with your photo. Check leaf shapes and stems, search by common or scientific name, or keep general care. A guess only changes care when you accept it.
- Tap a marker to inspect the area. Confirm a change, ignore a familiar pattern or add a symptom you noticed in person. Check moisture, light, drainage and pests.
- Save both views, record care, compare photos over time and schedule a check-in. Correcting a plant’s type keeps its nickname and earlier entries.

The guide includes 168 plant labels and a general cactus profile. The matcher combines a 110-label classifier with a library fitted on 4,943 public photos. On 41 evaluation photos of plants in the updated catalog, the correct name appeared in up to three suggestions for 38 photos, compared with 26 before. See the [evaluation](docs/evaluation.md) for single suggestions, missed cases and plants outside the catalog.

## Run it locally

Use Node.js 22.22 or later and npm. The repository includes the photo model.

```sh
git clone https://github.com/Kseniase/sprig-plant-care.git
cd sprig-plant-care/app
npm ci
npm start
```

Open [Sprig on your computer](http://127.0.0.1:4397/). The preview listens only on this computer. Re-run `npm start` after changing the source.

## Use it on an iPhone

**Home Screen app.** Download the [web build](https://github.com/Kseniase/sprig-plant-care/releases/latest) or run `npm run build` in `app/`. Publish the contents of `app/dist/` on a static HTTPS host. Open the URL in Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**. Open the icon while connected and run the sample once to cache the photo tools. [Hosting instructions](docs/hosting.md)

**Xcode app.** The [iPhone source bundle](https://github.com/Kseniase/sprig-plant-care/releases/latest) includes the offline resources. For a source checkout, run `npm ci` and `npm run ios` in `app/`, then open [Sprig.xcodeproj](iPhone/Sprig.xcodeproj). The Swift app adds local check-in notifications, file storage and sharing. [Build and sign for your iPhone](iPhone/README.md)

## What happens to a photo?

Sprig downsizes the photo and runs an ONNX model locally. It looks for foliage, estimates a plant name and finds areas that may have changed. The app combines those results with nearby colors and shapes to place the markers. A separate set of [care rules](app/src/diagnose.ts) uses your observations to suggest what to check next. The [plant guide](app/src/botany.ts) links to botanical profiles. Each plan links to relevant [care resources](app/src/garden.ts).

Photo markers are observations. Sprig cannot measure moisture, see hidden roots or confirm a specific infection from a leaf photo. If the image is too dark, blurry or distant, the app asks for another one. You can also start with symptoms alone.

Your collection stays in the current browser or app installation. **Settings → Save a backup** exports a JSON file containing notes and photos. Use **Restore from backup** to move a garden between installations.

## Explore the source

| Directory | What you’ll find |
| --- | --- |
| [app](app/README.md) | TypeScript, React, the photo worker, the offline service worker and care rules |
| [iPhone](iPhone/README.md) | SwiftUI, WKWebView, local reminders, storage and the Xcode project |
| [qa](qa/README.md) | Camera and photo library tests, accessibility checks, offline checks and Swift tests |
| [Photo model](docs/model.md) | Inputs, visible signs, training data, upstream licenses and reproducible export |

Run the fast checks from the repository root after `npm ci` in `app/`.

```sh
npm --prefix app run check
npm --prefix app test
npm --prefix app run build
```

[Contributions](CONTRIBUTING.md) are welcome, especially reproducible corrections to care advice and improvements to photo checks. For a security issue, see [SECURITY.md](SECURITY.md).

## License

Sprig’s code and original artwork are available under the [Apache License 2.0](LICENSE). The guide includes 153 CC0 photos. The model, reference data, fonts, icons and runtime retain their respective licenses. See [NOTICE](NOTICE) and [third-party credits](docs/credits.md).
