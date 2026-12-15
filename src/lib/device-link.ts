/**
 * iPhone 主畫面小工具、Siri（瀏覽器端）：把「裝置權杖」交給原生程式。
 *
 * 小工具和 Siri 不在 App 的網頁裡，沒有登入狀態；而 Supabase 的 refresh token 每次用都會換新，
 * 交給小工具一起用會撞「Already Used」把長輩整個登出（見 auth-refresh.ts）。所以登入後跟伺服器要一個
 * 只能「讀今天摘要、報平安、標記吃藥」的權杖（/api/device-tokens），交給原生外掛 DeviceLink 存進 Keychain
 * （App 和小工具共用）。伺服器只存雜湊。
 *
 * - 登入（或打開 App）：這支手機還沒連、或連的是別人 → 舊的撤銷，發新的給現在的人。
 * - 登出：原生用權杖自己撤銷再清掉（跟 releasePushSubscription 一樣，最多等 3 秒）。
 * - 「我的 → 已連結的裝置」取消的是這支手機：記下「這個人在這支手機不要自動連」，直到他在那裡再打開。
 * - 在 App 裡報平安、按已吃、App 退到背景：叫小工具重新讀。
 * 網頁版、Android App、還沒有這個外掛的舊版 iPhone App：什麼都不做。
 */
import { useEffect } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";

interface DeviceLinkPlugin {
  status(): Promise<{ linked: boolean; userId?: string; tokenId?: string }>;
  link(options: { token: string; tokenId: string; userId: string }): Promise<void>;
  /** 用權杖打 DELETE /api/device 撤銷，再清掉 Keychain；網路不通也會清掉 */
  unlink(): Promise<void>;
  reloadWidgets(): Promise<void>;
}

const DeviceLink = registerPlugin<DeviceLinkPlugin>("DeviceLink");

const OFF_KEY = (userId: string) => `nuannuan_device_link_off:${userId}`;

export function isDeviceLinkAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("DeviceLink");
  } catch {
    return false;
  }
}

export function deviceLinkTurnedOff(userId: string): boolean {
  try {
    return localStorage.getItem(OFF_KEY(userId)) === "1";
  } catch {
    return false;
  }
}

function setTurnedOff(userId: string, off: boolean): void {
  try {
    if (off) localStorage.setItem(OFF_KEY(userId), "1");
    else localStorage.removeItem(OFF_KEY(userId));
  } catch {
    /* ignore */
  }
}

/** 這支手機現在連的是哪個權杖（「我的 → 已連結的裝置」標出「這支手機」用） */
export async function thisDeviceTokenId(): Promise<string | null> {
  if (!isDeviceLinkAvailable()) return null;
  try {
    const s = await DeviceLink.status();
    return s.linked ? s.tokenId ?? null : null;
  } catch {
    return null;
  }
}

let syncing: Promise<void> | null = null;

/**
 * 登入後、打開 App 時呼叫：這支手機的小工具／Siri 連到現在登入的人。
 * force = 使用者自己按「讓這支 iPhone 的小工具、Siri 能用」（會清掉「不要自動連」）
 */
export function syncDeviceLink(userId: string, force = false): Promise<void> {
  if (!isDeviceLinkAvailable()) return Promise.resolve();
  if (force) setTurnedOff(userId, false);
  if (deviceLinkTurnedOff(userId)) return Promise.resolve();
  syncing ??= (async () => {
    try {
      const s = await DeviceLink.status();
      if (s.linked && s.userId === userId) {
        await DeviceLink.reloadWidgets();
        return;
      }
      // 連的是別人（共用手機換人登入）：先把那個人的撤銷掉
      if (s.linked) await DeviceLink.unlink().catch(() => undefined);
      const res = await fetch("/api/device-tokens", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "iphone", label: "iPhone 小工具、Siri" }),
      });
      if (!res.ok) return; // 還沒跑 SQL（503）、沒登入：下次再試
      const issued = (await res.json()) as { token: string; id: string; userId: string };
      if (issued.userId !== userId) return;
      await DeviceLink.link({ token: issued.token, tokenId: issued.id, userId });
    } catch (e) {
      console.warn("[device-link] sync failed:", e);
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

/** 登出前：撤銷這支手機的權杖、清掉 Keychain（最多等 3 秒，失敗也照樣登出） */
export async function releaseDeviceLink(): Promise<void> {
  if (!isDeviceLinkAvailable()) return;
  await Promise.race([DeviceLink.unlink().catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);
}

/** 「我的 → 已連結的裝置」取消了這支手機：清掉、記下不要自動再連 */
export async function forgetThisDevice(userId: string): Promise<void> {
  if (!isDeviceLinkAvailable()) return;
  setTurnedOff(userId, true);
  await DeviceLink.unlink().catch(() => undefined);
}

/** 在 App 裡報平安、按「已吃」、改了藥單：叫小工具重讀 */
export function reloadWidgets(): void {
  if (!isDeviceLinkAvailable()) return;
  DeviceLink.reloadWidgets().catch(() => undefined);
}

/** page.tsx 用：登入後連一次、App 退到背景時叫小工具重讀 */
export function useDeviceLink(userId: string | undefined): void {
  useEffect(() => {
    if (!userId || !isDeviceLinkAvailable()) return;
    void syncDeviceLink(userId);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") reloadWidgets();
      else void syncDeviceLink(userId);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [userId]);
}
