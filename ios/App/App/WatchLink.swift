import Foundation
import WatchConnectivity

/// iPhone ↔ Apple Watch（WatchConnectivity）：
/// - 把手錶用的裝置權杖（kind=watch，網頁向伺服器要的）交給手錶；撤銷時叫手錶清掉（手錶收到會自己撤銷）
/// - 手錶按了「已吃」→ 取消 iPhone 上那一則還沒響的提醒
/// - 手錶的權杖失效（401）→ 這邊忘掉，下次打開 App 網頁會再發一把
/// 用 applicationContext（只留最新一份、手錶沒開也會在下次連上時送到），不是即時訊息。
final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()

    private struct Meta: Codable { let tokenId: String; let userId: String }
    private let metaKey = "nuan.watchLink"

    private var session: WCSession? { WCSession.isSupported() ? WCSession.default : nil }

    func activate() {
        guard let session else { return }
        session.delegate = self
        session.activate()
    }

    private var meta: Meta? {
        get {
            guard let data = UserDefaults.standard.data(forKey: metaKey) else { return nil }
            return try? JSONDecoder().decode(Meta.self, from: data)
        }
        set {
            if let newValue, let data = try? JSONEncoder().encode(newValue) {
                UserDefaults.standard.set(data, forKey: metaKey)
            } else {
                UserDefaults.standard.removeObject(forKey: metaKey)
            }
        }
    }

    func status() -> [String: Any] {
        guard let session else { return ["supported": false, "paired": false, "installed": false, "linked": false] }
        let ready = session.activationState == .activated
        var out: [String: Any] = [
            "supported": true,
            "paired": ready && session.isPaired,
            "installed": ready && session.isWatchAppInstalled,
            "linked": meta != nil,
        ]
        if let meta {
            out["tokenId"] = meta.tokenId
            out["userId"] = meta.userId
        }
        return out
    }

    func link(token: String, tokenId: String, userId: String) throws {
        guard let session, session.activationState == .activated else { throw WatchLinkError.notReady }
        try session.updateApplicationContext([
            "link": ["token": token, "tokenId": tokenId, "userId": userId],
            "at": Date().timeIntervalSince1970,
        ])
        meta = Meta(tokenId: tokenId, userId: userId)
    }

    /// 叫手錶清掉；回傳原本那一把的 id（網頁趁還登入著也撤銷一次）
    @discardableResult
    func unlink() -> String? {
        let previous = meta
        meta = nil
        if let session, session.activationState == .activated, session.isWatchAppInstalled {
            try? session.updateApplicationContext(["unlink": previous?.tokenId ?? "", "at": Date().timeIntervalSince1970])
        }
        return previous?.tokenId
    }

    private func handle(_ message: [String: Any]) {
        if let took = message["took"] as? [String: Any], let name = took["name"] as? String, let time = took["time"] as? String {
            let addedAt = (took["added_at"] as? String).flatMap { $0.isEmpty ? nil : $0 }
            MedicationReminders.didTake(name: name, addedAt: addedAt, time: time)
            NuanAPI.reloadWidgets()
        }
        if let gone = message["unlinked"] as? String, meta?.tokenId == gone {
            meta = nil
        }
    }

    // MARK: WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { session.activate() } // 換了一支手錶
    func sessionWatchStateDidChange(_ session: WCSession) {
        // 手錶 App 被刪掉、換了手錶：之前那把交不到了，忘掉（伺服器那邊 90 天沒用會自己失效）
        if !session.isPaired || !session.isWatchAppInstalled { meta = nil }
    }
    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { handle(userInfo) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { handle(message) }
}

enum WatchLinkError: Error { case notReady }
