/**
 * 手錶健康事件通知家人（規則都在這裡，純函式，有測試）。
 *
 * Apple Watch 記到的「跌倒」「心跳太快／太慢」「心律不規則」會寫進 iPhone 的「健康」App。iPhone 的暖暖用
 * HealthKit 背景傳送讀到後（ios/App/App/HealthEvents.swift），用這支 iPhone 的裝置權杖送到
 * POST /api/device/health-events；伺服器存一筆（watch_health_events，同一筆 HealthKit 資料只存一次），
 * 24 小時內的新事件推給「長輩同意的家人」：family_links.permissions.watch = true **而且** permissions.alerts 沒關。
 *
 * 文字只說「手錶記錄到…」和時間，不診斷；跌倒的通知提醒這不是緊急求救（Apple 自己的跌倒偵測會打 119）。
 * 只有 iPhone 讀，手錶不讀（手錶的權杖送來會被拒絕）。
 */

export type WatchEventKind = "fall" | "high_heart_rate" | "low_heart_rate" | "irregular_rhythm";

export const WATCH_EVENT_KINDS: WatchEventKind[] = ["fall", "high_heart_rate", "low_heart_rate", "irregular_rhythm"];

/** 比這更舊的事件只記錄、不通知（第一次打開、手機很久沒解鎖時會一次讀到很多舊的） */
export const WATCH_EVENT_FRESH_MS = 24 * 60 * 60 * 1000;
/** 比這更舊的不收 */
export const WATCH_EVENT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** 手機時間快一點也收 */
const FUTURE_SLACK_MS = 10 * 60 * 1000;
/** 一次最多收幾筆 */
export const WATCH_EVENTS_MAX_PER_REQUEST = 50;
/** 伺服器保留幾天（每天的 cleanup-uploads 排程刪掉更舊的） */
export const WATCH_EVENT_KEEP_DAYS = 90;

export interface WatchEvent {
  /** HealthKit 樣本的 UUID（去重用） */
  uuid: string;
  kind: WatchEventKind;
  occurredAt: string;
  /** 心跳事件的門檻（每分鐘幾下），手錶有記才有 */
  thresholdBpm?: number;
}

const UUID_RE = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

/** 把 iPhone 送來的事件整理乾淨；格式不對、太舊、未來的都丟掉 */
export function normalizeWatchEvents(body: unknown, now = new Date()): { events: WatchEvent[]; dropped: number } {
  const raw = (body && typeof body === "object" ? (body as { events?: unknown }).events : null) ?? [];
  if (!Array.isArray(raw)) return { events: [], dropped: 0 };
  const seen = new Set<string>();
  const events: WatchEvent[] = [];
  let dropped = 0;
  for (const item of raw.slice(0, WATCH_EVENTS_MAX_PER_REQUEST)) {
    const e = (item ?? {}) as Record<string, unknown>;
    const uuid = typeof e.uuid === "string" ? e.uuid.trim() : "";
    const kind = e.kind as WatchEventKind;
    const at = typeof e.at === "string" ? Date.parse(e.at) : NaN;
    if (
      !UUID_RE.test(uuid) ||
      !WATCH_EVENT_KINDS.includes(kind) ||
      !Number.isFinite(at) ||
      at > now.getTime() + FUTURE_SLACK_MS ||
      now.getTime() - at > WATCH_EVENT_MAX_AGE_MS ||
      seen.has(uuid.toUpperCase())
    ) {
      dropped += 1;
      continue;
    }
    seen.add(uuid.toUpperCase());
    const ev: WatchEvent = { uuid: uuid.toUpperCase(), kind, occurredAt: new Date(at).toISOString() };
    const threshold = Number(e.thresholdBpm);
    if ((kind === "high_heart_rate" || kind === "low_heart_rate") && Number.isFinite(threshold) && threshold >= 20 && threshold <= 250) {
      ev.thresholdBpm = Math.round(threshold);
    }
    events.push(ev);
  }
  dropped += Math.max(0, raw.length - WATCH_EVENTS_MAX_PER_REQUEST);
  return { events, dropped };
}

export function isFreshWatchEvent(occurredAt: string, now = new Date()): boolean {
  const t = Date.parse(occurredAt);
  return Number.isFinite(t) && now.getTime() - t <= WATCH_EVENT_FRESH_MS;
}

interface LinkLike {
  family_user_id: string | null;
  status?: string;
  permissions: Record<string, boolean | undefined> | null;
}

/** 要通知誰：已連結、長輩打開了「手錶健康通知」、而且「健康警示」沒關（沒設定＝開） */
export function watchEventTargets(links: LinkLike[]): string[] {
  const out = new Set<string>();
  for (const l of links) {
    if (!l.family_user_id || (l.status && l.status !== "accepted")) continue;
    if (!familySeesWatchEvents(l.permissions)) continue;
    out.add(l.family_user_id);
  }
  return [...out];
}

