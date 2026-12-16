import Foundation
import UserNotifications

// 通知上的按鈕（iPhone App 和手錶 App 都登記同樣的類別；iPhone 鎖著時通知會出現在手錶上，
// 按鈕在哪一邊按，就由那一邊打伺服器）。
// - NUAN_CHECKIN：每日平安打卡的提醒推播（伺服器 src/lib/daily-checkin.ts CHECKIN_PUSH_CATEGORY）→「👋 報平安」
// - NUAN_MED：iPhone 自己排的吃藥提醒（NuanRemindersPlugin）→「✅ 已吃」
// 按了以後再跳一則小通知說成功了沒有（背景按的，長輩看不到 App 的畫面）。

enum NuanNotify {
    static let checkinCategory = "NUAN_CHECKIN"
    static let medCategory = "NUAN_MED"
    static let checkinAction = "NUAN_CHECKIN_DO"
    static let takeAction = "NUAN_MED_TAKE"
    static let resultPrefix = "nuan.result."

    static var ourCategories: Set<String> { [checkinCategory, medCategory] }

    static func registerCategories() {
        let checkin = UNNotificationCategory(
            identifier: checkinCategory,
            actions: [UNNotificationAction(identifier: checkinAction, title: "👋 報平安", options: [])],
            intentIdentifiers: [],
            options: []
        )
        let med = UNNotificationCategory(
            identifier: medCategory,
            actions: [UNNotificationAction(identifier: takeAction, title: "✅ 已吃", options: [])],
            intentIdentifiers: [],
            options: []
        )
        let center = UNUserNotificationCenter.current()
        center.getNotificationCategories { existing in
            let others = existing.filter { !ourCategories.contains($0.identifier) }
            center.setNotificationCategories(others.union([checkin, med]))
        }
    }

    static func isOurs(_ notification: UNNotification) -> Bool {
        ourCategories.contains(notification.request.content.categoryIdentifier)
            || notification.request.identifier.hasPrefix(resultPrefix)
            || notification.request.identifier.hasPrefix(MedicationReminders.idPrefix)
    }

    static func isOurAction(_ response: UNNotificationResponse) -> Bool {
        response.actionIdentifier == checkinAction || response.actionIdentifier == takeAction
    }

    /// 按了通知上的按鈕：做完才回來（系統會等 completionHandler）
    static func handle(_ response: UNNotificationResponse) async {
        let info = response.notification.request.content.userInfo
        switch response.actionIdentifier {
        case checkinAction:
            do {
                try await NuanAPI.checkin()
                await tell("✅ 報平安了", "家人會知道你今天很好。")
            } catch {
                await tell("還沒報到平安", (error as? LocalizedError)?.errorDescription ?? "請打開暖暖再按一次。")
            }
            NuanAPI.reloadWidgets()
        case takeAction:
            guard let name = info["name"] as? String, let time = info["time"] as? String else { return }
            let addedAt = (info["added_at"] as? String).flatMap { $0.isEmpty ? nil : $0 }
            // 過了午夜才按昨天的提醒：伺服器只記「今天」，不能記到今天那一次
            if let day = info["day"] as? String, day != DeviceSummary.taipeiToday() {
                await tell("這是之前的提醒", "沒有幫你記。請打開暖暖看看今天的藥。")
                return
            }
            // 提醒是排給誰的：跟現在連著的人不一樣就不記（共用手機換過人）
            if let who = info["userId"] as? String, let link = DeviceLinkStore.load(), link.userId != who {
                await tell("沒有幫你記", "請打開暖暖，在首頁按「已吃」。")
                return
            }
            do {
                try await NuanAPI.take(name: name, addedAt: addedAt, time: time)
                await tell("✅ 記下來了", "\(friendlyTime(time)) 的\(name)")
            } catch {
                await tell("還沒記到", (error as? LocalizedError)?.errorDescription ?? "請打開暖暖，在首頁按「已吃」。")
            }
            NuanAPI.reloadWidgets()
        default:
            break
        }
    }

    /// 跳一則結果通知（不再帶按鈕）
    static func tell(_ title: String, _ body: String) async {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = nil
        let request = UNNotificationRequest(identifier: resultPrefix + UUID().uuidString, content: content, trigger: nil)
        try? await UNUserNotificationCenter.current().add(request)
    }
}
