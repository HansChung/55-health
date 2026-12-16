import Capacitor
import Foundation

/// 網頁端（src/lib/device-link.ts）把「裝置權杖」交給原生存進 Keychain，主畫面小工具和 Siri 用它打伺服器。
/// 權杖不會再回到網頁：status 只回連著誰（userId、tokenId）。
@objc(DeviceLinkPlugin)
public class DeviceLinkPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DeviceLinkPlugin"
    public let jsName = "DeviceLink"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "link", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlink", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reloadWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "watchStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "linkWatch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlinkWatch", returnType: CAPPluginReturnPromise),
    ]

    @objc func status(_ call: CAPPluginCall) {
        guard let link = DeviceLinkStore.load() else {
            call.resolve(["linked": false])
            return
        }
        call.resolve(["linked": true, "userId": link.userId, "tokenId": link.tokenId])
    }

    @objc func link(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), token.hasPrefix("nd1_"),
              let tokenId = call.getString("tokenId"), !tokenId.isEmpty,
              let userId = call.getString("userId"), !userId.isEmpty
        else {
            call.reject("缺少權杖", "INVALID")
            return
        }
        // 換人：先撤銷上一個人的
        if let old = DeviceLinkStore.load(), old.userId != userId {
            Task { await NuanAPI.revoke(old) }
        }
        SummaryCache.clear()
        guard DeviceLinkStore.save(DeviceLink(token: token, tokenId: tokenId, userId: userId)) else {
            call.reject("存不進 Keychain", "KEYCHAIN")
            return
        }
        call.resolve()
        Task {
            _ = try? await NuanAPI.summary()
            NuanAPI.reloadWidgets()
        }
    }

    @objc func unlink(_ call: CAPPluginCall) {
        guard let link = DeviceLinkStore.load() else {
            NuanAPI.reloadWidgets()
            call.resolve()
            return
        }
        // 先清掉本機（小工具馬上看不到資料），再請伺服器撤銷
        DeviceLinkStore.clear()
        NuanAPI.reloadWidgets()
        Task {
            await NuanAPI.revoke(link)
            call.resolve()
        }
    }

    @objc func reloadWidgets(_ call: CAPPluginCall) {
        Task {
            if DeviceLinkStore.load() != nil { _ = try? await NuanAPI.summary() }
            NuanAPI.reloadWidgets()
            call.resolve()
        }
    }

    // MARK: Apple Watch（WatchLink.swift）：權杖一樣不回到網頁

    @objc func watchStatus(_ call: CAPPluginCall) {
        call.resolve(WatchLink.shared.status())
    }

    @objc func linkWatch(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), token.hasPrefix("nd1_"),
              let tokenId = call.getString("tokenId"), !tokenId.isEmpty,
              let userId = call.getString("userId"), !userId.isEmpty
        else {
            call.reject("缺少權杖", "INVALID")
            return
        }
        do {
            try WatchLink.shared.link(token: token, tokenId: tokenId, userId: userId)
            call.resolve()
        } catch {
            call.reject("手錶還沒準備好", "WATCH_NOT_READY")
        }
    }

    @objc func unlinkWatch(_ call: CAPPluginCall) {
        if let id = WatchLink.shared.unlink() {
            call.resolve(["tokenId": id])
        } else {
            call.resolve([:])
        }
    }
}