/** 台北時間「今天下午 3:05」「昨天晚上 11:40」「12/14 上午 9:00」 */
export function taipeiWhen(iso: string, now = new Date()): string {
  const t = new Date(iso);
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", ...opts }).format(d);
  const day = fmt(t, { year: "numeric", month: "2-digit", day: "2-digit" });
  const today = fmt(now, { year: "numeric", month: "2-digit", day: "2-digit" });
  const yesterday = fmt(new Date(now.getTime() - 24 * 3600 * 1000), { year: "numeric", month: "2-digit", day: "2-digit" });
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(t);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  const period = h < 5 ? "凌晨" : h < 12 ? "上午" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const clock = `${period} ${h12}:${m}`;
  if (day === today) return `今天${clock}`;
  if (day === yesterday) return `昨天${clock}`;
  const [, mm, dd] = day.split("-");
  return `${Number(mm)}/${Number(dd)} ${clock}`;
}

/** 家人狀況顯示最近幾天的手錶紀錄 */
export const WATCH_EVENT_SHOW_DAYS = 14;

/** 家人狀況、通知用的白話名稱（不嚇人、不診斷） */
export const WATCH_EVENT_LABEL: Record<WatchEventKind, { emoji: string; label: string }> = {
  fall: { emoji: "🧍", label: "手錶偵測到一次跌倒" },
  high_heart_rate: { emoji: "💓", label: "沒在活動時心跳比較快" },
  low_heart_rate: { emoji: "💗", label: "心跳比較慢" },
  irregular_rhythm: { emoji: "❤️", label: "手錶發出心律不規則的通知" },
};

/** 一筆紀錄的白話說明（家人狀況用）：「沒在活動時心跳比較快（超過每分鐘 120 下）」 */
export function watchEventDescription(e: Pick<WatchEvent, "kind" | "thresholdBpm">): string {
  const base = WATCH_EVENT_LABEL[e.kind].label;
  if (e.kind === "high_heart_rate" && e.thresholdBpm) return `${base}（超過每分鐘 ${e.thresholdBpm} 下）`;
  if (e.kind === "low_heart_rate" && e.thresholdBpm) return `${base}（低於每分鐘 ${e.thresholdBpm} 下）`;
  return base;
}

/** 家人看得到、收得到：watch 打開、健康警示沒關 */
export function familySeesWatchEvents(permissions: Record<string, boolean | undefined> | null | undefined): boolean {
  return permissions?.watch === true && permissions?.alerts !== false;
}

const KIND_ORDER: Record<WatchEventKind, number> = { fall: 0, irregular_rhythm: 1, high_heart_rate: 2, low_heart_rate: 3 };

const CALL = "可以打個電話關心一下。";

/**
 * 給家人的通知（一次上傳的新事件合成一則）：最需要注意的那種放標題，其他的算筆數。
 * 白話、不嚇人、不診斷；跌倒的註明不是緊急求救。tag 用種類，同一種的新通知會蓋掉舊的。
 */
export function watchEventPush(elderName: string, events: WatchEvent[], now = new Date()): { title: string; body: string; tag: string } | null {
  if (events.length === 0) return null;
  const sorted = [...events].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  const main = sorted[0];
  const when = taipeiWhen(main.occurredAt, now);
  const name = elderName.trim() || "家人";
  let title: string;
  let body: string;
  switch (main.kind) {
    case "fall":
      title = `${name}的手錶記錄到一次跌倒`;
      body = `${when}，手錶偵測到跌倒，${CALL}（這不是緊急求救；真的緊急請打 119）`;
      break;
    case "irregular_rhythm":
      title = `${name}的手錶記錄到心律不規則`;
      body = `${when}，手錶發出心律不規則的通知，${CALL}手錶的通知不是診斷，有需要可以陪他找醫生聊聊。`;
      break;
    case "high_heart_rate":
      title = `${name}的手錶記錄到心跳比較快`;
      body = `${when}，沒在活動時心跳${main.thresholdBpm ? `超過每分鐘 ${main.thresholdBpm} 下` : "比較快"}，${CALL}`;
      break;
    case "low_heart_rate":
      title = `${name}的手錶記錄到心跳比較慢`;
      body = `${when}，心跳${main.thresholdBpm ? `低於每分鐘 ${main.thresholdBpm} 下` : "比較慢"}，${CALL}`;
      break;
  }
  const others = sorted.length - 1;
  if (others > 0) body += `（另外還有 ${others} 筆手錶紀錄，在「家人狀況」看得到）`;
  return { title, body, tag: `watch-health-${main.kind}` };
}
