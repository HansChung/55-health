/** 瀏覽器端：註冊 SW + 訂閱／取消 Web Push；iPhone App 改走 native.ts（最下面的 *Push 函式會自己選） */

import { api } from "@/lib/api-client";
import {
  disableNativePush,
  enableNativePush,
  hasNativePush,
  isNativePushAvailable,
  nativePushPermission,
  releaseNativePush,
  syncNativePush,
} from "./native";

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
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await api.unsubscribePush(sub.endpoint);
}

/** 這個瀏覽器能不能收推播（iPhone 需先「加入主畫面」才支援） */
export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** 這台裝置是否已經訂閱推播 */
export async function hasWebPushSubscription(): Promise<boolean> {
  if (!isWebPushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  return Boolean(await reg?.pushManager.getSubscription());
}

/**
 * 開啟這台裝置的推播：要權限 → 訂閱 → 存到伺服器。
 * 呼叫端再自行更新 notification_settings.web_push
 */
export async function enableWebPush(): Promise<void> {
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

// ────────────────────────────────────────────────
// 不管是網頁還是 iPhone App 都用下面這幾個：
// 網頁、Android App → 網頁推播（上面）；iPhone App → Apple 推播（native.ts）
// ────────────────────────────────────────────────

/** 這台裝置收得到通知嗎（網頁推播，或 iPhone App 裡的 Apple 推播） */
export function isPushSupported(): boolean {
  return isNativePushAvailable() || isWebPushSupported();
}

/** 不支援、或這台已經拒絕通知 → true（就不要再問了） */
export async function pushUnavailable(): Promise<boolean> {
  if (isNativePushAvailable()) {
    try {
      return (await nativePushPermission()) === "denied";
    } catch {
      return true;
    }
  }
  if (!isWebPushSupported()) return true;
  return Notification.permission === "denied";
}

/** 伺服器有沒有設好這台裝置用的那一種推播（網頁：VAPID；iPhone：APNs） */
export async function pushServerReady(): Promise<boolean> {
  if (isNativePushAvailable()) return (await api.nativePushStatus()).configured;
  const { configured, publicKey } = await api.getVapidPublicKey();
  return Boolean(configured && publicKey);
}

/** 可以提供「開啟通知」嗎：裝置支援、沒被拒絕、伺服器也設好了 */
export async function canOfferPush(): Promise<boolean> {
  if (await pushUnavailable()) return false;
  return pushServerReady();
}

export async function hasPushSubscription(): Promise<boolean> {
  return isNativePushAvailable() ? hasNativePush() : hasWebPushSubscription();
}

/** 開啟這台裝置的通知（要權限、存到伺服器）；呼叫端再自行更新 notification_settings.web_push */
export async function enablePush(): Promise<void> {
  return isNativePushAvailable() ? enableNativePush() : enableWebPush();
}

/** 關掉這台裝置的通知：伺服器那筆刪掉，網頁的訂閱也取消 */
export async function disablePush(): Promise<void> {
  if (isNativePushAvailable()) return disableNativePush();
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.unsubscribePush(sub.endpoint).catch(() => undefined);
    await unsubscribeWebPush();
  }
}

/** 登入後：這台裝置已經允許通知 → 綁到現在登入的人 */
export async function syncPushSubscription(): Promise<void> {
  return isNativePushAvailable() ? syncNativePush() : syncWebPushSubscription();
}

/** 登出前：伺服器不再把這個人的通知送到這台裝置 */
export async function releasePushSubscription(): Promise<void> {
  return isNativePushAvailable() ? releaseNativePush() : releaseWebPushSubscription();
}
