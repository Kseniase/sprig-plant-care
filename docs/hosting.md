# Hosting the Home Screen app

Sprig is a static site. The browser downloads the model from the same origin as the interface and runs it locally. Use a dedicated HTTPS origin so browser storage and saved plant records belong to your installation.

1. Download the web ZIP from [Releases](https://github.com/Kseniase/sprig-plant-care/releases/latest) and extract it. Alternatively, run `npm ci` followed by `npm run build` inside `app/`.
2. Publish the web build directory with `index.html` at the top level. Include the `assets`, `licenses` and `vision` directories. Keep `sw.js` and `manifest.webmanifest` alongside `index.html`.
3. Configure the host to serve JavaScript as JavaScript, CSS as CSS, `.webmanifest` as `application/manifest+json`, `.wasm` as `application/wasm` and `.onnx` as `application/octet-stream`. The recognition graph is about 24 MB. Set missing assets to return HTTP 404.
4. Allow same-origin scripts, workers, fonts and model requests, WebAssembly compilation, and local blob and data images. For updates, allow the browser to revalidate `sw.js`, the entry page and the unversioned asset URLs.
5. On the iPhone, open the site in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** when available and tap **Add**. [Apple’s installation guide](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios)

## Check the installation

Launch Sprig from its new icon while online. Tap **Try sample**. The example should mark the yellow leaf and suggest Monstera. Select **Wet** and look for a plan that starts with pausing watering. Once the app and model have finished caching, close Sprig, switch to airplane mode and run the sample again.

The browser caches the app shell and about 35 MB of photo tools. A new Home Screen installation can have separate storage from a Safari tab. Export an existing garden with **Settings → Save a backup** and restore it in the installation you want to keep. The app never needs server access to plant records. A backup includes the saved photos and notes.
