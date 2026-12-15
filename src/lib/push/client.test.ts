import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  subscribeNativePush: vi.fn(async () => ({ ok: true })),
  unsubscribePush: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/api-client", () => ({ api }));

// 假的推播外掛：一律已允許，register() 馬上給裝置碼
const plugin = vi.hoisted(() => {
  const listeners: Record<string, ((v: unknown) => void)[]> = {};
  return {
    checkPermissions: vi.fn(async () => ({ receive: "granted" })),
    requestPermissions: vi.fn(async () => ({ receive: "granted" })),
    addListener: vi.fn(async (name: string, fn: (v: unknown) => void) => {
      (listeners[name] ??= []).push(fn);
      return { remove: async () => { listeners[name] = (listeners[name] ?? []).filter((f) => f !== fn); } };
    }),
    register: vi.fn(async () => { for (const fn of listeners.registration ?? []) fn({ value: "ab".repeat(32) }); }),
  };
});
vi.mock("@capacitor/push-notifications", () => ({ PushNotifications: plugin }));

import {
  disablePush,
  enableWebPush,
  isNativePush,
  isWebPushSupported,
  nativePushTurnedOff,
  pushPermissionDenied,
  pushServerReady,
  syncWebPushSubscription,
} from "./client";

function stubStorage() {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  });
  vi.stubGlobal("navigator", { userAgent: "test NuanNuanApp-iOS" });
}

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

describe("iPhone App：在提醒通知關掉之後", () => {
  it("登入時不會自動再登記；自己再打開才恢復", async () => {
    stubStorage();
    stubApp("ios", ["PushNotifications"]);
    api.subscribeNativePush.mockClear();

    await enableWebPush();
    expect(api.subscribeNativePush).toHaveBeenCalledTimes(1);

    await disablePush();
    expect(api.unsubscribePush).toHaveBeenCalledWith("apns:" + "ab".repeat(32));
    expect(nativePushTurnedOff()).toBe(true);

    // 重新打開 App／換人登入：系統權限還是允許的，但不能偷偷打開回來
    await syncWebPushSubscription();
    expect(api.subscribeNativePush).toHaveBeenCalledTimes(1);

    await enableWebPush();
    expect(api.subscribeNativePush).toHaveBeenCalledTimes(2);
    expect(nativePushTurnedOff()).toBe(false);
    await syncWebPushSubscription();
    expect(api.subscribeNativePush).toHaveBeenCalledTimes(3);
  });
});
