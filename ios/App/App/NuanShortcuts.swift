import AppIntents

/// Siri 可以直接說的句子。Apple 規定每一句都要有 App 的名字（\(.applicationName) = 「暖暖」），
/// 所以「我吃藥了」要說成「跟暖暖說我吃藥了」或「暖暖我吃藥了」。
/// 中文句子在 zh-Hant.lproj/AppShortcuts.strings 也有一份（Siri 用中文時讀那裡）。
@available(iOS 17.0, *)
struct NuanShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: CheckinIntent(),
            phrases: [
                "跟\(.applicationName)報平安",
                "\(.applicationName)報平安",
                "跟\(.applicationName)說我今天很好",
            ],
            shortTitle: "報平安",
            systemImageName: "hand.wave.fill"
        )
        AppShortcut(
            intent: TakeMyMedicineIntent(),
            phrases: [
                "跟\(.applicationName)說我吃藥了",
                "\(.applicationName)我吃藥了",
                "我吃藥了\(.applicationName)",
            ],
            shortTitle: "我吃藥了",
            systemImageName: "pills.fill"
        )
    }

    static var shortcutTileColor: ShortcutTileColor = .orange
}
