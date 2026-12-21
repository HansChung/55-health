/**
 * iPhone App 的「用 LINE 登入」「用 Apple 登入」（瀏覽器端）。
 *
 * 原生外掛 NativeAuth（ios/App/App/NativeAuthPlugin.swift）拿到 LINE／Apple 的 ID token，
 * 這裡把它送到伺服器；伺服器驗過之後把登入 cookie 寫進這個 WebView，所以登入狀態留在 App 裡。
 * 舊版 App 沒有這個外掛：hasNativeAuth() 是 false，畫面就不顯示這兩個按鈕（只留 Email）。
 */
import { useSyncExternalStore } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";

interface NativeAuthPlugin {
  lineLogin(options: { channelId: string; nonce: string; email: boolean }): Promise<{ idToken: string }>;
  appleSignIn(options: { nonce: string }): Promise<{
    identityToken: string;
    authorizationCode?: string;
    givenName?: string;
    familyName?: string;
  }>;
}

const NativeAuth = registerPlugin<NativeAuthPlugin>("NativeAuth");

export type NativeLoginMode = "login" | "link";

export type NativeLoginResult =
  | { ok: true; isNew: boolean }
  | { ok: false; cancelled: boolean; message: string; code?: string };

/** 在 iPhone App 裡、而且 App 有原生登入外掛 */
export function hasNativeAuth(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("NativeAuth");
  } catch {
    return false;
  }
}

const noop = () => () => {};

/** React 元件用：伺服器端和第一次 hydrate 時是 false */
export function useHasNativeAuth(): boolean {
  return useSyncExternalStore(noop, hasNativeAuth, () => false);
}

function isCancel(e: unknown): boolean {
  return (e as { code?: string } | null)?.code === "CANCELLED";
}

async function postJson(url: string, body: unknown): Promise<NativeLoginResult> {
  const res = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as { ok?: boolean; isNew?: boolean; error?: string; message?: string } | null;
  if (res?.ok && data?.ok) return { ok: true, isNew: Boolean(data.isNew) };
  return { ok: false, cancelled: false, code: data?.error, message: data?.message || "網路不穩，請再試一次。" };
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { credentials: "same-origin" }).catch(() => null);
  if (!res?.ok) return null;
  return (await res.json().catch(() => null)) as T | null;
}

/** LINE 官方 SDK：有裝 LINE 就跳到 LINE App 按同意，再回到暖暖 */
export async function nativeLineLogin(mode: NativeLoginMode): Promise<NativeLoginResult> {
  const setup = await getJson<{ channelId: string; nonce: string; email: boolean }>("/api/auth/line/native");
  if (!setup?.channelId || !setup.nonce) return { ok: false, cancelled: false, message: "LINE 登入暫時不能用，請改用 Email 登入。" };
  let idToken: string;
  try {
    ({ idToken } = await NativeAuth.lineLogin({ channelId: setup.channelId, nonce: setup.nonce, email: Boolean(setup.email) }));
  } catch (e) {
    if (isCancel(e)) return { ok: false, cancelled: true, message: "" };
    return { ok: false, cancelled: false, message: "LINE 登入沒有成功，請再試一次，或改用 Email 登入。" };
  }
  return postJson("/api/auth/line/native", { idToken, mode });
}

/** 系統內建的 Sign in with Apple（Face ID／密碼） */
export async function nativeAppleLogin(mode: NativeLoginMode): Promise<NativeLoginResult> {
  const setup = await getJson<{ nonce: string }>("/api/auth/apple/native");
  if (!setup?.nonce) return { ok: false, cancelled: false, message: "Apple 登入暫時不能用，請改用 Email 登入。" };
  let result: Awaited<ReturnType<NativeAuthPlugin["appleSignIn"]>>;
  try {
    result = await NativeAuth.appleSignIn({ nonce: setup.nonce });
  } catch (e) {
    if (isCancel(e)) return { ok: false, cancelled: true, message: "" };
    return { ok: false, cancelled: false, message: "Apple 登入沒有成功，請再試一次，或改用 Email 登入。" };
  }
  return postJson("/api/auth/apple/native", { ...result, mode });
}
