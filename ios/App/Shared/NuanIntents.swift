import AppIntents
import Foundation

// 小工具的按鈕和 Siri 共用的動作（iOS 17 起；App 本身支援到 iOS 15，所以都標 @available）。
// 這個檔案同時編進 App 和小工具：小工具按鈕在小工具裡執行，Siri／捷徑在 App 的背景執行。
// 規則都在伺服器（/api/device/checkin、/api/device/medications/take），這裡只是呼叫。

@available(iOS 17.0, *)
struct NuanIntentError: Error, CustomLocalizedStringResourceConvertible {
    let message: String
    var localizedStringResource: LocalizedStringResource { LocalizedStringResource(stringLiteral: message) }

    init(_ error: Error) {
        message = (error as? LocalizedError)?.errorDescription ?? "沒有成功，等一下再試一次。"
    }

    init(message: String) { self.message = message }
}

/// 「跟暖暖報平安」：跟 App 裡按「我今天很好」一樣（今天第一次才記；家人已經被通知過的話會再告訴他們）
@available(iOS 17.0, *)
struct CheckinIntent: AppIntent {
    static var title: LocalizedStringResource = "報平安"
    static var description = IntentDescription("告訴家人「我今天很好」。")
    static var openAppWhenRun = false

    func perform() async throws -> some IntentResult & ProvidesDialog {
        do {
            try await NuanAPI.checkin()
        } catch {
            throw NuanIntentError(error)
        }
        NuanAPI.reloadWidgets()
        return .result(dialog: "好的，已經幫你報平安了，家人會很放心。")
    }
}

/// 小工具上某一顆藥的「已吃」按鈕（藥名、加入時間、哪個時間由按鈕帶進來；不出現在「捷徑」App）
@available(iOS 17.0, *)
struct TakeMedicineIntent: AppIntent {
    static var title: LocalizedStringResource = "這顆藥吃了"
    static var isDiscoverable = false
    static var openAppWhenRun = false

    @Parameter(title: "藥名") var name: String
    @Parameter(title: "加入時間") var addedAt: String?
    @Parameter(title: "時間") var time: String

    init() {}

    init(medicine: DeviceSummary.Medicine) {
        self.name = medicine.name
        self.addedAt = medicine.added_at
        self.time = medicine.time
    }

    func perform() async throws -> some IntentResult {
        do {
            try await NuanAPI.take(name: name, addedAt: addedAt, time: time)
        } catch {
            throw NuanIntentError(error)
        }
        NuanAPI.reloadWidgets()
        return .result()
    }
}

/// 「捷徑」App 選藥用的項目（今天還沒吃的那幾次）
@available(iOS 17.0, *)
struct MedicineEntity: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "藥"
    static var defaultQuery = MedicineQuery()

    let id: String
    let medicine: DeviceSummary.Medicine

    init(_ m: DeviceSummary.Medicine) {
        medicine = m
        id = [m.name, m.added_at ?? "", m.time].joined(separator: "|")
    }

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(medicine.name)", subtitle: "\(friendlyTime(medicine.time))")
    }
}

@available(iOS 17.0, *)
struct MedicineQuery: EntityQuery {
    func entities(for identifiers: [MedicineEntity.ID]) async throws -> [MedicineEntity] {
        try await suggestedEntities().filter { identifiers.contains($0.id) }
    }

    func suggestedEntities() async throws -> [MedicineEntity] {
        let s = (try? await NuanAPI.summary()) ?? SummaryCache.load()
        return (s?.medicines.pending ?? []).map(MedicineEntity.init)
    }
}

/// Siri「跟暖暖說我吃藥了」：沒說哪一顆 → 把「時間已經到了、還沒按」的那幾次都記成吃了
/// （早上的藥通常一起吃）；還沒到時間就告訴他下一次是幾點，不亂記。
@available(iOS 17.0, *)
struct TakeMyMedicineIntent: AppIntent {
    static var title: LocalizedStringResource = "我吃藥了"
    static var description = IntentDescription("把時間到了的藥記成「已吃」。")
    static var openAppWhenRun = false

    @Parameter(title: "哪一顆藥") var medicine: MedicineEntity?

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let summary: DeviceSummary
        do {
            summary = try await NuanAPI.summary()
        } catch {
            throw NuanIntentError(error)
        }

        let targets: [DeviceSummary.Medicine]
        if let medicine {
            targets = [medicine.medicine]
        } else {
            targets = summary.medicines.pending.filter(\.due)
        }

        guard !targets.isEmpty else {
            if let next = summary.medicines.pending.first {
                return .result(dialog: "現在還不到吃藥的時間，下一次是\(friendlyTime(next.time))的\(next.name)。")
            }
            if summary.medicines.totalToday == 0 {
                return .result(dialog: "暖暖裡還沒有設定吃藥的時間，可以在 App 的「慢性病與用藥」加上去。")
            }
            return .result(dialog: "今天的藥都記好了，很棒！")
        }

        var done: [String] = []
        for m in targets {
            do {
                try await NuanAPI.take(name: m.name, addedAt: m.added_at, time: m.time)
                done.append(m.name)
            } catch {
                if done.isEmpty { throw NuanIntentError(error) }
            }
        }
        NuanAPI.reloadWidgets()
        let names = Array(NSOrderedSet(array: done)).compactMap { $0 as? String }.joined(separator: "、")
        return .result(dialog: "好的，記下來了：\(names)。")
    }
}
