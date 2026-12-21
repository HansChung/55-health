import Foundation
import HealthKit

/// 手錶健康事件通知家人（iPhone 讀，手錶不讀）：Apple Watch 寫進「健康」的跌倒、心跳太快／太慢、心律不規則。
///
/// 長輩在暖暖裡同意通知家人後（網頁 src/lib/watch-events-client.ts 叫 enable），這裡：
/// 1. 跟「健康」要這四種資料的讀取權限（第一次會跳授權畫面）；
/// 2. 每種掛一個 HKObserverQuery，並打開背景傳送（App 沒開也會被叫醒）；
/// 3. 被叫醒時用 HKAnchoredObjectQuery 只拿上次之後新的，用這支 iPhone 的裝置權杖送到 POST /api/device/health-events。
///    伺服器收好了才存新的 anchor（失敗下次重讀；伺服器用 HealthKit UUID 去重，不會重複通知）。
///
/// iPhone 鎖著時「健康」的資料是加密的、讀不到：會等解鎖後才送，所以可能晚幾十分鐘。這不是緊急求救。
/// 設定存在 App 自己的 UserDefaults（小工具不需要）。換人登入、登出、家人全部關掉 → disable。
final class HealthEvents: @unchecked Sendable {
    static let shared = HealthEvents()

    private let store = HKHealthStore()
    private let defaults = UserDefaults.standard
    private let enabledKey = "nuan.healthEvents.enabled"
    private let userKey = "nuan.healthEvents.userId"
    private let askedKey = "nuan.healthEvents.asked"
    private let anchorPrefix = "nuan.healthEvents.anchor."
    private let lastSentKey = "nuan.healthEvents.lastSentAt"

    /// 第一次（沒有 anchor）往回讀幾天：伺服器只會通知 24 小時內的，舊的只記錄
    private let firstDays: Double = 7
    private let maxDays: Double = 30
    private let batchLimit = 100

    private var observers: [HKObserverQuery] = []
    private let queue = DispatchQueue(label: "nuan.healthEvents")
    private var running = false
    private var rerun = false
    private var waiting: [() -> Void] = []

    enum Kind: String {
        case fall, high_heart_rate, low_heart_rate, irregular_rhythm
    }

    private var types: [(Kind, HKSampleType)] {
        var out: [(Kind, HKSampleType)] = []
        if let t = HKQuantityType.quantityType(forIdentifier: .numberOfTimesFallen) { out.append((.fall, t)) }
        if let t = HKCategoryType.categoryType(forIdentifier: .highHeartRateEvent) { out.append((.high_heart_rate, t)) }
        if let t = HKCategoryType.categoryType(forIdentifier: .lowHeartRateEvent) { out.append((.low_heart_rate, t)) }
        if let t = HKCategoryType.categoryType(forIdentifier: .irregularHeartRhythmEvent) { out.append((.irregular_rhythm, t)) }
        return out
    }

    var isEnabled: Bool { defaults.bool(forKey: enabledKey) }
    var userId: String? { defaults.string(forKey: userKey) }
    var asked: Bool { defaults.bool(forKey: askedKey) }
    var lastSentAt: Date? { defaults.object(forKey: lastSentKey) as? Date }

    /// App 一啟動就叫（可能是被背景傳送叫醒的）：有打開才掛 observer
    func startIfEnabled() {
        guard isEnabled, HKHealthStore.isHealthDataAvailable() else { return }
        startObservers()
    }

    /// 長輩同意通知家人：要權限（第一次跳授權畫面）、掛 observer、打開背景傳送、馬上讀一次
    func enable(userId: String, completion: @escaping (Result<Void, Error>) -> Void) {
        guard HKHealthStore.isHealthDataAvailable() else {
            completion(.failure(NSError(domain: "HealthEvents", code: 1, userInfo: [NSLocalizedDescriptionKey: "這台裝置沒有「健康」"])))
            return
        }
        let read = Set(types.map { $0.1 as HKObjectType })
        store.requestAuthorization(toShare: nil, read: read) { [weak self] _, error in
            guard let self else { return }
            if let error {
                completion(.failure(error))
                return
            }
            self.queue.async {
                self.defaults.set(true, forKey: self.askedKey)
                // 換人：上一個人的進度不能用（會把新的人的事件當成已經送過）
                if self.userId != userId { self.clearAnchors() }
                self.defaults.set(userId, forKey: self.userKey)
                self.defaults.set(true, forKey: self.enabledKey)
                DispatchQueue.main.async {
                    self.startObservers()
                    self.collect { completion(.success(())) }
                }
            }
        }
    }

