import Foundation
#if canImport(WidgetKit)
import WidgetKit
#endif
#if canImport(UserNotifications)
import UserNotifications
#endif

// App 和主畫面小工具（NuanWidget）共用：裝置權杖（Keychain）、今天的摘要（伺服器 /api/device/summary）、
// 報平安、標記吃藥。網頁端：src/lib/device-link.ts；伺服器：src/lib/device-token*.ts。
//
// 為什麼不用網頁的登入：小工具和 Siri 不在網頁裡；Supabase 的 refresh token 每次用都會換新，
// 兩邊一起用會撞「Already Used」把長輩登出。所以另外用一個只能做這三件事的權杖，伺服器只存雜湊。

enum NuanConfig {
    /// App 和小工具共用的 App Group（放快取的摘要，沒有權杖）
    static let appGroup = "group.com.nuannuan.app"
    /// Keychain 共用群組（Info.plist 的 NuanKeychainGroup = $(AppIdentifierPrefix)com.nuannuan.app.shared）
    static var keychainGroup: String? {
        let v = Bundle.main.object(forInfoDictionaryKey: "NuanKeychainGroup") as? String
        return (v?.isEmpty == false) ? v : nil
    }
    /// 伺服器（Info.plist 的 NuanAPIBase，正式是 https://nuan55.com）
    static var apiBase: URL {
        let raw = Bundle.main.object(forInfoDictionaryKey: "NuanAPIBase") as? String ?? ""
        return URL(string: raw.isEmpty ? "https://nuan55.com" : raw)!
    }
    static let widgetKind = "NuanTodayWidget"
}

// MARK: - 裝置權杖（Keychain，App 和小工具共用；第一次解鎖後就讀得到，鎖屏時小工具也能用；不會同步到 iCloud）

struct DeviceLink: Codable, Equatable {
    let token: String
    let tokenId: String
    let userId: String
}

enum DeviceLinkStore {
    private static let service = "com.nuannuan.device-link"
    private static let account = "link"

    private static func baseQuery() -> [String: Any] {
        var q: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        if let group = NuanConfig.keychainGroup { q[kSecAttrAccessGroup as String] = group }
        return q
    }

    static func load() -> DeviceLink? {
        var q = baseQuery()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return try? JSONDecoder().decode(DeviceLink.self, from: data)
    }

    @discardableResult
    static func save(_ link: DeviceLink) -> Bool {
        guard let data = try? JSONEncoder().encode(link) else { return false }
        SecItemDelete(baseQuery() as CFDictionary)
        var q = baseQuery()
        q[kSecValueData as String] = data
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }

    static func clear() {
        SecItemDelete(baseQuery() as CFDictionary)
        SummaryCache.clear()
        TakenLocally.clear()
    }
}

// MARK: - 今天的摘要（跟 src/lib/device-token.ts 的 DeviceSummary 一樣）

struct DeviceSummary: Codable, Equatable {
    struct Checkin: Codable, Equatable { let checkedAt: String? }
    struct Medicine: Codable, Equatable, Hashable {
        let name: String
        let added_at: String?
        let time: String
        let dose: String?
        let due: Bool
    }
    struct Medicines: Codable, Equatable {
        let pending: [Medicine]
        let pendingCount: Int
        let totalToday: Int
    }
    struct Appointment: Codable, Equatable {
        let kind: String
        let date: String
        let day: String
        let time: String?
        let place: String
    }
    let v: Int
    let day: String
    let generatedAt: String
    let checkin: Checkin
    let medicines: Medicines
    let appointment: Appointment?

    var checkedIn: Bool { checkin.checkedAt != nil }

    /// 台北「今天」：快取的摘要是昨天的就不能拿來顯示「報過平安了」
    static func taipeiToday(_ now: Date = Date()) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "Asia/Taipei")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: now)
    }

    var isToday: Bool { day == DeviceSummary.taipeiToday() }
}

/// 08:00 → 早上 8:00（長輩看得懂的說法）
func friendlyTime(_ hhmm: String) -> String {
    let parts = hhmm.split(separator: ":").compactMap { Int($0) }
    guard parts.count == 2 else { return hhmm }
    let (h, m) = (parts[0], parts[1])
    let part = h < 5 ? "半夜" : h < 11 ? "早上" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上"
    let hh = h <= 12 ? h : h - 12
    return "\(part) \(hh):\(String(format: "%02d", m))"
}

enum SummaryCache {
    private static let key = "nuan.summary"
    private static var defaults: UserDefaults? { UserDefaults(suiteName: NuanConfig.appGroup) }

    static func load() -> DeviceSummary? {
        guard let data = defaults?.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(DeviceSummary.self, from: data)
    }

    static func save(_ s: DeviceSummary) {
        if let data = try? JSONEncoder().encode(s) { defaults?.set(data, forKey: key) }
    }

    static func clear() { defaults?.removeObject(forKey: key) }
}

// MARK: - 伺服器

enum NuanAPIError: Error, LocalizedError {
    /// 這支手機還沒連（沒登入過 App、登出了、取消了）
    case notLinked
    /// 權杖被撤銷或 90 天沒用：已經清掉，要打開 App 重新連
    case unauthorized
    case server(String)
    case network

    var errorDescription: String? {
        switch self {
        case .notLinked, .unauthorized: return "請先打開暖暖 App，登入之後就能用了。"
        case .server(let message): return message
        case .network: return "網路好像不通，等一下再試一次。"
        }
    }
}

