// ────────────────────────────────────────────────
// 每日平安打卡（前後端共用）：長輩每天按一下「我今天很好」
// 設定 notification_settings.daily_checkin = { on, deadline }：
//   到 deadline 點還沒按 → 推播提醒長輩；兩個小時後還沒按 → 通知家人（Vercel 免費方案的排程在那個小時內某個時間跑，隔兩小時才保證至少差一小時）
// 通知過家人之後長輩才按 → 再告訴家人「剛剛報平安了」
// 出門、住院可以「暫停幾天」（pause_until＝暫停的最後一天，台北日期）：這幾天不提醒長輩、不通知家人；
//   暫停和提早恢復都會告訴家人（家人要知道這幾天沒有人在看）。最多 CHECKIN_PAUSE_MAX_DAYS 天，過了自己恢復
// ────────────────────────────────────────────────

/** 可以選的截止時間（台北時間幾點）；每個時間各有兩個排程（提醒長輩、通知家人），見 vercel.json */
export const CHECKIN_DEADLINES = [9, 12, 15, 18] as const;
export type CheckinDeadline = (typeof CHECKIN_DEADLINES)[number];
export const DEFAULT_CHECKIN_DEADLINE: CheckinDeadline = 12;

/** 一次最多暫停幾天（再長就不是「出門幾天」，該把功能關掉） */
export const CHECKIN_PAUSE_MAX_DAYS = 30;
/** 畫面上直接可以按的天數 */
export const CHECKIN_PAUSE_CHOICES = [3, 7, 14] as const;

