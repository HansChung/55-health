import Capacitor
import Foundation
import Photos

/// 存到手機相簿（iPhone 版，對應 Android 的 GallerySaverPlugin.java）。
/// 網頁 src/lib/save-media.ts 的 saveNative() 會呼叫：GallerySaver.save({ url, mime, filename })。
/// 只要「加入照片」權限（NSPhotoLibraryAddUsageDescription），看不到使用者其他照片。
@objc(GallerySaverPlugin)
public class GallerySaverPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GallerySaverPlugin"
    public let jsName = "GallerySaver"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    private static let timeout: TimeInterval = 120

    @objc func save(_ call: CAPPluginCall) {
        guard let raw = call.getString("url"), let url = URL(string: raw),
              let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http" else {
            call.reject("bad url")
            return
        }
        let mime = call.getString("mime") ?? "video/mp4"
        let isVideo = mime.hasPrefix("video/")
        let filename = GallerySaverPlugin.safeName(call.getString("filename") ?? "nuannuan", isVideo: isVideo, mime: mime)

        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("permission denied", "PERMISSION_DENIED")
                return
            }
            var request = URLRequest(url: url)
            request.timeoutInterval = GallerySaverPlugin.timeout
            URLSession.shared.downloadTask(with: request) { tmp, response, error in
                if let error = error {
                    call.reject("save failed: \(error.localizedDescription)")
                    return
                }
                let code = (response as? HTTPURLResponse)?.statusCode ?? 0
                guard let tmp = tmp, (200..<300).contains(code) else {
                    call.reject("save failed: HTTP \(code)")
                    return
                }
                // 照片 App 靠副檔名認檔案類型：搬到有正確檔名的暫存檔
                let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
                let file = dir.appendingPathComponent(filename)
                do {
                    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                    try FileManager.default.moveItem(at: tmp, to: file)
                } catch {
                    call.reject("save failed: \(error.localizedDescription)")
                    return
                }
                var localId: String?
                PHPhotoLibrary.shared().performChanges({
                    let creation = PHAssetCreationRequest.forAsset()
                    let options = PHAssetResourceCreationOptions()
                    options.originalFilename = filename
                    creation.addResource(with: isVideo ? .video : .photo, fileURL: file, options: options)
                    localId = creation.placeholderForCreatedAsset?.localIdentifier
                }) { ok, err in
                    try? FileManager.default.removeItem(at: dir)
                    if ok {
                        call.resolve(["uri": localId ?? ""])
                    } else {
                        call.reject("save failed: \(err?.localizedDescription ?? "unknown")")
                    }
                }
            }.resume()
        }
    }

    /// 去掉不能用的字元；沒有副檔名就依 mime 補上
    static func safeName(_ name: String, isVideo: Bool, mime: String) -> String {
        let bad = CharacterSet(charactersIn: "\\/:*?\"<>|\n\r")
        var n = name.components(separatedBy: bad).joined(separator: "_").trimmingCharacters(in: .whitespaces)
        if n.isEmpty { n = "nuannuan" }
        if (n as NSString).pathExtension.isEmpty {
            n += isVideo ? ".mp4" : (mime == "image/png" ? ".png" : ".jpg")
        }
        return n
    }
}
