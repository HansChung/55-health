import SwiftUI
import WidgetKit

// 手錶錶面的複雜功能：報過平安了沒、還有幾次藥。錶面誰都看得到，所以不顯示藥名。
// 點了打開手錶上的暖暖。資料跟手錶 App 一樣打 /api/device/summary（權杖在手錶的 Keychain）。

struct WatchEntry: TimelineEntry {
    enum State { case notLinked, loaded(DeviceSummary), failed }
    let date: Date
    let state: State
}

struct WatchProvider: TimelineProvider {
    func placeholder(in context: Context) -> WatchEntry {
        WatchEntry(date: Date(), state: .loaded(.watchSample))
    }

    func getSnapshot(in context: Context, completion: @escaping (WatchEntry) -> Void) {
        if context.isPreview {
            completion(WatchEntry(date: Date(), state: .loaded(.watchSample)))
            return
        }
        completion(fromCache())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WatchEntry>) -> Void) {
        Task {
            let entry: WatchEntry
            if DeviceLinkStore.load() == nil {
                entry = WatchEntry(date: Date(), state: .notLinked)
            } else {
                do {
                    entry = WatchEntry(date: Date(), state: .loaded(try await NuanAPI.summary()))
                } catch NuanAPIError.unauthorized, NuanAPIError.notLinked {
                    entry = WatchEntry(date: Date(), state: .notLinked)
                } catch {
                    entry = fromCache(fallback: .failed)
                }
            }
            let next = min(Date().addingTimeInterval(30 * 60), Self.nextTaipeiMidnight())
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }

    private func fromCache(fallback: WatchEntry.State = .notLinked) -> WatchEntry {
        if DeviceLinkStore.load() == nil { return WatchEntry(date: Date(), state: .notLinked) }
        if let s = SummaryCache.load(), s.isToday { return WatchEntry(date: Date(), state: .loaded(s)) }
        return WatchEntry(date: Date(), state: fallback)
    }

    static func nextTaipeiMidnight(_ now: Date = Date()) -> Date {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        return cal.date(byAdding: DateComponents(day: 1, minute: 1), to: cal.startOfDay(for: now)) ?? now.addingTimeInterval(3600)
    }
}

extension DeviceSummary {
    static let watchSample = DeviceSummary(
        v: 1, day: DeviceSummary.taipeiToday(), generatedAt: "",
        checkin: .init(checkedAt: nil),
        medicines: .init(pending: [], pendingCount: 2, totalToday: 3),
        appointment: nil
    )
}

private let warm = Color(red: 0.89, green: 0.45, blue: 0.20)

struct WatchComplicationView: View {
    @Environment(\.widgetFamily) private var family
    let entry: WatchEntry

    var body: some View {
        switch entry.state {
        case .notLinked:
            switch family {
            case .accessoryInline: Text("暖暖：打開 iPhone 登入")
            case .accessoryRectangular:
                VStack(alignment: .leading) {
                    Text("暖暖").font(.headline)
                    Text("請在 iPhone 打開暖暖")
                }
            default: Image(systemName: "sun.max.fill")
            }
        case .failed:
            switch family {
            case .accessoryInline: Text("暖暖：讀不到")
            case .accessoryRectangular:
                VStack(alignment: .leading) {
                    Text("暖暖").font(.headline)
                    Text("等一下再看看")
                }
            default: Image(systemName: "sun.max")
            }
        case .loaded(let s):
            loaded(s)
        }
    }

    private func medsText(_ s: DeviceSummary) -> String {
        s.medicines.pendingCount > 0 ? "還有 \(s.medicines.pendingCount) 次藥" : (s.medicines.totalToday > 0 ? "藥都吃了" : "")
    }

    @ViewBuilder private func loaded(_ s: DeviceSummary) -> some View {
        switch family {
        case .accessoryInline:
            Text([s.checkedIn ? "✅ 報過平安" : "👋 還沒報平安", medsText(s)].filter { !$0.isEmpty }.joined(separator: "・"))
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text("暖暖").font(.headline).widgetAccentable()
                Text(s.checkedIn ? "✅ 報過平安了" : "👋 還沒報平安")
                if !medsText(s).isEmpty { Text("💊 " + medsText(s)) }
            }
        case .accessoryCorner:
            Text(s.medicines.pendingCount > 0 ? "💊\(s.medicines.pendingCount)" : (s.checkedIn ? "✅" : "👋"))
                .widgetLabel(s.checkedIn ? "報過平安了" : "還沒報平安")
        default: // accessoryCircular
            ZStack {
                AccessoryWidgetBackground()
                if s.medicines.pendingCount > 0 {
                    VStack(spacing: 0) {
                        Image(systemName: "pills.fill").font(.system(size: 14))
                        Text("\(s.medicines.pendingCount)").font(.system(size: 20, weight: .bold))
                    }
                } else if !s.checkedIn {
                    Text("👋").font(.system(size: 24))
                } else {
                    Image(systemName: "checkmark").font(.system(size: 22, weight: .bold))
                }
            }
        }
    }
}

@main
struct NuanWatchWidgetBundle: WidgetBundle {
    var body: some Widget {
        NuanWatchComplication()
    }
}

struct NuanWatchComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: NuanConfig.widgetKind, provider: WatchProvider()) { entry in
            WatchComplicationView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("暖暖今天")
        .description("報平安了沒、還有幾次藥（不顯示藥名）。")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}
