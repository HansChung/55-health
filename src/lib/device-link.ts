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
 * - Apple Watch：配對了、裝了暖暖手錶 App → 另外發一把 kind=watch 的權杖，原生用 WatchConnectivity 交給手錶
 *   （手錶存在自己的 Keychain）。登出、換人、在「我的」取消手錶 → 伺服器撤銷＋叫手錶清掉。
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
  /** 手錶：有沒有配對、有沒有裝暖暖手錶 App、交給手錶的是哪一把（舊版 App 沒有這個方法） */
  watchStatus?(): Promise<{ supported: boolean; paired: boolean; installed: boolean; linked: boolean; userId?: string; tokenId?: string }>;
  linkWatch?(options: { token: string; tokenId: string; userId: string }): Promise<void>;
  /** 叫手錶清掉（手錶收到後自己撤銷）；回傳原本那一把的 id，讓網頁也撤銷 */
  unlinkWatch?(): Promise<{ tokenId?: string }>;
}

const DeviceLink = registerPlugin<DeviceLinkPlugin>("DeviceLink");

const OFF_KEY = (userId: string) => `nuannuan_device_link_off:${userId}`;
const WATCH_OFF_KEY = (userId: string) => `nuannuan_watch_link_off:${userId}`;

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

function setFlag(key: string, off: boolean): void {
  try {
    if (off) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function setTurnedOff(userId: string, off: boolean): void {
  setFlag(OFF_KEY(userId), off);
}

export function watchLinkTurnedOff(userId: string): boolean {
  try {
    return localStorage.getItem(WATCH_OFF_KEY(userId)) === "1";
  } catch {
    return false;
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

async function issueToken(kind: "iphone" | "watch", label: string): Promise<{ token: string; id: string; userId: string } | null> {
  const res = await fetch("/api/device-tokens", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, label }),
  });
  if (!res.ok) return null; // 還沒跑 SQL（503）、沒登入：下次再試
  return (await res.json()) as { token: string; id: string; userId: string };
}

async function revokeById(id: string): Promise<void> {
  await fetch(`/api/device-tokens/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
}

export type WatchState = { supported: boolean; paired: boolean; installed: boolean; linked: boolean; userId?: string; tokenId?: string };

/** 這支 iPhone 配對的手錶（沒有手錶外掛的舊版 App → null） */
export async function watchState(): Promise<WatchState | null> {
  if (!isDeviceLinkAvailable() || !DeviceLink.watchStatus) return null;
  try {
    return await DeviceLink.watchStatus();
  } catch {
    return null;
  }
}

let watchSyncing: Promise<void> | null = null;

/** 打開 App 時：手錶有裝暖暖 → 交一把手錶用的權杖給它（換人時先撤銷前一個人的） */
export function syncWatchLink(userId: string, force = false): Promise<void> {
  if (!isDeviceLinkAvailable() || !DeviceLink.watchStatus) return Promise.resolve();
  if (force) setFlag(WATCH_OFF_KEY(userId), false);
  if (watchLinkTurnedOff(userId)) return Promise.resolve();
  watchSyncing ??= (async () => {
    try {
      const w = await DeviceLink.watchStatus!();
      if (!w.supported || !w.paired || !w.installed) return;
      if (w.linked && w.userId === userId) return;
      // 手錶連的是別人（共用手機換人登入）：叫手錶清掉，手錶收到會用那把權杖自己撤銷
      if (w.linked) await DeviceLink.unlinkWatch?.().catch(() => undefined);
      const issued = await issueToken("watch", "Apple Watch");
      if (!issued || issued.userId !== userId) return;
      // 交不過去（手錶剛好沒準備好）：這把就不要了，下次打開 App 再發
      await DeviceLink.linkWatch!({ token: issued.token, tokenId: issued.id, userId }).catch(async (e) => {
        await revokeById(issued.id);
        throw e;
      });
    } catch (e) {
      console.warn("[device-link] watch sync failed:", e);
    } finally {
      watchSyncing = null;
    }
  })();
  return watchSyncing;
}

/** 「我的 → 已連結的裝置」取消的是這支 iPhone 的手錶：叫手錶清掉、記下不要自動再連 */
export async function forgetThisWatch(userId: string): Promise<void> {
  setFlag(WATCH_OFF_KEY(userId), true);
  await DeviceLink.unlinkWatch?.().catch(() => undefined);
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
      const issued = await issueToken("iphone", "iPhone 小工具、Siri");
      if (!issued || issued.userId !== userId) return;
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
  const release = async () => {
    // 手錶：叫它清掉（它收到會自己撤銷），趁還登入著也從這裡撤銷一次（手錶可能沒開）
    const watch = await DeviceLink.unlinkWatch?.().catch(() => undefined);
    await Promise.all([
      DeviceLink.unlink().catch(() => undefined),
      watch?.tokenId ? revokeById(watch.tokenId) : Promise.resolve(),
    ]);
  };
  await Promise.race([release(), new Promise((r) => setTimeout(r, 3000))]);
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
    void syncDeviceLink(userId).then(() => syncWatchLink(userId));
    const onVisibility = () => {
      if (document.visibilityState === "hidden") reloadWidgets();
      else void syncDeviceLink(userId).then(() => syncWatchLink(userId));
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [userId]);
}
