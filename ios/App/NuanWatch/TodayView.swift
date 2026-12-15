import SwiftUI
import WidgetKit

@MainActor
final class TodayModel: ObservableObject {
    static let shared = TodayModel()

    @Published var linked = DeviceLinkStore.load() != nil
    @Published var summary: DeviceSummary? = SummaryCache.load().flatMap { $0.isToday ? $0 : nil }
    @Published var message: String?
    @Published var busy = false

    func refresh() async {
        linked = DeviceLinkStore.load() != nil
        guard linked else {
            summary = nil
            return
        }
        do {
            summary = try await NuanAPI.summary()
            message = nil
        } catch NuanAPIError.unauthorized, NuanAPIError.notLinked {
            linked = false
            summary = nil
        } catch {
            if summary?.isToday != true { summary = nil }
            message = (error as? LocalizedError)?.errorDescription
        }
        WidgetCenter.shared.reloadAllTimelines()
    }

    func checkin() async {
        await run { try await NuanAPI.checkin() }
    }

    func take(_ m: DeviceSummary.Medicine) async {
        await run { try await NuanAPI.take(name: m.name, addedAt: m.added_at, time: m.time) }
    }

    private func run(_ work: () async throws -> Void) async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        do {
            try await work()
            WKHaptic.success()
            message = nil
        } catch {
            WKHaptic.failure()
            message = (error as? LocalizedError)?.errorDescription ?? "沒有成功，請再按一次。"
        }
        await refresh()
    }
}

enum WKHaptic {
    static func success() { WKInterfaceDevice.current().play(.success) }
    static func failure() { WKInterfaceDevice.current().play(.failure) }
}

private let warm = Color(red: 0.89, green: 0.45, blue: 0.20)
private let sage = Color(red: 0.36, green: 0.62, blue: 0.43)

struct TodayView: View {
    @EnvironmentObject private var model: TodayModel

    var body: some View {
        NavigationStack {
            Group {
                if !model.linked {
                    notLinked
                } else if let s = model.summary {
                    today(s)
                } else {
                    loading
                }
            }
            .navigationTitle("暖暖")
        }
        .task { await model.refresh() }
    }

    private var notLinked: some View {
        ScrollView {
            VStack(spacing: 10) {
                Image(systemName: "iphone")
                    .font(.system(size: 34))
                    .foregroundStyle(warm)
                Text("請在 iPhone 打開暖暖 App")
                    .font(.system(size: 20, weight: .bold))
                    .multilineTextAlignment(.center)
                Text("登入之後，手錶就能報平安、記吃藥。")
                    .font(.system(size: 16))
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
            .padding(.top, 6)
        }
    }

    private var loading: some View {
        VStack(spacing: 8) {
            ProgressView()
            if let m = model.message {
                Text(m).font(.system(size: 16)).multilineTextAlignment(.center)
                Button("再試一次") { Task { await model.refresh() } }
            }
        }
    }

    private func today(_ s: DeviceSummary) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if s.checkedIn {
                    Label("報過平安了", systemImage: "checkmark.circle.fill")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(sage)
                } else {
                    Button {
                        Task { await model.checkin() }
                    } label: {
                        Text("👋 我今天很好")
                            .font(.system(size: 21, weight: .heavy))
                            .frame(maxWidth: .infinity, minHeight: 56)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(warm)
                    .disabled(model.busy)
                }

                if s.medicines.pending.isEmpty {
                    if s.medicines.totalToday > 0 {
                        Text("💊 今天的藥都吃了 👍")
                            .font(.system(size: 18, weight: .semibold))
                    }
                } else {
                    Text("💊 還沒吃的藥")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(.secondary)
                    ForEach(s.medicines.pending, id: \.self) { m in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(friendlyTime(m.time))
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(m.due ? warm : .secondary)
                            Text(m.name + (m.dose.map { "（\($0)）" } ?? ""))
                                .font(.system(size: 19, weight: .bold))
                                .lineLimit(2)
                                .minimumScaleFactor(0.8)
                            Button {
                                Task { await model.take(m) }
                            } label: {
                                Text("✅ 已吃")
                                    .font(.system(size: 19, weight: .heavy))
                                    .frame(maxWidth: .infinity, minHeight: 48)
                            }
                            .buttonStyle(.bordered)
                            .tint(sage)
                            .disabled(model.busy)
                        }
                        .padding(.vertical, 2)
                    }
                    if s.medicines.pendingCount > s.medicines.pending.count {
                        Text("還有 \(s.medicines.pendingCount - s.medicines.pending.count) 次，打開 iPhone 看")
                            .font(.system(size: 15))
                            .foregroundStyle(.secondary)
                    }
                }

                if let a = s.appointment {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("🏥 " + [a.day, a.time].compactMap { $0 }.joined(separator: " ") + (a.kind == "refill" ? " 領藥" : " 回診"))
                            .font(.system(size: 17, weight: .bold))
                        if !a.place.isEmpty {
                            Text(a.place).font(.system(size: 16))
                        }
                    }
                }

                if let m = model.message {
                    Text(m).font(.system(size: 15)).foregroundStyle(.red)
                }
            }
        }
    }
}
