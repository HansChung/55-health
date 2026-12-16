import Capacitor
import UIKit

/// App 的主畫面（Main.storyboard 用這個取代 CAPBridgeViewController）：在這裡登記 App 自己寫的原生外掛。
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GallerySaverPlugin())
        bridge?.registerPluginInstance(NativeAuthPlugin())
        bridge?.registerPluginInstance(AppleHealthPlugin())
        bridge?.registerPluginInstance(DeviceLinkPlugin())
    }
}
