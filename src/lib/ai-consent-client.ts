"use client";

// 使用 AI 功能前的同意：瀏覽器這一側。
// api-client 的 apiFetch 在送出「會把資料交給 AI」的請求前呼叫 ensureAiConsent()；
// 還沒同意就請 <AiConsentSheet>（page.tsx 掛著）問，沒有掛的頁面用 window.confirm。
import { useSyncExternalStore } from "react";
import { AI_CONSENT_COPY, aiConsentSetting, hasAiConsent } from "./ai-consent";

type Ask = { mode: "ask" | "manage"; resolve: (agreed: boolean) => void };

let uid: string | null = null;
/** null＝還不知道（個人資料還沒載入、這台裝置也沒記過） */
let agreed: boolean | null = null;
let asking: Ask | null = null;
let hosts = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const cacheKey = (id: string) => `nuannuan_ai_consent:${id}`;
function readCache(id: string): boolean | null {
  try {
    const v = localStorage.getItem(cacheKey(id));
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
}
function writeCache(id: string, value: boolean) {
  try {
    localStorage.setItem(cacheKey(id), value ? "1" : "0");
  } catch {}
}

/**
 * 登入的人或個人資料變了就呼叫。setting：undefined＝個人資料還沒載入（先用這台裝置記的），
 * 其他＝profiles.notification_settings.ai_consent（沒有就是 null）
 */
export function syncAiConsent(userId: string | null, setting: unknown) {
  if (userId !== uid) {
    uid = userId;
    agreed = null;
    if (asking) {
      asking.resolve(false);
      asking = null;
    }
  }
  if (!userId) agreed = null;
  else if (setting === undefined) agreed = agreed ?? readCache(userId);
  else {
    agreed = hasAiConsent(setting);
    writeCache(userId, agreed);
  }
  emit();
}

async function save(value: boolean): Promise<void> {
  const id = uid;
  agreed = value;
  if (id) writeCache(id, value);
  emit();
  try {
    await fetch("/api/profile", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notification_settings: { ai_consent: aiConsentSetting(value) } }),
    });
  } catch (e) {
    console.warn("[ai-consent] save failed:", e);
  }
}

function confirmText(): string {
  const c = AI_CONSENT_COPY;
  return [c.title, "", c.intro, "", `${c.sentTitle}：${c.sent.join("、")}。`, `${c.whoTitle}：${c.who}`, `${c.neverTitle}：${c.never}`, c.purpose, "", "按「確定」＝同意。"].join("\n");
}

/** 同意了才回 true。silent＝自動載入的東西（首頁 AI 建議）：沒同意就不問、直接回 false */
export async function ensureAiConsent(opts: { silent?: boolean } = {}): Promise<boolean> {
  if (typeof window === "undefined") return true;
  // 沒登入：API 自己會回 401，不用問
  if (!uid) return true;
  if (agreed) return true;
  if (opts.silent) return false;
  if (asking) return new Promise((resolve) => {
    const prev = asking!.resolve;
    asking!.resolve = (v) => { prev(v); resolve(v); };
  });
  if (hosts === 0) {
    const ok = window.confirm(confirmText());
    if (ok) await save(true);
    return ok;
  }
  return new Promise<boolean>((resolve) => {
    asking = { mode: "ask", resolve };
    emit();
  });
}

/** 我的 → AI 功能的資料：看說明、同意或取消同意 */
export function openAiConsentManager() {
  if (asking) return;
  asking = { mode: "manage", resolve: () => {} };
  emit();
}

/** 畫面按了按鈕。value：true 同意、false 取消同意／先不要、null 只是關掉 */
export async function answerAiConsent(value: boolean | null) {
  const current = asking;
  asking = null;
  emit();
  if (!current) return;
  if (value === true) await save(true);
  else if (value === false && current.mode === "manage") await save(false);
  current.resolve(value === true);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

let snapshot: { mode: "ask" | "manage" | null; agreed: boolean } = { mode: null, agreed: false };
function getSnapshot() {
  const mode = asking?.mode ?? null;
  const a = agreed === true;
  if (snapshot.mode !== mode || snapshot.agreed !== a) snapshot = { mode, agreed: a };
  return snapshot;
}
const serverSnapshot = { mode: null, agreed: false } as const;

/** 給 <AiConsentSheet> 和「我的」那一列用 */
export function useAiConsentState() {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
}

/** <AiConsentSheet> 掛上／拿掉時呼叫（有掛才用畫面問，沒有就用 confirm） */
export function registerAiConsentHost(): () => void {
  hosts += 1;
  return () => {
    hosts -= 1;
  };
}
