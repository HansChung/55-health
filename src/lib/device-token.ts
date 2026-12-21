// ────────────────────────────────────────────────
// 裝置權杖（iPhone 小工具、Siri、之後的 Apple Watch）：純函式，伺服器和測試共用
//
// 小工具和 Siri 不在 App 的網頁裡，拿不到 Supabase 的登入狀態；也不能把 refresh token 交給它們——
// refresh token 每次用都會換新，兩邊一起用會撞到「Already Used」，Supabase 就把整個登入撤銷，長輩被登出。
// 所以另外發一個只能「讀今天摘要、報平安、標記吃藥」的權杖：伺服器只存雜湊，90 天沒用失效，可以撤銷。
// ────────────────────────────────────────────────

import { createHash, randomBytes } from "node:crypto";
import { getPendingMedicationReminders } from "@/lib/medication-utils";
import { appointmentPlace, appointmentTimeLabel, taipeiDate, type ClinicAppointment } from "@/lib/clinic-appointments";
import type { ProfileMedication } from "@/lib/api-client";

export type DeviceKind = "iphone" | "watch";
export const DEVICE_KINDS: DeviceKind[] = ["iphone", "watch"];

/** 多久沒用就失效 */
export const DEVICE_TOKEN_IDLE_DAYS = 90;
/** 一個人最多同時幾個有效的權杖（再發新的就把最舊的撤銷） */
export const DEVICE_TOKENS_MAX_ACTIVE = 10;
/** last_used_at 最多多久更新一次（不用每次請求都寫資料庫） */
export const DEVICE_TOKEN_TOUCH_MS = 60 * 60 * 1000;
/** 摘要最多帶幾個還沒吃的藥（小工具只顯示 2 個，Siri 讓人選的時候用全部） */
export const SUMMARY_MEDICINES_MAX = 10;

const PREFIX = "nd1_";

export function generateDeviceToken(): string {
  return PREFIX + randomBytes(32).toString("base64url");
}

export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Authorization: Bearer nd1_… → 權杖；格式不對就是 null */
export function bearerDeviceToken(header: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? "");
  if (!m) return null;
  const token = m[1];
  return token.startsWith(PREFIX) && /^[A-Za-z0-9_-]{40,80}$/.test(token.slice(PREFIX.length)) ? token : null;
}

/** 權杖還能不能用：沒撤銷、最後一次用在 90 天內 */
export function deviceTokenActive(row: { revoked_at: string | null; last_used_at: string }, now = new Date()): boolean {
  if (row.revoked_at) return false;
  const last = new Date(row.last_used_at).getTime();
  return Number.isFinite(last) && now.getTime() - last < DEVICE_TOKEN_IDLE_DAYS * 86_400_000;
}

export function shouldTouch(lastUsedAt: string, now = new Date()): boolean {
  const last = new Date(lastUsedAt).getTime();
  return !Number.isFinite(last) || now.getTime() - last >= DEVICE_TOKEN_TOUCH_MS;
}

/** 「我的 → 已連結的裝置」顯示的名字 */
export function normalizeDeviceLabel(raw: unknown, kind: DeviceKind): string {
  const text = typeof raw === "string" ? raw.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) : "";
  return text || (kind === "watch" ? "Apple Watch" : "iPhone 小工具");
}

export function deviceKindLabel(kind: DeviceKind): string {
  return kind === "watch" ? "手錶" : "主畫面小工具、Siri";
}

// ── 今天的摘要（小工具、Siri、手錶都讀這一份） ──

export interface SummaryMedicine {
  name: string;
  added_at: string | null;
  /** 提醒時間 HH:MM */
  time: string;
  dose: string | null;
  /** 時間到了（台北時間現在已經過了這個時間） */
  due: boolean;
}

export interface SummaryAppointment {
  kind: "visit" | "refill";
  date: string;
  /** 「今天」「明天」 */
  day: string;
  /** 「上午 9:30」，沒填是 null */
  time: string | null;
  /** 「台大醫院 心臟科」或「領慢箋藥」 */
  place: string;
}

export interface DeviceSummary {
  v: 1;
  /** 台北日期 */
  day: string;
  generatedAt: string;
  checkin: { checkedAt: string | null };
  medicines: { pending: SummaryMedicine[]; pendingCount: number; totalToday: number };
  appointment: SummaryAppointment | null;
}

/** 台北現在幾點幾分（HH:MM） */
export function taipeiHhmm(now = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
}

export function buildDeviceSummary(input: {
  checkedAt: string | null;
  medications: ProfileMedication[];
  appointments: ClinicAppointment[];
  now?: Date;
}): DeviceSummary {
  const now = input.now ?? new Date();
  const today = taipeiDate(now);
  const tomorrow = taipeiDate(now, 1);
  const hhmm = taipeiHhmm(now);
  const meds = Array.isArray(input.medications) ? input.medications : [];
  const pending = getPendingMedicationReminders(meds, now);
  const totalToday = meds
    .filter((m) => m.reminder_enabled !== false)
    .reduce((n, m) => n + (m.reminder_times ?? []).length, 0);
  const appt = input.appointments.find((a) => a.appt_date === today || a.appt_date === tomorrow) ?? null;
  return {
    v: 1,
    day: today,
    generatedAt: now.toISOString(),
    checkin: { checkedAt: input.checkedAt },
    medicines: {
      pending: pending.slice(0, SUMMARY_MEDICINES_MAX).map(({ med, time }) => ({
        name: med.name,
        added_at: med.added_at ?? null,
        time,
        dose: med.dose?.trim() || null,
        due: time <= hhmm,
      })),
      pendingCount: pending.length,
      totalToday,
    },
    appointment: appt
      ? {
          kind: appt.kind,
          date: appt.appt_date,
          day: appt.appt_date === today ? "今天" : "明天",
          time: appt.appt_time ? appointmentTimeLabel(appt.appt_time) : null,
          place: appointmentPlace(appt),
        }
      : null,
  };
}
