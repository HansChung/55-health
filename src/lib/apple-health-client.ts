/**
 * iPhone App「連接 Apple 健康」（瀏覽器端）。
 *
 * 原生外掛 AppleHealth（ios/App/App/AppleHealthPlugin.swift）只讀不寫：血壓、血糖、體重用 HealthKit 的
 * anchored query 拿「上次之後新加進健康的」，步數按天加總、安靜心率按天平均、睡眠回睡著的時段（這裡按晚加總，
 * 用手機當地的日期）。這裡把讀到的送到 POST /api/health-metrics/apple，
 * 伺服器收好了才把新的 anchor 存起來（失敗就下次重讀，伺服器用 HealthKit UUID 去重，不會重複）。
 *
 * 狀態按「這支手機 × 這個帳號」存在 localStorage：同一支手機換人登入，不會把別人的「健康」資料匯進來，
 * 換到的人要自己按一次「連接 Apple 健康」。
 *
 * HealthKit 不會告訴 App 使用者有沒有拒絕讀取（拒絕的話只是讀不到東西），所以畫面只能說
 * 「沒有讀到資料，如果剛剛按了不允許，可以到設定打開」。
 */
import { useEffect, useSyncExternalStore } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { buildAppleDays, type AppleDay } from "@/lib/apple-health";

type AnchorKey = "bloodPressure" | "glucose" | "weight";

interface ReadResult {
  bloodPressure?: unknown[];
  glucose?: unknown[];
  weight?: unknown[];
  steps?: unknown[];
  restingHeartRate?: unknown[];
  sleep?: unknown[];
  anchors?: Partial<Record<AnchorKey, string>>;
  more?: boolean;
}

interface AppleHealthPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  requestAuthorization(): Promise<{ asked: boolean }>;
  read(options: { anchors: Partial<Record<AnchorKey, string>>; stepsDays: number }): Promise<ReadResult>;
}

const AppleHealth = registerPlugin<AppleHealthPlugin>("AppleHealth");

/** 同步完有新資料時發這個事件，畫面收到就重讀 */
export const APPLE_HEALTH_SYNCED_EVENT = "nuannuan:apple-health-synced";

/** App 回到前景時，離上次同步不到這麼久就不再同步 */
const AUTO_SYNC_MIN_GAP_MS = 10 * 60 * 1000;
/** 一次同步最多讀幾輪（每輪每種最多 1000 筆） */
const MAX_ROUNDS = 5;

interface StoredState {
  connected: boolean;
  anchors: Partial<Record<AnchorKey, string>>;
  lastSyncAt?: number;
  /** 第一次同步完成前是 false：步數讀 30 天，之後只讀 7 天 */
  firstDone?: boolean;
}

export interface AppleSyncResult {
  /** 新匯入的血壓／血糖／體重筆數 */
  inserted: number;
  /** 從「健康」讀到的筆數（含已經匯入過的） */
  read: number;
  stepsDays: number;
  /** 讀到的最近一天步數（通常是今天） */
  todaySteps: number | null;
  /** 昨晚睡了幾分鐘（今天醒來那晚）；沒有睡眠資料是 null */
  lastSleepMinutes?: number | null;
}

/** 這支手機的日期（YYYY-MM-DD），跟外掛按天加總用的日曆一樣 */
export function phoneDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}


const storageKey = (userId: string) => `nuannuan_apple_health:${userId}`;

function loadState(userId: string): StoredState | null {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredState;
    return s && typeof s === "object" ? { connected: !!s.connected, anchors: s.anchors ?? {}, lastSyncAt: s.lastSyncAt, firstDone: s.firstDone } : null;
  } catch {
    return null;
  }
}

function saveState(userId: string, state: StoredState) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    /* 存不進去就下次重讀，伺服器會去重 */
  }
}

/** 在 iPhone App 裡、而且 App 有 Apple 健康外掛（舊版 App 沒有 → 畫面不顯示） */
export function hasAppleHealth(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("AppleHealth");
  } catch {
    return false;
  }
}

const noopSubscribe = () => () => {};

/** 畫面用：伺服器和第一次畫都是 false（不會 hydration 對不上），之後才看外掛在不在 */
export function useHasAppleHealth(): boolean {
  return useSyncExternalStore(noopSubscribe, hasAppleHealth, () => false);
}

export function isAppleHealthConnected(userId: string | null | undefined): boolean {
  return !!userId && !!loadState(userId)?.connected;
}

export class AppleHealthError extends Error {
  constructor(message: string, readonly code: "unavailable" | "not_ready" | "failed") {
    super(message);
  }
}

const inFlight = new Map<string, Promise<AppleSyncResult | null>>();

/**
 * 同步一次。force = false（回到前景自動同步）時，10 分鐘內同步過就跳過。
 * 沒連接過回 null；伺服器失敗丟 AppleHealthError（anchor 不前進，下次重讀）。
 */
