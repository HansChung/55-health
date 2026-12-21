import AuthenticationServices
import Capacitor
import LineSDK
import UIKit

/// 「用 LINE 登入」「用 Apple 登入」的原生部分（網頁端：src/lib/native-auth.ts）。
///
/// 這裡只負責拿到 ID token，交回網頁；網頁再把 token 送到伺服器（/api/auth/line/native、/api/auth/apple/native），
/// 伺服器驗過之後把登入 cookie 寫進這個 WebView。所以登入狀態一直留在 App 裡，不會跑到 Safari。
///
/// - LINE：用 LINE 官方 SDK。手機有裝 LINE → 跳到 LINE App 按同意，再自動回到暖暖（line3rdp.<bundle id>://）；
///   沒裝 → SDK 在 App 裡開 LINE 的網頁登入。LINE 頻道要先登記 iOS bundle ID（上架步驟文件有寫）。
/// - Apple：系統內建的 Sign in with Apple（Face ID／密碼），不用任何套件。
@objc(NativeAuthPlugin)
public class NativeAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "NativeAuthPlugin"
    public let jsName = "NativeAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "lineLogin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "appleSignIn", returnType: CAPPluginReturnPromise),
    ]

    private var appleCall: CAPPluginCall?

    // MARK: LINE

    @objc func lineLogin(_ call: CAPPluginCall) {
        guard let channelId = call.getString("channelId"), !channelId.isEmpty,
              let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("缺少 channelId 或 nonce", "BAD_REQUEST")
            return
        }
        let wantEmail = call.getBool("email") ?? false
        DispatchQueue.main.async {
            let manager = LoginManager.shared
            if !manager.isSetupFinished {
                manager.setup(channelID: channelId, universalLinkURL: nil)
            }
            var parameters = LoginManager.Parameters()
            // 伺服器發的 nonce：伺服器驗 ID token 時會比對，拿別次的 token 來用不會過
            parameters.IDTokenNonce = nonce
            parameters.allowRecreatingLoginProcess = true
            var permissions: Set<LoginPermission> = [.openID, .profile]
            if wantEmail { permissions.insert(.email) }
            manager.login(permissions: permissions, in: self.bridge?.viewController, parameters: parameters) { result in
                switch result {
                case .success(let login):
                    guard let idToken = login.accessToken.IDTokenRaw else {
                        call.reject("LINE 沒有給 ID token", "FAILED")
                        return
                    }
                    call.resolve(["idToken": idToken])
                case .failure(let error):
                    if error.isUserCancelled {
                        call.reject("取消了", "CANCELLED")
                    } else {
                        call.reject(error.localizedDescription, "FAILED")
                    }
                }
            }
        }
    }

    // MARK: Apple

    @objc func appleSignIn(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("缺少 nonce", "BAD_REQUEST")
            return
        }
        DispatchQueue.main.async {
            if let previous = self.appleCall {
                previous.reject("又按了一次", "CANCELLED")
            }
            self.appleCall = call
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            // 原樣放進 identity token 的 nonce 欄位，伺服器比對
            request.nonce = nonce
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = appleCall else { return }
        appleCall = nil
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let identityToken = String(data: tokenData, encoding: .utf8) else {
            call.reject("Apple 沒有給 identity token", "FAILED")
            return
        }
        var result: [String: Any] = ["identityToken": identityToken]
        if let codeData = credential.authorizationCode, let code = String(data: codeData, encoding: .utf8) {
            result["authorizationCode"] = code
        }
        // 姓名只有第一次登入時 Apple 才會給
        if let name = credential.fullName {
            if let given = name.givenName { result["givenName"] = given }
            if let family = name.familyName { result["familyName"] = family }
        }
        call.resolve(result)
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = appleCall else { return }
        appleCall = nil
        if let authError = error as? ASAuthorizationError, authError.code == .canceled {
            call.reject("取消了", "CANCELLED")
        } else {
            call.reject(error.localizedDescription, "FAILED")
        }
    }
}