export interface DailyCheckinSetting {
  on: boolean;
  deadline: CheckinDeadline;
  /** 暫停的最後一天（台北日期 YYYY-MM-DD）；沒有暫停就沒有這一項 */
  pause_until?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** 是真的存在的日期（2026-02-30 不算） */
export function isDay(v: unknown): v is string {
  if (typeof v !== "string" || !DAY.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** 日期加幾天 */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** 「12/5（五）」 */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${"日一二三四五六"[d.getUTCDay()]}）`;
}

export function isCheckinDeadline(v: unknown): v is CheckinDeadline {
  return typeof v === "number" && (CHECKIN_DEADLINES as readonly number[]).includes(v);
}

/** 存在 notification_settings 裡的設定（可能沒有、或格式不對）→ 正規化 */
export function checkinSetting(raw: unknown): DailyCheckinSetting {
  const r = (raw && typeof raw === "object" ? raw : {}) as { on?: unknown; deadline?: unknown; pause_until?: unknown };
  const deadline = typeof r.deadline === "string" ? Number(r.deadline) : r.deadline;
  const setting: DailyCheckinSetting = { on: r.on === true, deadline: isCheckinDeadline(deadline) ? deadline : DEFAULT_CHECKIN_DEADLINE };
  if (isDay(r.pause_until)) setting.pause_until = r.pause_until;
  return setting;
}

/** 台北日期 YYYY-MM-DD */
export function taipeiDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 台北時間幾點幾分 */
export function taipeiClock(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 8 * 3600_000);
  return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function deadlineLabel(h: number): string {
  return h < 12 ? `早上 ${h} 點` : h === 12 ? "中午 12 點" : h < 18 ? `下午 ${h - 12} 點` : `晚上 ${h - 12} 點`;
}

/**
 * 現在是不是暫停中：是的話回暫停的最後一天，不是回 null。
 * 設定是使用者自己存的（個人資料 API 不檢查內容），所以每次用都要驗：
 * 沒開、已經過了、或離今天超過上限（亂填 2099 年）都不算暫停——寧可多提醒，不能讓人永遠沒人看
 */
export function checkinPausedUntil(setting: DailyCheckinSetting, now: Date = new Date()): string | null {
  const until = setting.pause_until;
  if (!setting.on || !until) return null;
  const today = taipeiDay(now);
  if (until < today || until > addDays(today, CHECKIN_PAUSE_MAX_DAYS)) return null;
  return until;
}

/**
 * 「暫停 N 天」暫停到哪一天：N 天是「不用按的日子」。
 * 今天已經報過平安（多半是明天才出門）就從明天算，還沒報就從今天算
 */
export function pauseUntilDay(days: number, checkedToday: boolean, now: Date = new Date()): string {
  const n = Math.min(CHECKIN_PAUSE_MAX_DAYS, Math.max(1, Math.round(days)));
  return addDays(taipeiDay(now), checkedToday ? n : n - 1);
}

/** 要暫停到的那一天可不可以：今天～上限之內的真實日期 */
export function isValidPauseUntil(v: unknown, now: Date = new Date()): v is string {
  if (!isDay(v)) return false;
  const today = taipeiDay(now);
  return v >= today && v <= addDays(today, CHECKIN_PAUSE_MAX_DAYS);
}

/** 今天的狀態：done＝報過了；paused＝暫停中（今天不用報）；waiting＝還沒到時間；late＝過了時間還沒報（有開通知才會 late） */
export function checkinState(setting: DailyCheckinSetting, checkedAt: string | null, now: Date = new Date()): "done" | "paused" | "waiting" | "late" {
  if (checkedAt) return "done";
  if (!setting.on) return "waiting";
  if (checkinPausedUntil(setting, now)) return "paused";
  const hour = new Date(now.getTime() + 8 * 3600_000).getUTCHours();
  return hour >= setting.deadline ? "late" : "waiting";
}

/** iPhone App 通知上的「👋 報平安」按鈕（ios/App/Shared/NuanNotifications.swift 登記同名的類別；手錶也有） */
export const CHECKIN_PUSH_CATEGORY = "NUAN_CHECKIN";

export function checkinReminderPush(): { title: string; body: string; category: string } {
  return { title: "👋 今天還沒報平安喔", body: "打開暖暖按一下「我今天很好」，讓家人放心", category: CHECKIN_PUSH_CATEGORY };
}

export function checkinFamilyAlertPush(opts: { elderName: string; deadline: number }): { title: string; body: string } {
  return {
    title: `${opts.elderName}今天還沒報平安`,
    body: `已經過了${deadlineLabel(opts.deadline)}還沒按「我今天很好」，打個電話問候一下吧`,
  };
}

export function checkinFamilyRelievedPush(opts: { elderName: string; checkedAt: string }): { title: string; body: string } {
  return { title: `✅ ${opts.elderName}報平安了`, body: `${taipeiClock(opts.checkedAt)} 按了「我今天很好」，可以放心了` };
}

/** 長輩暫停報平安 → 告訴家人（這幾天沒報不會通知，家人要自己留意） */
export function checkinFamilyPausedPush(opts: { elderName: string; until: string }): { title: string; body: string } {
  return {
    title: `⏸️ ${opts.elderName}暫停報平安到 ${dayLabel(opts.until)}`,
    body: `這幾天沒報平安不會通知你，${dayLabel(addDays(opts.until, 1))}起恢復。想知道近況可以直接打電話`,
  };
}

/** 長輩提早恢復 → 告訴家人 */
export function checkinFamilyResumedPush(opts: { elderName: string; deadline: number }): { title: string; body: string } {
  return { title: `▶️ ${opts.elderName}恢復報平安了`, body: `從今天起，過了${deadlineLabel(opts.deadline)}沒按「我今天很好」會再通知你` };
}

/**
 * 排程這一輪要管誰：截止時間是這個時段的人裡，暫停中的（出門、住院）跳過，其他的才看有沒有報平安。
 * 回 due＝要管的人，paused＝因為暫停跳過幾位
 */
export function splitCheckinSlot<T extends { notification_settings: Record<string, unknown> | null }>(
  profiles: T[],
  slot: CheckinDeadline,
  now: Date = new Date(),
): { due: T[]; paused: number } {
  const due: T[] = [];
  let paused = 0;
  for (const p of profiles) {
    const setting = checkinSetting(p.notification_settings?.daily_checkin);
    if (!setting.on || setting.deadline !== slot) continue;
    if (checkinPausedUntil(setting, now)) paused++;
    else due.push(p);
  }
  return { due, paused };
}

/** 排程網址的參數：step=remind（提醒長輩）／alert（通知家人），slot＝截止時間 */
export function parseCheckinCronParams(step: string | null, slot: string | null): { step: "remind" | "alert"; slot: CheckinDeadline } | null {
  const n = Number(slot);
  if ((step !== "remind" && step !== "alert") || !isCheckinDeadline(n)) return null;
  return { step, slot: n };
}
