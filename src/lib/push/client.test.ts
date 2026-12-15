import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-client", () => ({ api: {} }));
import { isNativePush, isWebPushSupported, pushPermissionDenied, pushServerReady } from "./client";

function stubApp(platform: string, plugins: string[]) {
  vi.stubGlobal("window", {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => platform,
      PluginHeaders: plugins.map((name) => ({ name, methods: [] })),
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("iPhone App 的通知", () => {
  it("新版 iPhone App（有推播外掛）才走原生", () => {
    stubApp("ios", ["App", "PushNotifications"]);
    expect(isNativePush()).toBe(true);
    expect(isWebPushSupported()).toBe(true);
    // App 裡沒有 Notification 物件也不會出錯
    expect(pushPermissionDenied()).toBe(false);
  });

  it("舊版 iPhone App（沒外掛）、Android App 都不算", () => {
    stubApp("ios", ["App"]);
    expect(isNativePush()).toBe(false);
    stubApp("android", ["PushNotifications"]);
    expect(isNativePush()).toBe(false);
  });

  it("一般瀏覽器不算；伺服器上也不算", () => {
    vi.stubGlobal("window", {});
    expect(isNativePush()).toBe(false);
    vi.unstubAllGlobals();
    expect(isNativePush()).toBe(false);
  });

  it("伺服器準備好了嗎：App 看 apns，瀏覽器看 VAPID", () => {
    const info = { configured: true, publicKey: "k", apns: false };
    stubApp("ios", ["PushNotifications"]);
    expect(pushServerReady(info)).toBe(false);
    expect(pushServerReady({ ...info, apns: true })).toBe(true);
    vi.stubGlobal("window", {});
    expect(pushServerReady(info)).toBe(true);
    expect(pushServerReady({ configured: false, publicKey: null, apns: true })).toBe(false);
  });

  it("瀏覽器拒絕過通知", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("Notification", { permission: "denied" });
    expect(pushPermissionDenied()).toBe(true);
  });
});