enum NuanAPI {
    private static func request(_ path: String, method: String = "GET", body: [String: Any]? = nil, link: DeviceLink? = nil) async throws -> Data {
        guard let link = link ?? DeviceLinkStore.load() else { throw NuanAPIError.notLinked }
        var req = URLRequest(url: NuanConfig.apiBase.appendingPathComponent(path))
        req.httpMethod = method
        req.timeoutInterval = 15
        req.cachePolicy = .reloadIgnoringLocalCacheData
        req.setValue("Bearer \(link.token)", forHTTPHeaderField: "Authorization")
        if let body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await URLSession.shared.data(for: req)
        } catch {
            throw NuanAPIError.network
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 401 {
            // 撤銷了、過期了：清掉，小工具改顯示「打開 App」；下次打開 App 網頁會重新連
            if DeviceLinkStore.load() == link {
                DeviceLinkStore.clear()
                onUnauthorized?(link)
            }
            throw NuanAPIError.unauthorized
        }
        guard (200..<300).contains(status) else {
            let message = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
            throw NuanAPIError.server(message ?? "暖暖現在有點忙，等一下再試一次。")
        }
        return data
    }

    /// 讀今天的摘要，順便存進快取（小工具讀不到網路時用）
    @discardableResult
    static func summary() async throws -> DeviceSummary {
        let data = try await request("api/device/summary")
        let s = try JSONDecoder().decode(DeviceSummary.self, from: data)
        SummaryCache.save(s)
        return s
    }

    static func checkin() async throws {
        _ = try await request("api/device/checkin", method: "POST")
        _ = try? await summary()
    }

    /// 權杖失效被清掉了（手錶用：告訴 iPhone 下次打開 App 再發一把）
    static var onUnauthorized: ((DeviceLink) -> Void)?

    /// 手錶按了「已吃」要告訴 iPhone（取消 iPhone 上那一則提醒）：手錶 App 啟動時設定
    static var onTook: ((_ name: String, _ addedAt: String?, _ time: String) -> Void)?

    static func take(name: String, addedAt: String?, time: String) async throws {
        var body: [String: Any] = ["name": name, "time": time]
        if let addedAt, !addedAt.isEmpty { body["added_at"] = addedAt }
        _ = try await request("api/device/medications/take", method: "POST", body: body)
        MedicationReminders.didTake(name: name, addedAt: addedAt, time: time)
        onTook?(name, addedAt, time)
        _ = try? await summary()
    }

    /// 手錶健康事件（跌倒、心跳太快／太慢、心律不規則）：只有 iPhone 送，伺服器存起來、通知長輩同意的家人
    static func healthEvents(_ events: [[String: Any]], link: DeviceLink) async throws {
        _ = try await request("api/device/health-events", method: "POST", body: ["events": events], link: link)
    }

    /// 登出、換人：讓伺服器撤銷這個權杖（網路不通也沒關係，90 天沒用會自己失效）
    static func revoke(_ link: DeviceLink) async {
        _ = try? await request("api/device", method: "DELETE", link: link)
    }

    static func reloadWidgets() {
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        #endif
    }
}

// MARK: - 吃藥提醒（iPhone 自己排的本機通知；排法在網頁 src/lib/medication-reminders.ts）

enum MedicationReminders {
    static let idPrefix = "nuan.med."

    /// 藥名＋加入時間 → 8 位 16 進位（FNV-1a 32 bit，跟 medication-reminders.ts 的 medicineKey 一樣）
    static func key(name: String, addedAt: String?) -> String {
        var h: UInt32 = 0x811c9dc5
        for b in "\(name)|\(addedAt ?? "")".utf8 {
            h ^= UInt32(b)
            h = h &* 0x01000193
        }
        return String(format: "%08x", h)
    }

    static func id(day: String, time: String, name: String, addedAt: String?) -> String {
        "\(idPrefix)\(day).\(time).\(key(name: name, addedAt: addedAt))"
    }

    /// 在小工具、Siri、通知、手錶上按了「已吃」：記下來（重排時跳過），取消今天那一則還沒響的提醒
    static func didTake(name: String, addedAt: String?, time: String) {
        let day = DeviceSummary.taipeiToday()
        TakenLocally.record(day: day, time: time, key: key(name: name, addedAt: addedAt))
        #if canImport(UserNotifications) && os(iOS)
        let id = id(day: day, time: time, name: name, addedAt: addedAt)
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [id])
        center.removeDeliveredNotifications(withIdentifiers: [id])
        #endif
    }
}

/// 今天在原生這邊按過「已吃」的（網頁的藥單可能還是舊的，重排時不能把它排回去）
enum TakenLocally {
    private static let key = "nuan.takenLocal"
    private static var defaults: UserDefaults? { UserDefaults(suiteName: NuanConfig.appGroup) }

    static func record(day: String, time: String, key medKey: String) {
        var keys = (defaults?.dictionary(forKey: key)?["day"] as? String) == day
            ? (defaults?.dictionary(forKey: key)?["keys"] as? [String] ?? []) : []
        let k = "\(time).\(medKey)"
        if !keys.contains(k) { keys.append(k) }
        defaults?.set(["day": day, "keys": keys], forKey: key)
    }

    static func contains(day: String, time: String, key medKey: String) -> Bool {
        guard let d = defaults?.dictionary(forKey: key), (d["day"] as? String) == day else { return false }
        return (d["keys"] as? [String] ?? []).contains("\(time).\(medKey)")
    }

    static func clear() { defaults?.removeObject(forKey: key) }
}
