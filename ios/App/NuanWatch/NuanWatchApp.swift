import SwiftUI
import UserNotifications
import WatchConnectivity
import WatchKit
import WidgetKit

// Apple Watch 上的暖暖：大字、大按鈕。報平安、今天還沒吃的藥（已吃）、今天／明天回診。
// 權杖是 iPhone 交過來的（PhoneLink），存在手錶自己的 Keychain；跟 iPhone 小工具打同樣的 /api/device/*。
// 不出現升級、付費的字。

@main
struct NuanWatchApp: App {
    @WKApplicationDelegateAdaptor(WatchAppDelegate.self) private var appDelegate
    @StateObject private var model = TodayModel.shared
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            TodayView()
                .environmentObject(model)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await model.refresh() } }
        }
    }
}

final class WatchAppDelegate: NSObject, WKApplicationDelegate, UNUserNotificationCenterDelegate {
    func applicationDidFinishLaunching() {
        PhoneLink.shared.activate()
        NuanNotify.registerCategories()
        UNUserNotificationCenter.current().delegate = self
        NuanAPI.onTook = { name, addedAt, time in PhoneLink.shared.tellPhoneTook(name: name, addedAt: addedAt, time: time) }
        NuanAPI.onUnauthorized = { link in PhoneLink.shared.tellPhoneUnlinked(link.tokenId) }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }

    /// iPhone 鎖著時，吃藥提醒、報平安提醒會出現在手錶上；在手錶按「已吃」「報平安」就在這裡做
    func userNotificationCenter(_ center: UNUserNotificationCenter,
                                didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        guard NuanNotify.isOurAction(response) else {
            completionHandler()
            return
        }
        Task {
            await NuanNotify.handle(response)
            await TodayModel.shared.refresh()
            completionHandler()
        }
    }
}

// MARK: - 跟 iPhone 的連線

final class PhoneLink: NSObject, WCSessionDelegate {
    static let shared = PhoneLink()
    private let appliedKey = "nuan.phoneContextAt"

    func activate() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func tellPhoneTook(name: String, addedAt: String?, time: String) {
        guard WCSession.default.activationState == .activated else { return }
        WCSession.default.transferUserInfo(["took": ["name": name, "added_at": addedAt ?? "", "time": time]])
    }

    func tellPhoneUnlinked(_ tokenId: String) {
        guard WCSession.default.activationState == .activated else { return }
        WCSession.default.transferUserInfo(["unlinked": tokenId])
    }

    /// iPhone 送來的最新狀態：交權杖、或叫我清掉（清掉前先用那把權杖請伺服器撤銷）
    private func apply(_ context: [String: Any]) {
        let at = context["at"] as? Double ?? 0
        let last = UserDefaults.standard.double(forKey: appliedKey)
        guard at > last else { return }
        UserDefaults.standard.set(at, forKey: appliedKey)

        if let link = context["link"] as? [String: Any],
           let token = link["token"] as? String, token.hasPrefix("nd1_"),
           let tokenId = link["tokenId"] as? String, let userId = link["userId"] as? String {
            let old = DeviceLinkStore.load()
            DeviceLinkStore.save(DeviceLink(token: token, tokenId: tokenId, userId: userId))
            Task {
                if let old, old.tokenId != tokenId { await NuanAPI.revoke(old) }
                await TodayModel.shared.refresh()
                NuanAPI.reloadWidgets()
            }
        } else if context["unlink"] != nil {
            let old = DeviceLinkStore.load()
            DeviceLinkStore.clear()
            Task {
                if let old { await NuanAPI.revoke(old) }
                await TodayModel.shared.refresh()
                NuanAPI.reloadWidgets()
            }
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        if activationState == .activated { apply(session.receivedApplicationContext) }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        apply(applicationContext)
    }
}
