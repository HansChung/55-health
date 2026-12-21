import Capacitor
import Foundation
import UserNotifications

/// 吃藥提醒：網頁（src/lib/native-reminders.ts）算好接下來 7 天要響的時間，這裡把舊的整張換掉。
/// 每則通知有「✅ 已吃」（NuanNotify），iPhone 鎖著時也會出現在手錶上。伺服器不發吃藥推播。
/// 通知權限沒開就不排（權限是在「提醒通知」打開推播時問的）。
@objc(NuanRemindersPlugin)
public class NuanRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NuanRemindersPlugin"
    public let jsName = "NuanReminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
    ]

    /// iOS 一個 App 最多 64 個待發通知；留幾個給別的
    static let maxPending = 60

    @objc func schedule(_ call: CAPPluginCall) {
        guard let userId = call.getString("userId"), !userId.isEmpty else {
            call.reject("缺少 userId", "INVALID")
            return
        }
        let items = call.getArray("reminders", JSObject.self) ?? []
        Task {
            let center = UNUserNotificationCenter.current()
            await Self.removeOurs(center, delivered: false)
            let settings = await center.notificationSettings()
            let allowed: Bool
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral: allowed = true
            default: allowed = false
            }
            guard allowed else {
                call.resolve(["scheduled": 0, "authorized": false])
                return
            }
            let today = DeviceSummary.taipeiToday()
            let iso = ISO8601DateFormatter()
            iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            var count = 0
            for item in items {
                guard count < Self.maxPending,
                      let id = item["id"] as? String, id.hasPrefix(MedicationReminders.idPrefix),
                      let day = item["day"] as? String,
                      let time = item["time"] as? String,
                      let name = item["name"] as? String,
                      let fireRaw = item["fireAt"] as? String,
                      let fireAt = iso.date(from: fireRaw) ?? ISO8601DateFormatter().date(from: fireRaw)
                else { continue }
                let addedAt = item["added_at"] as? String
                let seconds = fireAt.timeIntervalSinceNow
                if seconds < 1 { continue }
                // 剛在小工具／手錶／通知上按過「已吃」，網頁的藥單還沒更新
                if day == today, TakenLocally.contains(day: day, time: time, key: MedicationReminders.key(name: name, addedAt: addedAt)) { continue }

                let content = UNMutableNotificationContent()
                content.title = "💊 該吃藥了"
                let dose = (item["dose"] as? String).flatMap { $0.isEmpty ? nil : $0 }
                content.body = "\(friendlyTime(time))　\(name)" + (dose.map { "（\($0)）" } ?? "")
                content.sound = .default
                content.categoryIdentifier = NuanNotify.medCategory
                content.threadIdentifier = "nuan-med-\(day)-\(time)"
                var info: [String: Any] = ["name": name, "time": time, "day": day, "userId": userId, "url": "/"]
                if let addedAt { info["added_at"] = addedAt }
                content.userInfo = info
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
                do {
                    try await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
                    count += 1
                } catch {
                    continue
                }
            }
            call.resolve(["scheduled": count, "authorized": true])
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        Task {
            await Self.removeOurs(UNUserNotificationCenter.current(), delivered: true)
            TakenLocally.clear()
            call.resolve()
        }
    }

    /// 測試、除錯用：現在排了哪些
    @objc func pending(_ call: CAPPluginCall) {
        Task {
            let reqs = await UNUserNotificationCenter.current().pendingNotificationRequests()
            let ours = reqs.filter { $0.identifier.hasPrefix(MedicationReminders.idPrefix) }.map { $0.identifier }.sorted()
            call.resolve(["ids": ours])
        }
    }

    static func removeOurs(_ center: UNUserNotificationCenter, delivered: Bool) async {
        let pending = await center.pendingNotificationRequests()
        center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix(MedicationReminders.idPrefix) })
        if delivered {
            let shown = await center.deliveredNotifications()
            center.removeDeliveredNotifications(withIdentifiers: shown.map(\.request.identifier).filter { $0.hasPrefix(MedicationReminders.idPrefix) })
        }
    }
}
