import Capacitor
import Foundation
import HealthKit

/// 讀「健康」App 的步數、安靜心率、睡眠、血壓、血糖、體重（只讀，不寫）。網頁端：src/lib/apple-health.ts。
///
/// HealthKit 為了保護隱私，**不會告訴 App 使用者有沒有拒絕讀取**：拒絕的話，查詢只是回空的。
/// 所以這裡只回報「問過了沒」（requestAuthorization 之後 asked = true），有沒有資料由網頁端判斷。
@objc(AppleHealthPlugin)
public class AppleHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppleHealthPlugin"
    public let jsName = "AppleHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "eventsStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "enableEvents", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disableEvents", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkEventsNow", returnType: CAPPluginReturnPromise),
    ]

    private let store = HKHealthStore()

    private var readTypes: Set<HKObjectType> {
        var types = Set<HKObjectType>()
        let ids: [HKQuantityTypeIdentifier] = [.stepCount, .restingHeartRate, .bloodPressureSystolic, .bloodPressureDiastolic, .bloodGlucose, .bodyMass]
        for id in ids {
            if let t = HKObjectType.quantityType(forIdentifier: id) { types.insert(t) }
        }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        return types
    }

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    /// 跳出「健康」的授權畫面（第一次）。之後再呼叫不會再跳，只回 asked = true
    @objc func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("這台裝置沒有「健康」", "UNAVAILABLE")
            return
        }
        store.requestAuthorization(toShare: nil, read: readTypes) { ok, error in
            if let error = error {
                call.reject(error.localizedDescription, "FAILED")
                return
            }
            call.resolve(["asked": ok])
        }
    }

    /// 每種資料一次最多讀幾筆；讀滿就回 more = true，網頁端再叫一次（用新的 anchor 接著讀）
    private let batchLimit = 1000
    /// 第一次（沒有 anchor）往回讀幾天；之後也不收比這更舊的
    private let maxDays: Double = 30

    /// 讀血壓、血糖、體重：用 HKAnchoredObjectQuery，只拿上次之後「新加進健康」的資料
    /// （血壓計的 App 晚一天才寫進健康也接得到；在暖暖刪掉的那筆不會再跑回來）。
    /// anchors 由網頁端保存：伺服器收好了才存新的 anchor，上傳失敗下次會重讀。
    /// 步數另外按天加總、安靜心率按天平均、睡眠回「睡著的時段」，都讀最近 stepsDays 天（每次整天覆蓋）。
    /// 睡眠每晚算幾分鐘由網頁端算（src/lib/apple-health.ts sleepMinutesByDay：iPhone 和手錶重疊的時段只算一次）。
    @objc func read(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("這台裝置沒有「健康」", "UNAVAILABLE")
            return
        }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let anchors = call.getObject("anchors") ?? [:]
        let stepsDays = max(1, min(call.getInt("stepsDays") ?? 7, Int(maxDays)))
        let floor = Date().addingTimeInterval(-maxDays * 24 * 3600)
        let predicate = HKQuery.predicateForSamples(withStart: floor, end: nil, options: [])

        let group = DispatchGroup()
        let lock = NSLock()
        var out: [String: Any] = [:]
        var newAnchors: [String: String] = [:]
        var more = false

        func anchor(_ key: String) -> HKQueryAnchor? {
            guard let b64 = anchors[key] as? String, let data = Data(base64Encoded: b64) else { return nil }
            return try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: data)
        }

        func run(_ key: String, _ type: HKSampleType, _ map: @escaping (HKSample) -> [String: Any]?) {
            group.enter()
            let q = HKAnchoredObjectQuery(type: type, predicate: predicate, anchor: anchor(key), limit: batchLimit) { _, samples, _, newAnchor, error in
                let rows = (samples ?? []).compactMap(map)
                lock.lock()
                out[key] = rows
                if error == nil, let a = newAnchor,
                   let data = try? NSKeyedArchiver.archivedData(withRootObject: a, requiringSecureCoding: true) {
                    newAnchors[key] = data.base64EncodedString()
                }
                if (samples?.count ?? 0) >= self.batchLimit { more = true }
                lock.unlock()
                group.leave()
            }
            store.execute(q)
        }

        // 血壓：收縮壓＋舒張壓是一組 correlation
        if let bpType = HKObjectType.correlationType(forIdentifier: .bloodPressure),
           let sysType = HKQuantityType.quantityType(forIdentifier: .bloodPressureSystolic),
           let diaType = HKQuantityType.quantityType(forIdentifier: .bloodPressureDiastolic) {
            let mmHg = HKUnit.millimeterOfMercury()
            run("bloodPressure", bpType) { sample in
                guard let c = sample as? HKCorrelation,
                      let s = c.objects(for: sysType).first as? HKQuantitySample,
                      let d = c.objects(for: diaType).first as? HKQuantitySample else { return nil }
                return [
                    "uuid": c.uuid.uuidString,
                    "date": iso.string(from: c.startDate),
                    "systolic": s.quantity.doubleValue(for: mmHg),
                    "diastolic": d.quantity.doubleValue(for: mmHg),
                ]
            }
        }

        // 血糖（mg/dL）；有記「飯前／飯後」就帶上
        if let gType = HKQuantityType.quantityType(forIdentifier: .bloodGlucose) {
            let mgdl = HKUnit.gramUnit(with: .milli).unitDivided(by: HKUnit.literUnit(with: .deci))
            run("glucose", gType) { sample in
                guard let s = sample as? HKQuantitySample else { return nil }
                var row: [String: Any] = [
                    "uuid": s.uuid.uuidString,
                    "date": iso.string(from: s.startDate),
                    "mgdl": s.quantity.doubleValue(for: mgdl),
                ]
                // 1 = 飯前（preprandial）、2 = 飯後（postprandial）
                if let meal = s.metadata?[HKMetadataKeyBloodGlucoseMealTime] as? NSNumber {
                    if meal.intValue == 1 { row["mealTime"] = "before_meal" }
                    if meal.intValue == 2 { row["mealTime"] = "after_meal" }
                }
                return row
            }
        }

        // 體重（公斤）
        if let wType = HKQuantityType.quantityType(forIdentifier: .bodyMass) {
            run("weight", wType) { sample in
                guard let s = sample as? HKQuantitySample else { return nil }
                return [
                    "uuid": s.uuid.uuidString,
                    "date": iso.string(from: s.startDate),
                    "kg": s.quantity.doubleValue(for: .gramUnit(with: .kilo)),
                ]
            }
        }

        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        let anchorDate = calendar.date(byAdding: .day, value: -(stepsDays - 1), to: today) ?? today
        let dayFormat = DateFormatter()
        dayFormat.calendar = calendar
        dayFormat.timeZone = calendar.timeZone
        dayFormat.locale = Locale(identifier: "en_US_POSIX")
        dayFormat.dateFormat = "yyyy-MM-dd"

        /// 每天一個數字（步數加總、心率平均）
        func daily(_ key: String, _ id: HKQuantityTypeIdentifier, _ options: HKStatisticsOptions, _ field: String, _ value: @escaping (HKStatistics) -> Double?) {
            guard let type = HKQuantityType.quantityType(forIdentifier: id) else { return }
            group.enter()
            let q = HKStatisticsCollectionQuery(
                quantityType: type,
                quantitySamplePredicate: HKQuery.predicateForSamples(withStart: anchorDate, end: nil, options: []),
                options: options,
                anchorDate: anchorDate,
                intervalComponents: DateComponents(day: 1)
            )
            q.initialResultsHandler = { _, results, _ in
                var rows: [[String: Any]] = []
                results?.enumerateStatistics(from: anchorDate, to: Date()) { stat, _ in
                    if let v = value(stat) {
                        rows.append(["day": dayFormat.string(from: stat.startDate), field: Int(v.rounded())])
                    }
                }
                lock.lock(); out[key] = rows; lock.unlock()
                group.leave()
            }
            store.execute(q)
        }

        // 步數：每天加總（HealthKit 會自己把 iPhone 和 Apple Watch 重複算的扣掉）
        daily("steps", .stepCount, .cumulativeSum, "steps") { $0.sumQuantity()?.doubleValue(for: .count()) }
        // 安靜心率：手錶每天算一兩次，取當天平均（次／分）
        let bpm = HKUnit.count().unitDivided(by: .minute())
        daily("restingHeartRate", .restingHeartRate, .discreteAverage, "bpm") { $0.averageQuantity()?.doubleValue(for: bpm) }

        // 睡眠：只回「睡著」的時段（不含躺在床上、醒著）。從視窗前一天開始讀，才接得到第一天前一晚上床的那段
        if let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) {
            group.enter()
            let from = calendar.date(byAdding: .day, value: -1, to: anchorDate) ?? anchorDate
            // rawValue：0 在床上、1 睡著（沒分階段）、2 醒著、3 核心、4 深層、5 快速動眼
            let asleep: Set<Int> = [1, 3, 4, 5]
            let q = HKSampleQuery(
                sampleType: sleepType,
                predicate: HKQuery.predicateForSamples(withStart: from, end: nil, options: []),
                limit: 5000,
                sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
            ) { _, samples, _ in
                let rows: [[String: Any]] = (samples ?? []).compactMap { sample in
                    guard let c = sample as? HKCategorySample, asleep.contains(c.value) else { return nil }
                    return ["start": iso.string(from: c.startDate), "end": iso.string(from: c.endDate)]
                }
                lock.lock(); out["sleep"] = rows; lock.unlock()
                group.leave()
            }
            store.execute(q)
        }

        group.notify(queue: .main) {
            var result = out
            result["anchors"] = newAnchors
            result["more"] = more
            call.resolve(result)
        }
    }

    // MARK: - 手錶健康事件通知家人（HealthEvents.swift；網頁端 src/lib/watch-events-client.ts）

    /// enabled = 這支手機在讀、送給誰（userId）；asked = 跟「健康」要過這幾種的權限了（之後 enable 不會再跳畫面）
    @objc func eventsStatus(_ call: CAPPluginCall) {
        let h = HealthEvents.shared
        var out: [String: Any] = ["enabled": h.isEnabled, "asked": h.asked, "linked": DeviceLinkStore.load() != nil]
        if let u = h.userId { out["userId"] = u }
        if let d = h.lastSentAt { out["lastSentAt"] = ISO8601DateFormatter().string(from: d) }
        call.resolve(out)
    }

    @objc func enableEvents(_ call: CAPPluginCall) {
        guard let userId = call.getString("userId"), !userId.isEmpty else {
            call.reject("缺少 userId", "BAD_INPUT")
            return
        }
        HealthEvents.shared.enable(userId: userId) { result in
            switch result {
            case .success:
                let link = DeviceLinkStore.load()
                call.resolve(["enabled": true, "linked": link?.userId == userId])
            case .failure(let error):
                call.reject(error.localizedDescription, HKHealthStore.isHealthDataAvailable() ? "FAILED" : "UNAVAILABLE")
            }
        }
    }

    @objc func disableEvents(_ call: CAPPluginCall) {
        HealthEvents.shared.disable { call.resolve() }
    }

    /// 馬上讀一次（測試、打開 App 時補送鎖著時讀不到的）
    @objc func checkEventsNow(_ call: CAPPluginCall) {
        guard HealthEvents.shared.isEnabled else {
            call.resolve(["enabled": false])
            return
        }
        HealthEvents.shared.collect { call.resolve(["enabled": true]) }
    }
}
