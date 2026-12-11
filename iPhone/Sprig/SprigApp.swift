import SwiftUI
import UIKit
import UserNotifications
import WebKit

@main
struct SprigApp: App {
    @UIApplicationDelegateAdaptor(SprigDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup {
            GardenView()
                .ignoresSafeArea(.container)
                .preferredColorScheme(.light)
        }
    }
}

final class SprigDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        if let id = response.notification.request.content.userInfo["plant"] as? String {
            DispatchQueue.main.async { PlantRoutes.shared.open(id) }
        }
        completionHandler()
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound])
    }
}

struct GardenView: UIViewRepresentable {
    func makeCoordinator() -> GardenBridge { GardenBridge() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "sprig")
        let browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = context.coordinator
        browser.isOpaque = false
        browser.backgroundColor = UIColor(red: 251/255, green: 250/255, blue: 245/255, alpha: 1)
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.keyboardDismissMode = .interactive
        browser.allowsBackForwardNavigationGestures = false
        PlantRoutes.shared.browser = browser
        context.coordinator.load(browser)
        return browser
    }

    func updateUIView(_ browser: WKWebView, context: Context) {}

    static func dismantleUIView(_ browser: WKWebView, coordinator: GardenBridge) {
        browser.configuration.userContentController.removeScriptMessageHandler(forName: "sprig", contentWorld: .page)
        browser.navigationDelegate = nil
    }
}
