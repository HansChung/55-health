import UIKit
import Capacitor
import LineSDK

/// iOS 27 起，用 iOS 27 SDK 編的 App 一定要用 Scene 生命週期，否則一打開就被系統關掉。
/// 畫面照樣由 Main.storyboard（CAPBridgeViewController）建立：Info.plist 的 UISceneStoryboardFile = Main。
/// 開網址／Universal Link 改從這裡進來，轉給 Capacitor，跟原本 AppDelegate 做的一樣。
class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard scene is UIWindowScene else { return }
        if let url = connectionOptions.urlContexts.first?.url {
            openURL(url)
        }
        if let activity = connectionOptions.userActivities.first {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        for context in URLContexts {
            openURL(context.url)
        }
    }

    /// LINE App 按完同意會用 line3rdp.<bundle id>:// 叫回暖暖：先交給 LINE SDK，其他網址照舊給 Capacitor
    private func openURL(_ url: URL) {
        if LoginManager.shared.application(UIApplication.shared, open: url) { return }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
    }
}
