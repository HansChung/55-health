/**
 * iPhone App 的吃藥提醒（本機通知，伺服器不發吃藥推播）。
 *
 * 這裡只算「接下來要在哪些時間響」，原生外掛（ios/App/App/NuanRemindersPlugin.swift）照這張單子
 * 把舊的全部換掉。每則通知有「已吃」按鈕（打 /api/device/medications/take，跟 App 的「已吃」同一套），
 * iPhone 鎖著時會出現在 Apple Watch 上。
 *
 * - 時間一律是台北時間（跟 taken_times、伺服器的「今天」一樣）。
 * - 今天已經吃過的那一次、已經過了的時間不排；關掉提醒（reminder_enabled === false）的藥不排。
 * - iOS 一個 App 最多 64 個待發的本機通知：最多排 7 天、60 則，越近的越先。
 *   長輩一週都沒打開 App 的話提醒會停（打開 App、在小工具或通知上按「已吃」都會重排）。
 */
import type { ProfileMedication } from "./api-client";
import { isDoseTaken, taipeiDayOf } from "./medication-utils";

export const REMINDER_DAYS = 7;
export const REMINDER_MAX = 60;

export interface PlannedReminder {
  /** 通知的識別碼：同一天、同一次、同一顆藥永遠一樣（原生按「已吃」後用它取消那一則） */
  id: string;
  /** 台北日期 YYYY-MM-DD */
  day: string;
  /** HH:MM（台北） */
  time: string;
  /** 響的時間（ISO，UTC） */
  fireAt: string;
  name: string;
  added_at: string | null;
  dose: string | null;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 跟原生 MedicationReminderID 一樣的規則：nuan.med.<日期>.<時間>.<藥名＋加入時間的編碼> */
export function reminderId(day: string, time: string, name: string, addedAt: string | null | undefined): string {
  return `nuan.med.${day}.${time}.${medicineKey(name, addedAt)}`;
}

/** 藥名＋加入時間 → 只有英數字的短碼（FNV-1a 32 bit；UTF-8 位元組，Swift 那邊算出來一樣） */
export function medicineKey(name: string, addedAt: string | null | undefined): string {
  const bytes = new TextEncoder().encode(`${name}|${addedAt ?? ""}`);
  let h = 0x811c9dc5;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** 台北某一天的 HH:MM → 那一刻的 Date */
function taipeiMoment(day: string, time: string): Date {
  return new Date(`${day}T${time}:00+08:00`);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function planMedicationReminders(medications: ProfileMedication[] | null | undefined, now = new Date()): PlannedReminder[] {
  const today = taipeiDayOf(now);
  const out: PlannedReminder[] = [];
  for (const med of medications ?? []) {
    if (!med?.name || med.reminder_enabled === false) continue;
    const times = Array.from(new Set((med.reminder_times ?? []).filter((t) => HHMM.test(t)))).sort();
    for (let i = 0; i < REMINDER_DAYS; i++) {
      const day = addDays(today, i);
      for (const time of times) {
        const at = taipeiMoment(day, time);
        if (at.getTime() <= now.getTime()) continue;
        if (i === 0 && isDoseTaken(med, time, now)) continue;
        out.push({
          id: reminderId(day, time, med.name, med.added_at),
          day,
          time,
          fireAt: at.toISOString(),
          name: med.name,
          added_at: med.added_at ?? null,
          dose: med.dose?.trim() || null,
        });
      }
    }
  }
  out.sort((a, b) => a.fireAt.localeCompare(b.fireAt) || a.name.localeCompare(b.name));
  return out.slice(0, REMINDER_MAX);
}
