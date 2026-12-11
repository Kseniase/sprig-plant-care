import Foundation
@preconcurrency import WebKit
#if os(iOS)
import UIKit
#endif

@MainActor
final class PlantRoutes {
    static let shared = PlantRoutes()
    weak var browser: WKWebView?
    var pending: String?

    func open(_ id: String) {
        guard id.count <= 80, id.allSatisfy({ $0.isLetter || $0.isNumber || $0 == "-" }) else { return }
        pending = id
        deliver()
    }

    func deliver() {
        guard let id = pending, let browser = browser, !browser.isLoading else { return }
        pending = nil
        browser.callAsyncJavaScript(
            "if (window.sprigOpenPlant) { window.sprigOpenPlant(plantID) } else { location.hash = 'plant/' + plantID }",
            arguments: ["plantID": id], in: nil, in: .page, completionHandler: nil
        )
    }
}

@MainActor
final class GardenBridge: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    private let index: URL?
    private let store: LocalGarden

    init(index: URL? = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Garden"),
         store: LocalGarden = .shared) {
        self.index = index
        self.store = store
        super.init()
    }

    func load(_ browser: WKWebView) {
        guard let url = index else {
            browser.loadHTMLString("<h1>Sprig</h1><p>Rebuild this app with the bundled Garden folder.</p>", baseURL: nil)
            return
        }
        browser.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        PlantRoutes.shared.deliver()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        load(webView)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if url.isFileURL && url.standardizedFileURL.path == index?.standardizedFileURL.path {
            decisionHandler(.allow)
            return
        }
        if navigationAction.navigationType == .linkActivated, url.scheme == "https",
           let host = url.host, host.hasSuffix(".edu") {
            #if os(iOS)
            UIApplication.shared.open(url)
            #endif
        }
        decisionHandler(.cancel)
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url, url.isFileURL,
              url.standardizedFileURL.path == index?.standardizedFileURL.path,
              let payload = message.body as? [String: Any], let type = payload["type"] as? String
        else { replyHandler(nil, "Unknown source."); return }

        Task { @MainActor in
            do {
                switch type {
                case "load":
                    replyHandler(try await store.read(), nil)
                case "store":
                    guard let json = payload["content"] as? String, let expected = payload["expected"] as? Int
                    else { throw GardenError.invalidDocument }
                    try await store.write(json, replacing: expected)
                    replyHandler(true, nil)
                #if os(iOS)
                case "reminders":
                    let allowed = try await CheckIns.shared.replace(
                        enabled: payload["enabled"] as? Bool ?? false,
                        ask: payload["request"] as? Bool ?? false,
                        hour: payload["hour"] as? Int ?? 10,
                        items: payload["items"] as? [[String: String]] ?? []
                    )
                    replyHandler(allowed, nil)
                case "save":
                    guard let name = payload["name"] as? String, let text = payload["content"] as? String,
                          let browser = message.webView, var presenter = browser.window?.rootViewController
                    else { throw GardenError.invalidExport }
                    while let visible = presenter.presentedViewController { presenter = visible }
                    let file = try LocalGarden.export(text, named: name)
                    let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                    sheet.popoverPresentationController?.sourceView = browser
                    sheet.popoverPresentationController?.sourceRect = CGRect(x: browser.bounds.midX, y: browser.bounds.midY, width: 1, height: 1)
                    sheet.completionWithItemsHandler = { _, _, _, error in
                        try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
                        replyHandler(error == nil, error?.localizedDescription)
                    }
                    presenter.present(sheet, animated: true)
                #else
                case "reminders":
                    replyHandler(false, nil)
                #endif
                default:
                    replyHandler(nil, "Unknown request.")
                }
            } catch {
                replyHandler(nil, error.localizedDescription)
            }
        }
    }
}
