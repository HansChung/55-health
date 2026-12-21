import AppIntents
import SwiftUI
import WidgetKit

// 主畫面小工具「暖暖今天」：今天報平安了沒、還沒吃的藥（最多 2 個）、今天／明天的回診。
// 按鈕直接報平安、標記已吃，不用打開 App（iOS 17 互動式小工具）。
// 鎖定畫面的小尺寸只顯示「報過平安了沒、還有幾次藥」，不顯示藥名（共用手機、鎖屏誰都看得到）。
// 字都用大的：長輩用。不出現升級、付費的字。

struct TodayEntry: TimelineEntry {
    enum State { case notLinked, loaded(DeviceSummary), failed }
    let date: Date
    let state: State
}

struct TodayProvider: TimelineProvider {
    func placeholder(in context: Context) -> TodayEntry {
        TodayEntry(date: Date(), state: .loaded(.sample))
    }

    func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
        if context.isPreview {
            completion(TodayEntry(date: Date(), state: .loaded(.sample)))
            return
        }
        completion(currentFromCache())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
        Task {
            let entry: TodayEntry
            if DeviceLinkStore.load() == nil {
                entry = TodayEntry(date: Date(), state: .notLinked)
            } else {
                do {
                    entry = TodayEntry(date: Date(), state: .loaded(try await NuanAPI.summary()))
                } catch NuanAPIError.unauthorized, NuanAPIError.notLinked {
                    entry = TodayEntry(date: Date(), state: .notLinked)
                } catch {
                    // 網路不通：今天的快取照樣顯示；昨天的就說讀不到
                    entry = currentFromCache(fallback: .failed)
                }
            }
            // 30 分鐘後再讀一次；過了台北午夜一定重讀（換新的一天）
            let next = min(Date().addingTimeInterval(30 * 60), Self.nextTaipeiMidnight())
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }

    private func currentFromCache(fallback: TodayEntry.State = .notLinked) -> TodayEntry {
        if DeviceLinkStore.load() == nil { return TodayEntry(date: Date(), state: .notLinked) }
        if let s = SummaryCache.load(), s.isToday { return TodayEntry(date: Date(), state: .loaded(s)) }
        return TodayEntry(date: Date(), state: fallback)
    }

    static func nextTaipeiMidnight(_ now: Date = Date()) -> Date {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        let start = cal.startOfDay(for: now)
        return cal.date(byAdding: DateComponents(day: 1, minute: 1), to: start) ?? now.addingTimeInterval(3600)
    }
}

extension DeviceSummary {
    static let sample = DeviceSummary(
        v: 1, day: DeviceSummary.taipeiToday(), generatedAt: "",
        checkin: .init(checkedAt: nil),
        medicines: .init(
            pending: [
                .init(name: "降血壓藥", added_at: nil, time: "08:00", dose: "1 顆", due: true),
                .init(name: "維他命", added_at: nil, time: "20:00", dose: nil, due: false),
            ],
            pendingCount: 2, totalToday: 3
        ),
        appointment: .init(kind: "visit", date: "", day: "明天", time: "上午 9:30", place: "台大醫院 心臟科")
    )
}

// MARK: - 畫面

private let warm = Color(red: 0.89, green: 0.45, blue: 0.20)
private let ink = Color(red: 0.20, green: 0.16, blue: 0.13)
private let paper = Color(red: 1.0, green: 0.97, blue: 0.93)
private let sage = Color(red: 0.27, green: 0.52, blue: 0.36)

