/**
 * 瀏覽器端：註冊 SW + 訂閱／取消 Web Push。
 *
 * iPhone App 裡（WKWebView 沒有 Web Push）同一組函式改走原生推播：@capacitor/push-notifications 跟 Apple
 * 拿裝置碼 → POST /api/push/subscribe { apnsToken }（伺服器存成 endpoint "apns:<裝置碼>"，用 APNs 送）。
 * 所以各畫面的「開啟通知」不用分 App／網頁。舊版 App（還沒裝這個外掛）跟以前一樣不提供通知。
 */

import type { PushNotificationsPlugin } from "@capacitor/push-notifications";
import { api } from "@/lib/api-client";

/** 外掛只在 iPhone App 裡才載入（首頁不用多背 Capacitor 的程式） */
function pushPlugin(): Promise<PushNotificationsPlugin> {
  return import("@capacitor/push-notifications").then((m) => m.PushNotifications);
}

/** 這台 iPhone 送到伺服器的裝置碼（登出時用它請伺服器別再送） */
const NATIVE_TOKEN_KEY = "nuannuan_apns_token";
/** 在「提醒通知」關掉了這支手機的通知：登入時不要自動再登記（系統權限還是允許的） */
const NATIVE_OFF_KEY = "nuannuan_apns_off";
const REGISTER_TIMEOUT_MS = 15_000;

/** 在 iPhone App 裡、而且 App 有推播外掛（新版 App 才有） */
export function isNativePush(): boolean {
  if (typeof window === "undefined") return false;
  // App 會在網頁裡放 window.Capacitor（原生橋接），不用 import @capacitor/core
  // 外掛有沒有裝看 PluginHeaders（iOS 原生在頁面載入時放進來）；橋接的 isPluginAvailable 要等 @capacitor/core 載入才準
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string; PluginHeaders?: { name?: string }[] };
  }).Capacitor;
  try {
    return Boolean(
      cap?.isNativePlatform?.() && cap.getPlatform?.() === "ios" &&
      cap.PluginHeaders?.some((h) => h?.name === "PushNotifications"),
    );
  } catch {
    return false;
  }
}

function storedNativeToken(): string | null {
  try { return localStorage.getItem(NATIVE_TOKEN_KEY); } catch { return null; }
}

export function nativePushTurnedOff(): boolean {
  try { return localStorage.getItem(NATIVE_OFF_KEY) === "1"; } catch { return false; }
}

function setNativePushOff(off: boolean): void {
  try {
    if (off) localStorage.setItem(NATIVE_OFF_KEY, "1");
    else localStorage.removeItem(NATIVE_OFF_KEY);
  } catch { /* 無痕模式等 */ }
}

function storeNativeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(NATIVE_TOKEN_KEY, token);
    else localStorage.removeItem(NATIVE_TOKEN_KEY);
  } catch { /* 無痕模式等 */ }
}

/** 跟 Apple 註冊，等它給裝置碼 */
async function registerNativeToken(): Promise<string> {
  const PushNotifications = await pushPlugin();
  const handles: { remove: () => Promise<void> }[] = [];
  try {
    const token = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("等不到 Apple 的回應，請稍後再試")), REGISTER_TIMEOUT_MS);
      Promise.all([
        PushNotifications.addListener("registration", (t) => { clearTimeout(timer); resolve(t.value); }),
        PushNotifications.addListener("registrationError", (e) => {
          clearTimeout(timer);
          reject(new Error("這支手機沒辦法開通知：" + (e?.error ?? "")));
        }),
      ])
        .then((hs) => { handles.push(...hs); return PushNotifications.register(); })
        .catch((e) => { clearTimeout(timer); reject(e); });
    });
    return token;
  } finally {
    await Promise.all(handles.map((h) => h.remove().catch(() => undefined)));
  }
}

async function saveNativeToken(): Promise<void> {
  const token = await registerNativeToken();
  await api.subscribeNativePush({ apnsToken: token, userAgent: navigator.userAgent.slice(0, 400) });
  storeNativeToken(token);
}

async function enableNativePush(): Promise<void> {
  const PushNotifications = await pushPlugin();
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
    perm = await PushNotifications.requestPermissions();
  }
  if (perm.receive !== "granted") {
    throw new Error("還沒允許通知：請到 iPhone 的「設定 → 通知 → 暖暖」打開「允許通知」");
  }
  await saveNativeToken();
  setNativePushOff(false);
}

/**
 * 點了 iPhone 的通知 → 打開通知裡的頁面（例如 /?open=travel-video）。
 * App 一打開就要掛上（冷啟動時外掛會把「點了哪則」留著，等有人聽）。
 */