export function syncAppleHealth(userId: string, opts: { force?: boolean } = {}): Promise<AppleSyncResult | null> {
  const running = inFlight.get(userId);
  if (running) return running;
  const job = doSync(userId, !!opts.force).finally(() => inFlight.delete(userId));
  inFlight.set(userId, job);
  return job;
}

async function doSync(userId: string, force: boolean): Promise<AppleSyncResult | null> {
  if (!hasAppleHealth()) return null;
  const state = loadState(userId);
  if (!state?.connected) return null;
  if (!force && state.lastSyncAt && Date.now() - state.lastSyncAt < AUTO_SYNC_MIN_GAP_MS) return null;

  const total: AppleSyncResult = { inserted: 0, read: 0, stepsDays: 0, todaySteps: null };
  let anchors = { ...state.anchors };
  const stepsDays = state.firstDone ? 7 : 30;
  let days: AppleDay[] = [];
  for (let round = 0; round < MAX_ROUNDS; round++) {
    let data: ReadResult;
    try {
      data = await AppleHealth.read({ anchors, stepsDays });
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      throw new AppleHealthError("讀不到「健康」的資料", code === "UNAVAILABLE" ? "unavailable" : "failed");
    }
    const payload = {
      bloodPressure: data.bloodPressure ?? [],
      glucose: data.glucose ?? [],
      weight: data.weight ?? [],
      // 每天的步數、心率、睡眠只在第一輪送（後面幾輪是同一份）
      days: round === 0 ? (days = buildAppleDays(data, stepsDays, phoneDay)) : [],
    };
    const res = await fetch("/api/health-metrics/apple", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new AppleHealthError(
        res.status === 503 ? "Apple 健康還在準備中，請過幾天再試" : "同步沒有成功，等一下會再試",
        res.status === 503 ? "not_ready" : "failed",
      );
    }
    const body = (await res.json().catch(() => ({}))) as { inserted?: number; stepsDays?: number };
    total.inserted += body.inserted ?? 0;
    total.read += payload.bloodPressure.length + payload.glucose.length + payload.weight.length;
    if (round === 0) {
      total.stepsDays = body.stepsDays ?? 0;
      total.todaySteps = days.find((d) => d.steps != null)?.steps ?? null;
      total.lastSleepMinutes = days.find((d) => d.day === phoneDay(Date.now()))?.sleepMinutes ?? null;
    }
    // 伺服器收好了才往前走
    anchors = { ...anchors, ...(data.anchors ?? {}) };
    saveState(userId, { connected: true, anchors, lastSyncAt: Date.now(), firstDone: true });
    if (!data.more) break;
  }
  if (total.inserted > 0 || total.stepsDays > 0) {
    window.dispatchEvent(new CustomEvent(APPLE_HEALTH_SYNCED_EVENT, { detail: total }));
  }
  return total;
}

/** 按「連接 Apple 健康」：跳出「健康」的授權畫面，然後第一次同步（最多 30 天） */
export async function connectAppleHealth(userId: string): Promise<AppleSyncResult> {
  if (!hasAppleHealth()) throw new AppleHealthError("這支手機不能連接 Apple 健康", "unavailable");
  try {
    await AppleHealth.requestAuthorization();
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    throw new AppleHealthError(code === "UNAVAILABLE" ? "這支手機沒有「健康」App" : "沒有打開「健康」的授權畫面", code === "UNAVAILABLE" ? "unavailable" : "failed");
  }
  const prev = loadState(userId);
  saveState(userId, { connected: true, anchors: prev?.anchors ?? {}, firstDone: prev?.firstDone });
  const result = await syncAppleHealth(userId, { force: true });
  return result ?? { inserted: 0, read: 0, stepsDays: 0, todaySteps: null };
}

/** 取消連接：這支手機不再同步；deleteImported = true 時連已經匯入的也刪掉（手動記的不動） */
export async function disconnectAppleHealth(userId: string, deleteImported: boolean): Promise<void> {
  if (deleteImported) {
    const res = await fetch("/api/health-metrics/apple", { method: "DELETE", credentials: "same-origin" });
    if (!res.ok) throw new AppleHealthError("刪除沒有成功，請再試一次", "failed");
  }
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    /* ignore */
  }
  // 手錶健康事件也是從「健康」讀的：一起停掉
  await import("@/lib/watch-events-client").then((m) => m.disableWatchEvents()).catch(() => undefined);
  window.dispatchEvent(new CustomEvent(APPLE_HEALTH_SYNCED_EVENT, { detail: null }));
}

/** 登入後掛在最外層：App 打開、回到前景時自動同步（有連接的帳號才會動） */
export function useAppleHealthAutoSync(userId: string | null | undefined) {
  useEffect(() => {
    if (!userId || !hasAppleHealth()) return;
    const run = () => {
      if (document.visibilityState !== "visible") return;
      syncAppleHealth(userId).catch((e) => console.warn("[apple-health] 自動同步失敗:", e));
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => document.removeEventListener("visibilitychange", run);
  }, [userId]);
}