struct TodayWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TodayEntry

    var body: some View {
        content
            .containerBackground(for: .widget) {
                if family == .systemSmall || family == .systemMedium || family == .systemLarge { paper } else { Color.clear }
            }
    }

    @ViewBuilder private var content: some View {
        switch entry.state {
        case .notLinked:
            message("打開暖暖 App\n登入就能用", systemImage: "iphone")
        case .failed:
            message("暫時讀不到\n等一下會再試", systemImage: "wifi.exclamationmark")
        case .loaded(let s):
            switch family {
            case .accessoryInline: inline(s)
            case .accessoryCircular: circular(s)
            case .accessoryRectangular: rectangular(s)
            case .systemSmall: small(s)
            default: medium(s)
            }
        }
    }

    // 鎖定畫面：不顯示藥名
    private func inline(_ s: DeviceSummary) -> some View {
        Text(s.checkedIn ? "已報平安・\(medsCountText(s))" : "還沒報平安・\(medsCountText(s))")
    }

    private func circular(_ s: DeviceSummary) -> some View {
        VStack(spacing: 0) {
            Image(systemName: "pills.fill").font(.system(size: 14))
            Text("\(s.medicines.pendingCount)").font(.system(size: 22, weight: .bold))
        }
    }

    private func rectangular(_ s: DeviceSummary) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(s.checkedIn ? "✓ 今天報過平安了" : "還沒報平安").font(.headline)
            Text(medsCountText(s)).font(.body)
            if let a = s.appointment { Text("\(a.day)要回診").font(.body) }
        }
    }

    private func medsCountText(_ s: DeviceSummary) -> String {
        s.medicines.pendingCount == 0 ? (s.medicines.totalToday == 0 ? "沒有要吃的藥" : "藥都吃了") : "還有 \(s.medicines.pendingCount) 次藥"
    }

    // 小：報平安＋下一次藥
    private func small(_ s: DeviceSummary) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            checkinBlock(s, compact: true)
            if let m = s.medicines.pending.first {
                medicineRow(m, compact: true)
            } else {
                Text(medsCountText(s)).font(.system(size: 17, weight: .semibold)).foregroundStyle(sage)
            }
            Spacer(minLength: 0)
        }
    }

    // 中：左邊報平安＋回診，右邊兩顆藥
    private func medium(_ s: DeviceSummary) -> some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
                checkinBlock(s, compact: false)
                if let a = s.appointment {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("🏥 \(a.day)\(a.time.map { " \($0)" } ?? "")").font(.system(size: 15, weight: .bold))
                        Text(a.place).font(.system(size: 15)).lineLimit(1)
                    }
                    .foregroundStyle(ink)
                }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            VStack(alignment: .leading, spacing: 8) {
                if s.medicines.pending.isEmpty {
                    Text("💊 \(medsCountText(s))").font(.system(size: 17, weight: .semibold)).foregroundStyle(sage)
                } else {
                    ForEach(Array(s.medicines.pending.prefix(2)), id: \.self) { m in medicineRow(m, compact: false) }
                    if s.medicines.pendingCount > 2 {
                        Text("還有 \(s.medicines.pendingCount - 2) 次").font(.system(size: 14)).foregroundStyle(ink.opacity(0.7))
                    }
                }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    @ViewBuilder private func checkinBlock(_ s: DeviceSummary, compact: Bool) -> some View {
        if s.checkedIn {
            Label("報過平安了", systemImage: "checkmark.circle.fill")
                .font(.system(size: compact ? 16 : 18, weight: .bold))
                .foregroundStyle(sage)
        } else {
            Button(intent: CheckinIntent()) {
                Text("👋 我今天很好")
                    .font(.system(size: compact ? 16 : 19, weight: .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .frame(maxWidth: .infinity, minHeight: compact ? 40 : 48)
            }
            .buttonStyle(.borderedProminent)
            .tint(warm)
        }
    }

    @ViewBuilder private func medicineRow(_ m: DeviceSummary.Medicine, compact: Bool) -> some View {
        if compact {
            // 小尺寸太窄：藥名一行，「已吃」整行一顆大按鈕（放在旁邊會被擠成「…」）
            VStack(alignment: .leading, spacing: 4) {
                Text("💊 \(friendlyTime(m.time)) \(m.name)")
                    .font(.system(size: 15, weight: .bold)).foregroundStyle(m.due ? warm : ink)
                    .lineLimit(1).minimumScaleFactor(0.7)
                takeButton(m).frame(maxWidth: .infinity)
            }
        } else {
            VStack(alignment: .leading, spacing: 4) {
                Text("💊 \(friendlyTime(m.time))").font(.system(size: 14, weight: .semibold)).foregroundStyle(m.due ? warm : ink.opacity(0.7))
                HStack(spacing: 6) {
                    Text(m.name).font(.system(size: 17, weight: .bold)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.7)
                    Spacer(minLength: 0)
                    takeButton(m).fixedSize()
                }
            }
        }
    }

    private func takeButton(_ m: DeviceSummary.Medicine) -> some View {
        Button(intent: TakeMedicineIntent(medicine: m)) {
            Text("已吃").font(.system(size: 16, weight: .heavy)).lineLimit(1).frame(maxWidth: .infinity).padding(.horizontal, 4)
        }
        .buttonStyle(.bordered)
        .tint(sage)
    }

    private func message(_ text: String, systemImage: String) -> some View {
        VStack(spacing: 6) {
            Image(systemName: systemImage).font(.system(size: 22))
            Text(text).font(.system(size: 16, weight: .semibold)).multilineTextAlignment(.center)
        }
        .foregroundStyle(ink)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct NuanTodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: NuanConfig.widgetKind, provider: TodayProvider()) { entry in
            TodayWidgetView(entry: entry)
        }
        .configurationDisplayName("暖暖今天")
        .description("報平安、今天的藥、回診，按一下就好。")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

@main
struct NuanWidgetBundle: WidgetBundle {
    var body: some Widget {
        NuanTodayWidget()
    }
}