    /// 家人全部關掉、登出、取消連接 Apple 健康：停掉背景傳送、清掉進度
    func disable(completion: (() -> Void)? = nil) {
        DispatchQueue.main.async {
            self.observers.forEach { self.store.stop($0) }
            self.observers.removeAll()
            self.store.disableAllBackgroundDelivery { _, _ in }
            self.queue.async {
                self.defaults.removeObject(forKey: self.enabledKey)
                self.defaults.removeObject(forKey: self.userKey)
                self.defaults.removeObject(forKey: self.lastSentKey)
                self.clearAnchors()
                DispatchQueue.main.async { completion?() }
            }
        }
    }

    private func clearAnchors() {
        for (kind, _) in types { defaults.removeObject(forKey: anchorPrefix + kind.rawValue) }
    }

    private func startObservers() {
        guard observers.isEmpty else { return }
        for (kind, type) in types {
            let q = HKObserverQuery(sampleType: type, predicate: nil) { [weak self] _, done, error in
                if let error {
                    NSLog("[health-events] observer \(kind.rawValue): \(error.localizedDescription)")
                    done()
                    return
                }
                guard let self else { done(); return }
                self.collect { done() }
            }
            store.execute(q)
            observers.append(q)
            store.enableBackgroundDelivery(for: type, frequency: .immediate) { ok, error in
                if !ok { NSLog("[health-events] background delivery \(kind.rawValue): \(error?.localizedDescription ?? "?")") }
            }
        }
    }

    /// 讀新的事件送給伺服器。同時被叫好幾次（四種 observer 一起醒）→ 只跑一次，跑完再補跑一次
    func collect(_ done: @escaping () -> Void) {
        queue.async {
            self.waiting.append(done)
            if self.running {
                self.rerun = true
                return
            }
            self.running = true
            self.runOnce()
        }
    }

    private func finishRun() {
        queue.async {
            if self.rerun {
                self.rerun = false
                self.runOnce()
                return
            }
            self.running = false
            let callbacks = self.waiting
            self.waiting.removeAll()
            callbacks.forEach { $0() }
        }
    }

    private func anchor(_ kind: Kind) -> HKQueryAnchor? {
        guard let data = defaults.data(forKey: anchorPrefix + kind.rawValue) else { return nil }
        return try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: data)
    }

    private func runOnce() {
        guard isEnabled, let userId else { finishRun(); return }
        // 這支手機的權杖是別人的（換人登入還沒 disable）就不送
        guard let link = DeviceLinkStore.load(), link.userId == userId else { finishRun(); return }

        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let group = DispatchGroup()
        let lock = NSLock()
        var events: [[String: Any]] = []
        var newAnchors: [Kind: Data] = [:]
        var more = false

        for (kind, type) in types {
            let days = anchor(kind) == nil ? firstDays : maxDays
            let predicate = HKQuery.predicateForSamples(withStart: Date().addingTimeInterval(-days * 24 * 3600), end: nil, options: [])
            group.enter()
            let q = HKAnchoredObjectQuery(type: type, predicate: predicate, anchor: anchor(kind), limit: batchLimit) { _, samples, _, next, error in
                lock.lock()
                defer { lock.unlock(); group.leave() }
                if let error {
                    // 鎖著讀不到（errorDatabaseInaccessible）、沒權限：下次再讀
                    NSLog("[health-events] read \(kind.rawValue): \(error.localizedDescription)")
                    return
                }
                if (samples?.count ?? 0) >= self.batchLimit { more = true }
                for s in samples ?? [] {
                    var row: [String: Any] = ["uuid": s.uuid.uuidString, "kind": kind.rawValue, "at": iso.string(from: s.startDate)]
                    if kind == .fall {
                        // 跌倒是「次數」：0 次的不算
                        guard let q = s as? HKQuantitySample, q.quantity.doubleValue(for: .count()) >= 1 else { continue }
                    }
                    if kind == .high_heart_rate || kind == .low_heart_rate,
                       let threshold = s.metadata?[HKMetadataKeyHeartRateEventThreshold] as? HKQuantity {
                        row["thresholdBpm"] = threshold.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
                    }
                    events.append(row)
                }
                if let next, let data = try? NSKeyedArchiver.archivedData(withRootObject: next, requiringSecureCoding: true) {
                    newAnchors[kind] = data
                }
            }
            store.execute(q)
        }

        group.notify(queue: queue) {
            let save = {
                for (kind, data) in newAnchors { self.defaults.set(data, forKey: self.anchorPrefix + kind.rawValue) }
            }
            if events.isEmpty {
                save()
                self.finishRun()
                return
            }
            Task {
                do {
                    try await NuanAPI.healthEvents(events, link: link)
                    self.queue.async {
                        // 送的時候又被 disable 了（登出、換人）：不要把進度存回去
                        if self.isEnabled && self.userId == userId {
                            save()
                            self.defaults.set(Date(), forKey: self.lastSentKey)
                            // 一種讀滿 100 筆：還有，接著讀
                            if more { self.rerun = true }
                        }
                        self.finishRun()
                    }
                } catch {
                    NSLog("[health-events] upload: \(error.localizedDescription)")
                    self.finishRun()
                }
            }
        }
    }
}
