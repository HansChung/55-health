/**
 * iPhone App 的通知（Apple 推播）：瀏覽器端。
 *
 * App 是 WKWebView 外殼，沒有網頁推播；改用 Capacitor 的 PushNotifications 外掛跟 Apple 要 device token，
 * 存到伺服器（/api/push/native），伺服器發通知時直接送 Apple（src/lib/push/apns.ts）。
 * 這支檔案只在 iPhone App 裡會真的動到外掛；網頁版、Android App 一律走 client.ts 的網頁推播。
 */
import { Capacitor } from "@capacitor/core";
import { PushNotifications, type ActionPerformed } from "@capacitor/push-notifications";
import { api } from "@/lib/api-client";

const TOKEN_KEY = "nuannuan_apns_token";
const REGISTER_TIMEOUT_MS = 15_000;

/** 在 iPhone App 裡、外掛也在（舊版 App 沒有外掛 → false，照舊不顯示通知選項） */
export function isNativePushAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === "ios" &&
      Capacitor.isPluginAvailable("PushNotifications")
    );
  } catch {
    return false;
  }
}

function storedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* 私密模式之類：下次重新拿 */
  }
}

export async function nativePushPermission(): Promise<"granted" | "denied" | "prompt"> {
  const { receive } = await PushNotifications.checkPermissions();
  if (receive === "granted") return "granted";
  if (receive === "denied") return "denied";
  return "prompt";
}

/** 跟 Apple 拿 device token（register() 之後由 registration 事件送回來） */
async function fetchToken(): Promise<string> {
  let cleanup: () => void = () => undefined;
  const result = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("跟 Apple 要通知權限等太久了，請再試一次")), REGISTER_TIMEOUT_MS);
    const handles = Promise.all([
      PushNotifications.addListener("registration", ({ value }) => {
        clearTimeout(timer);
        resolve(value.toLowerCase());
      }),
      PushNotifications.addListener("registrationError", ({ error }) => {
        clearTimeout(timer);
        reject(new Error(error ? `開啟通知沒成功（${error}）` : "開啟通知沒成功，請再試一次"));
      }),
    ]);
    cleanup = () => {
      clearTimeout(timer);
      void handles.then((hs) => hs.forEach((h) => void h.remove()));
    };
    handles.then(() => PushNotifications.register()).catch((e) => {
      clearTimeout(timer);
      reject(e instanceof Error ? e : new Error("開啟通知沒成功，請再試一次"));
    });
  });
  try {
    return await result;
  } finally {
    cleanup();
  }
}

/** 要權限 → 拿 token → 存到伺服器（綁到現在登入的人） */
export async function enableNativePush(): Promise<void> {
  const { configured } = await api.nativePushStatus();
  if (!configured) throw new Error("通知功能還在準備中，請過幾天再試");
  let permission = await nativePushPermission();
  if (permission === "prompt") {
    const { receive } = await PushNotifications.requestPermissions();
    permission = receive === "granted" ? "granted" : "denied";
  }
  if (permission !== "granted") {
    throw new Error("還沒允許通知：請到 iPhone 的「設定 → 暖暖 → 通知」打開「允許通知」");
  }
  const token = await fetchToken();
  await api.registerNativePush(token);
  storeToken(token);
}

/**
 * 登入後：這台開過通知（存過 token）、也還允許 → 重新拿一次 token（Apple 偶爾會換）並綁到現在登入的人。
 * 在「提醒通知」關掉的（disableNativePush 清掉了 token）不會被偷偷打開。
 */
export async function syncNativePush(): Promise<void> {
  if (!storedToken() || (await nativePushPermission()) !== "granted") return;
  const token = await fetchToken();
  await api.registerNativePush(token);
  storeToken(token);
}

/** 這台 iPhone 有沒有開通知（允許了、也存過 token） */
export async function hasNativePush(): Promise<boolean> {
  return Boolean(storedToken()) && (await nativePushPermission()) === "granted";
}

/**
 * 登出前：伺服器不再把這個人的通知送到這台。本機的 token 留著，下一個登入的人會接手（跟網頁推播一樣）
 */
export async function releaseNativePush(): Promise<void> {
  const token = storedToken();
  if (token) await api.unregisterNativePush(token);
}

/** 在「提醒通知」關掉這台的通知：伺服器那筆刪掉、本機也忘掉（iPhone 的權限留著，再打開不用再問） */
export async function disableNativePush(): Promise<void> {
  await releaseNativePush();
  storeToken(null);
}

/** 通知裡的網址只接受站內路徑（/?open=…），其他一律開首頁 */
export function notificationPath(data: unknown): string {
  const url = (data as { url?: unknown } | null)?.url;
  if (typeof url !== "string") return "/";
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    if (typeof window !== "undefined" && parsed.origin === window.location.origin) {
      return parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    /* 不是網址 */
  }
  return "/";
}

let tapListenerAdded = false;

/**
 * 按了通知 → 打開通知裡的網址（例如 /?open=birthdays）。
 * App 被通知叫醒時，外掛會把這個事件留著，等這裡掛上監聽才送出，所以冷啟動也接得到。
 */
export function listenForNotificationTaps(): void {
  if (tapListenerAdded || !isNativePushAvailable()) return;
  tapListenerAdded = true;
  void PushNotifications.addListener("pushNotificationActionPerformed", (action: ActionPerformed) => {
    const path = notificationPath(action.notification?.data);
    const here = window.location.pathname + window.location.search;
    if (path !== here) window.location.assign(path);
  });
}
