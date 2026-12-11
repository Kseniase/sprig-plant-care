# Sprig for iPhone

The SwiftUI app uses a bundled WKWebView interface and runs the photo model from local files. It adds local notifications and the iOS share sheet. The deployment target is iOS 16.4.

## Prepare the resources

If you downloaded the iPhone source bundle from [Releases](https://github.com/Kseniase/sprig-plant-care/releases/latest), the `Sprig/Garden` folder is already included. Skip to the Xcode steps.

For a Git checkout, run these commands from the repository root with Node.js 22.22 or newer.

```sh
cd app
npm ci
npm run ios
```

The build compiles the web app and runs `iPhone/sync-web.mjs`. This script embeds fonts and packages the model and the WebAssembly runtime so they can load from a file-backed WKWebView. Repeat `npm run ios` after editing the web source.

## Run in Xcode

1. On a Mac with the iOS SDK installed, open **Sprig.xcodeproj** and select the **Sprig** scheme.
2. To try the app in the simulator, choose an iPhone simulator and click **Run**. Use **Try sample** for an immediate photo check.
3. For a real phone, select the Sprig target and open **Signing & Capabilities**. Select your development team and replace the example bundle identifier with one unique to your team. Connect the phone, select it as the destination and click **Run**.
4. To receive alerts, open **Settings** in Sprig and enable **iPhone notifications**. A notification opens the corresponding plant.

## Storage and scheduling

The app saves garden JSON and compressed journal photos in its application support directory. Writes are atomic and check the stored revision. The JSON backup format works in both the browser and the iPhone app. The earliest 60 upcoming check-ins are scheduled locally. Opening the app or updating a plant refreshes the queue.

The source bundle requires local signing to run on a device. Its compiled resources work independently of a web host.
