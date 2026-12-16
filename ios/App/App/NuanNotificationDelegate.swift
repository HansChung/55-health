import Capacitor
import Foundation
import UserNotifications
import WebKit

/// 通知的總機：暖暖自己的通知按鈕（報平安、已吃）在這裡處理，其他的照舊交給 Capacitor
/// （PushNotifications 外掛靠 bridge.notificationRouter 把「點了推播」傳給網頁）。
final class NuanNotificationDelegate: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NuanNotificationDelegate()

    private weak var fallback: UNUserNotificationCenterDelegate?
    private weak var webView: WKWebView?
    /// Capacitor 還沒好之前點的通知（冷啟動）：等它好了再交過去，網頁才拿得到要開的網址
    private var waiting: [(UNNotificationResponse, () -> Void)] = []

    /// App 一啟動就要接手（按通知上的按鈕可能只在背景叫醒 App，畫面根本不會載入）
    func installEarly() {
        NuanNotify.registerCategories()
        UNUserNotificationCenter.current().delegate = self
    }

    /// 畫面載入後：Capacitor 的 bridge 會把自己設成 delegate，這裡再接回來，其他通知轉給它
    func install(router: UNUserNotificationCenterDelegate?, webView: WKWebView?) {
        fallback = router
        self.webView = webView
        UNUserNotificationCenter.current().delegate = self
        let queued = waiting
        waiting.removeAll()
        for (response, done) in queued {
            forward(response, done)
        }
    }

    private func forward(_ response: UNNotificationResponse, _ completionHandler: @escaping () -> Void) {
        let center = UNUserNotificationCenter.current()
        if let fallback, fallback.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:didReceive:withCompletionHandler:))) {
            fallback.userNotificationCenter?(center, didReceive: response, withCompletionHandler: completionHandler)
        } else {
            completionHandler()
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // App 開著時，吃藥提醒、按鈕結果也要跳出來
        let id = notification.request.identifier
        if id.hasPrefix(MedicationReminders.idPrefix) || id.hasPrefix(NuanNotify.resultPrefix) {
            completionHandler([.banner, .list, .sound])
            return
        }
        if let fallback, fallback.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:willPresent:withCompletionHandler:))) {
            fallback.userNotificationCenter?(center, willPresent: notification, withCompletionHandler: completionHandler)
        } else {
            completionHandler([])
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        if NuanNotify.isOurAction(response) {
            Task {
                await NuanNotify.handle(response)
                completionHandler()
            }
            return
        }
        // 點了吃藥提醒本身、結果通知：打開首頁（首頁有今天還沒吃的藥）
        let id = response.notification.request.identifier
        if id.hasPrefix(MedicationReminders.idPrefix) || id.hasPrefix(NuanNotify.resultPrefix) {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript("location.pathname === '/' || location.assign('/')", completionHandler: nil)
            }
            completionHandler()
            return
        }
        guard fallback != nil else {
            DispatchQueue.main.async { self.waiting.append((response, completionHandler)) }
            return
        }
        forward(response, completionHandler)
    }
}