export function initNativePushTaps(): () => void {
  if (!isNativePush()) return () => {};
  let handle: { remove: () => Promise<void> } | null = null;
  let removed = false;
  pushPlugin().then((PushNotifications) => PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
    const url = (action.notification?.data as { url?: unknown } | undefined)?.url;
    if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) {
      window.location.assign(url);
    }
  }))
    .then((h) => { if (removed) h.remove().catch(() => undefined); else handle = h; })
    .catch(() => undefined);
  return () => {
    removed = true;
    handle?.remove().catch(() => undefined);
  };
}

/** 這台裝置的通知權限已經被拒絕了嗎（iPhone App 要非同步才問得到，這裡一律當作還沒拒絕，開的時候再說） */
export function pushPermissionDenied(): boolean {
  if (isNativePush()) return false;
  return typeof Notification !== "undefined" && Notification.permission === "denied";
}

/** 伺服器有沒有設定這種裝置要用的推播（網頁看 VAPID，iPhone App 看 APNs） */
export function pushServerReady(info: { configured: boolean; publicKey: string | null; apns?: boolean }): boolean {
  if (isNativePush()) return Boolean(info.apns);
  return Boolean(info.configured && info.publicKey);
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export async function ensurePushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js");
}

export async function subscribeWebPush(vapidPublicKey: string): Promise<PushSubscription | null> {
  if (!("Notification" in window) || !("PushManager" in window)) {
    throw new Error("此瀏覽器不支援推播");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("尚未允許通知權限");
  }
  const reg = await ensurePushServiceWorker();
  if (!reg) throw new Error("無法註冊背景服務");

  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;

  return reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
  });
}

export async function unsubscribeWebPush(): Promise<boolean> {
  if (isNativePush()) return false;
  if (!("serviceWorker" in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return false;
  await sub.unsubscribe();
  return true;
}

/**
 * 登入後：這台裝置已經有訂閱、也允許通知 → 綁到現在登入的人（同一支手機換人用時，通知跟著人走）
 */
export async function syncWebPushSubscription(): Promise<void> {
  if (isNativePush()) {
    // 允許過通知才同步（不在這裡跳出權限詢問）；裝置碼可能換過，每次登入都重新送一次
    const perm = await (await pushPlugin()).checkPermissions();
    // 自己在「提醒通知」關掉過 → 不自動打開回來（瀏覽器那邊關掉時訂閱也一起取消了，同樣不會回來）
    if (perm.receive === "granted" && !nativePushTurnedOff()) await saveNativeToken();
    return;
  }
  if (!isWebPushSupported() || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration();
  const json = (await reg?.pushManager.getSubscription())?.toJSON();
  if (!json?.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;
  await api.subscribePush({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    userAgent: navigator.userAgent.slice(0, 400),
  });
}

/** 登出前：伺服器不再把這個人的通知送到這台裝置（瀏覽器的訂閱留著，下一個登入的人會接手） */
export async function releaseWebPushSubscription(): Promise<void> {
  if (isNativePush()) {
    const token = storedNativeToken();
    if (token) await api.unsubscribePush("apns:" + token.toLowerCase());
    storeNativeToken(null);
    return;
  }
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await api.unsubscribePush(sub.endpoint);
}

/**
 * 這個瀏覽器能不能收推播（iPhone 需先「加入主畫面」才支援）。iPhone App（新版，有推播外掛）也算。
 * 注意：iPhone App 裡沒有 Notification 物件 → 權限要用 pushPermissionDenied()，不要直接讀 Notification.permission。
 */
export function isWebPushSupported(): boolean {
  if (isNativePush()) return true;
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** 這台裝置是否已經訂閱推播 */
export async function hasWebPushSubscription(): Promise<boolean> {
  if (isNativePush()) {
    const perm = await (await pushPlugin()).checkPermissions();
    return perm.receive === "granted" && Boolean(storedNativeToken());
  }
  if (!isWebPushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return Boolean(await reg?.pushManager.getSubscription());
}

/**
 * 開啟這台裝置的推播：要權限 → 訂閱 → 存到伺服器。
 * 呼叫端再自行更新 notification_settings.web_push
 */
export async function enableWebPush(): Promise<void> {
  if (isNativePush()) return enableNativePush();
  const { configured, publicKey } = await api.getVapidPublicKey();
  if (!configured || !publicKey) throw new Error("伺服器尚未設定推播金鑰");
  const sub = await subscribeWebPush(publicKey);
  if (!sub) throw new Error("訂閱失敗");
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("訂閱資料不完整");
  }
  await api.subscribePush({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    userAgent: navigator.userAgent.slice(0, 400),
  });
}

/** 關掉這台裝置的通知（提醒通知頁的開關）：伺服器不再送，瀏覽器的訂閱也取消 */
export async function disablePush(): Promise<void> {
  if (isNativePush()) {
    setNativePushOff(true);
    const token = storedNativeToken();
    if (token) await api.unsubscribePush("apns:" + token.toLowerCase()).catch(() => undefined);
    storeNativeToken(null);
    return;
  }
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.unsubscribePush(sub.endpoint).catch(() => undefined);
    await unsubscribeWebPush();
  }
}
