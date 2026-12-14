import Foundation
import WebKit
import AppKit

enum BrowserFailure: Error {
    case failed(String)
}

@main
struct BrowserTests {
    @MainActor static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        Task { @MainActor in
            do {
                try await run()
                print("PASS Apple WKWebView opened bundled files, ran local photo recognition, verified the marker and soil response, saved photo and manual checkups through the Swift bridge, and reloaded it.")
                exit(0)
            } catch {
                print("FAIL",error)
                exit(1)
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now()+50) { print("WebKit watchdog timeout"); exit(1) }
        app.run()
    }

    @MainActor static func run() async throws {
        let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath, isDirectory: true)
        let file = root.appendingPathComponent("../iPhone/Sprig/Garden/index.html").standardizedFileURL
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = LocalGarden(directory: dir)
        let bridge = GardenBridge(index: file, store: store)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "sprig")
        let view = WKWebView(frame: NSRect(x:0,y:0,width:390,height:844), configuration: config)
        view.navigationDelegate = bridge
        PlantRoutes.shared.browser = view
        bridge.load(view)
        @MainActor func waitFor(_ expression:String) async throws {
            for _ in 0..<240 {
                if let ok = try? await view.evaluateJavaScript("!!("+expression+")") as? Bool, ok { return }
                try await Task.sleep(nanoseconds:100_000_000)
            }
            let text = try? await view.evaluateJavaScript("document.body.innerText.slice(0,400)")
            throw BrowserFailure.failed("Missing "+expression+" | "+String(describing:text))
        }
        @MainActor func click(_ selector:String) async throws {
            let js = "document.querySelector('"+selector+"')"
            try await waitFor(js)
            _ = try await view.evaluateJavaScript(js+".click(); true")
        }
        try await waitFor("document.querySelector('.capture-actions .capture')")
        try await waitFor("document.querySelector('.hero-foliage').naturalWidth > 0")
        try await waitFor("document.fonts.check('500 25px Fraunces') && document.fonts.check('16px DM')")
        try await click(".sample-link")
        try await waitFor("document.querySelector('.photo-summary') && document.body.innerText.includes('Monstera') && document.body.innerText.includes('Yellow areas')")
        try await click(".identified")
        try await waitFor("document.querySelector('.match-row img')?.naturalWidth > 0")
        try await click(".compare-title button")
        try await waitFor("document.querySelector('.compare-photos figure:nth-child(2) img')?.naturalWidth > 0")
        try await click(".match-compare .btn")
        try await click(".check-marks .responses button:nth-child(2)")
        try await waitFor("document.body.innerText.includes('Yellowing leaves')")
        try await click(".photo-pin")
        try await waitFor("document.querySelector('dialog .mark-notes')")
        try await click(".dialog-head .round")
        try await click(".water-choice button:nth-child(3)")
        try await waitFor("document.body.innerText.includes('Roots may be staying too wet')")
        try await click(".soil-details .responses button:first-child")
        try await waitFor("document.body.innerText.includes('Check how the pot drains')")
        try await click(".soil-details .responses button:nth-child(2)")
        try await waitFor("document.body.innerText.includes('Roots may be staying too wet')")
        try await click(".photo-save .btn")
        try await click("dialog .btn.full")
        try await waitFor("document.querySelector('.saved-map') && document.querySelector('.plant-summary')")
        let photoBackup = try await store.read()
        guard photoBackup.contains("monstera"), photoBackup.contains("yellow"), photoBackup.contains("base64"), photoBackup.contains("report") else { throw BrowserFailure.failed("Incomplete photo check") }
        bridge.load(view)
        try await waitFor("document.querySelector('.capture-actions') && document.body.innerText.includes('Monstera')")
        try await click(".tint-2")
        try await click(".sticky-next button")
        try await click(".options .option")
        try await click(".segments button")
        try await click(".sticky-next button")
        try await waitFor("document.querySelector('.clues')")
        try await click(".sticky-next button")
        try await waitFor("document.body.innerText.includes('Likely water stress')")
        try await click(".sticky-next button")
        try await waitFor("document.querySelector('dialog input[placeholder]')")
        _ = try await view.evaluateJavaScript("""
            const input=document.querySelector('dialog input[placeholder]')
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Test fern')
            input.dispatchEvent(new Event('input',{bubbles:true}))
            true
            """)
        try await click("dialog .btn.full")
        try await waitFor("document.querySelector('.plant-summary') && document.body.innerText.includes('Test fern')")
        let backup = try await store.read()
        guard backup.contains("Test fern"), backup.contains("droop") else { throw BrowserFailure.failed("Stored record incomplete") }
        bridge.load(view)
        try await waitFor("document.querySelector('.capture-actions .capture')")
        try await waitFor("document.body.innerText.includes('Test fern')")
        let obj = try JSONSerialization.jsonObject(with: Data(backup.utf8)) as! [String:Any]
        let id = (obj["plants"] as! [[String:Any]])[0]["id"] as! String
        PlantRoutes.shared.open(id)
        try await waitFor("document.querySelector('.plant-summary') && document.body.innerText.includes('Likely water stress')")
        view.configuration.userContentController.removeScriptMessageHandler(forName:"sprig",contentWorld:.page)
    }
}
