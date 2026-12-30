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

/** 取消同意還沒存到伺服器（存檔失敗）：在存成功之前，伺服器上舊的「已同意」不算數 */
const withdrawKey = (id: string) => `nuannuan_ai_consent_withdraw:${id}`;
function pendingWithdraw(id: string): boolean {
  try {
    return localStorage.getItem(withdrawKey(id)) === "1";
  } catch {
    return false;
  }
}
function setPendingWithdraw(id: string, on: boolean) {
  try {
    if (on) localStorage.setItem(withdrawKey(id), "1");
    else localStorage.removeItem(withdrawKey(id));
  } catch {}
}

/** 有人告訴過我們現在是誰登入（page.tsx）。沒有的頁面（分享頁…）要自己去問伺服器 */
let synced = false;

/**
 * 登入的人或個人資料變了就呼叫。setting：undefined＝個人資料還沒載入（先用這台裝置記的），
 * 其他＝profiles.notification_settings.ai_consent（沒有就是 null）
 */
export function syncAiConsent(userId: string | null, setting: unknown) {
  synced = true;
  if (userId !== uid) {
    uid = userId;
    agreed = null;
    if (asking) {
      asking.resolve(false);
      asking = null;
    }
  }
  if (!userId) agreed = null;
  else if (pendingWithdraw(userId)) {
    // 上次取消同意沒存成功：照使用者最後的意思（不同意），並再存一次
    agreed = false;
    if (setting !== undefined && hasAiConsent(setting)) void save(false);
    else if (setting !== undefined) setPendingWithdraw(userId, false);
  } else if (setting === undefined) agreed = agreed ?? readCache(userId);
  else {
    agreed = hasAiConsent(setting);
    writeCache(userId, agreed);
  }
  emit();
}

/** 沒有掛 page.tsx 的頁面：問伺服器現在是誰、同意過沒。沒登入 → uid 維持 null */
async function loadFromServer(): Promise<void> {
  try {
    const res = await fetch("/api/profile", { credentials: "include" });
    if (res.status === 401) return syncAiConsent(null, null);
    if (!res.ok) return;
    const data = (await res.json()) as { profile?: { id?: string; notification_settings?: { ai_consent?: unknown } | null } | null };
    const id = data.profile?.id;
    if (typeof id === "string") syncAiConsent(id, data.profile?.notification_settings?.ai_consent ?? null);
  } catch (e) {
    console.warn("[ai-consent] load failed:", e);
  }
}

async function patchConsent(value: boolean): Promise<boolean> {
  // 409＝同時有別的設定在存（伺服器用 updated_at 樂觀鎖）→ 再試
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notification_settings: { ai_consent: aiConsentSetting(value) } }),
      });
      if (res.ok) return true;
      if (res.status === 401) return false;
    } catch (e) {
      console.warn("[ai-consent] save failed:", e);
    }
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  return false;
}

async function save(value: boolean): Promise<void> {
  const id = uid;
  agreed = value;
  if (id) {
    writeCache(id, value);
    // 取消同意：先記在這台裝置，存成功才拿掉（存失敗時，伺服器上舊的「已同意」不能把它蓋回去）
    setPendingWithdraw(id, !value);
  }
  emit();
  const ok = await patchConsent(value);
  if (ok && id && !value) setPendingWithdraw(id, false);
}

function confirmText(): string {
  const c = AI_CONSENT_COPY;
  return [c.title, "", c.intro, "", `${c.sentTitle}：${c.sent.join("、")}。`, `${c.whoTitle}：${c.who}`, `${c.neverTitle}：${c.never}`, c.purpose, "", "按「確定」＝同意。"].join("\n");
}

/** 同意了才回 true。silent＝自動載入的東西（首頁 AI 建議）：沒同意就不問、直接回 false */
export async function ensureAiConsent(opts: { silent?: boolean } = {}): Promise<boolean> {
  if (typeof window === "undefined") return true;
  // 這一頁沒有人告訴我們是誰登入（分享頁、故事書…）：先問伺服器，不能當成沒登入就放行
  if (!synced) await loadFromServer();
  // 問不到（斷線、伺服器錯誤）：不知道同意過沒，不送
  if (!synced) return false;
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
