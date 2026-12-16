/**
 * 「連接 Apple 健康」的規則（純函式，伺服器和測試共用）。
 *
 * iPhone App 的原生外掛（ios/App/App/AppleHealthPlugin.swift）從「健康」讀出血壓、血糖、體重和每天步數、安靜心率、睡眠，
 * 網頁把它送到 POST /api/health-metrics/apple；這裡把送來的東西整理成 health_metrics / daily_steps 的列
 * （daily_steps 一天一列：steps、resting_hr、sleep_minutes，三個都可能是 null）。
 * 範圍跟手動記錄的 API 一樣（超出的不收），每筆用 HealthKit 的 UUID 去重（source_id）。
 */

export const APPLE_HEALTH_SOURCE = "apple_health" as const;
export const APPLE_HEALTH_LABEL = "Apple 健康";

/** 一次最多收幾筆（每種）；外掛一次最多讀 1000 筆 */
export const APPLE_IMPORT_MAX_PER_TYPE = 1000;
/** 第一次最多往回匯入幾天（外掛也是 30 天） */
export const APPLE_IMPORT_MAX_DAYS = 30;
/** 匯入的血壓／血糖／體重只有量測時間在這之內才會觸發家人異常通知（舊資料不通知） */
export const IMPORTED_ALERT_MAX_AGE_MS = 48 * 60 * 60 * 1000;
/** 手動記的跟匯入的是同一次量測：同類型、數值一樣、時間差在這之內 → 不再匯入一筆 */
export const MANUAL_DUPLICATE_WINDOW_MS = 15 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface AppleBloodPressureSample { uuid: string; date: string; systolic: number; diastolic: number }
export interface AppleGlucoseSample { uuid: string; date: string; mgdl: number; mealTime?: "before_meal" | "after_meal" | null }
export interface AppleWeightSample { uuid: string; date: string; kg: number }
/** 一天的步數、安靜心率（次／分）、睡眠（分鐘）；沒有的是 null */
export interface AppleDay { day: string; steps: number | null; restingHr: number | null; sleepMinutes: number | null }
/** @deprecated 舊名字 */
export type AppleStepsDay = AppleDay;

export interface AppleHealthPayload {
  bloodPressure?: unknown;
  glucose?: unknown;
  weight?: unknown;
  /** 每天一筆 { day, steps?, restingHr?, sleepMinutes? } */
  days?: unknown;
  /** 舊格式（只有步數）：跟 days 一樣處理 */
  steps?: unknown;
}

/** 寫進 health_metrics 的一列（user_id 由伺服器補） */
export interface ImportedMetricRow {
  metric_type: "weight" | "blood_pressure" | "blood_glucose";
  measured_at: string;
  weight_kg: number | null;
  systolic: number | null;
  diastolic: number | null;
  glucose_mg_dl: number | null;
  glucose_context: "before_meal" | "after_meal" | null;
  source: typeof APPLE_HEALTH_SOURCE;
  source_id: string;
}

export interface NormalizedAppleImport {
  metrics: ImportedMetricRow[];
  days: AppleDay[];
  /** 格式不對、超出範圍、太舊或太新而沒收的筆數 */
  dropped: number;
}

const UUID_RE = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function asArray(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object").slice(0, APPLE_IMPORT_MAX_PER_TYPE) : [];
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** 量測時間：要是合法時間、在 30 天（多留 1 天）內、不能是未來（多留 10 分鐘時鐘誤差） */
function measuredAt(v: unknown, now: number): string | null {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  if (!Number.isFinite(t)) return null;
  if (t < now - (APPLE_IMPORT_MAX_DAYS + 1) * DAY_MS) return null;
  if (t > now + 10 * 60 * 1000) return null;
  return new Date(t).toISOString();
}

function sourceId(v: unknown): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v.toUpperCase() : null;
}

/** 範圍跟手動記錄的 API（/api/health-metrics 的 PostSchema）一樣 */
export function normalizeAppleImport(payload: AppleHealthPayload, now = Date.now()): NormalizedAppleImport {
  const metrics: ImportedMetricRow[] = [];
  const seen = new Set<string>();
  let dropped = 0;

  const push = (row: ImportedMetricRow) => {
    if (seen.has(row.source_id)) { dropped++; return; }
    seen.add(row.source_id);
    metrics.push(row);
  };

  for (const s of asArray(payload.bloodPressure)) {
    const id = sourceId(s.uuid), at = measuredAt(s.date, now);
    const sys = num(s.systolic), dia = num(s.diastolic);
    const systolic = sys == null ? null : Math.round(sys);
    const diastolic = dia == null ? null : Math.round(dia);
    if (!id || !at || systolic == null || diastolic == null || systolic < 50 || systolic > 300 || diastolic < 30 || diastolic > 200) { dropped++; continue; }
    push({ metric_type: "blood_pressure", measured_at: at, systolic, diastolic, weight_kg: null, glucose_mg_dl: null, glucose_context: null, source: APPLE_HEALTH_SOURCE, source_id: id });
  }

  for (const s of asArray(payload.glucose)) {
    const id = sourceId(s.uuid), at = measuredAt(s.date, now);
    const raw = num(s.mgdl);
    const g = raw == null ? null : Math.round(raw);
    if (!id || !at || g == null || g < 20 || g > 800) { dropped++; continue; }
    const ctx = s.mealTime === "before_meal" || s.mealTime === "after_meal" ? s.mealTime : null;
    push({ metric_type: "blood_glucose", measured_at: at, glucose_mg_dl: g, glucose_context: ctx, systolic: null, diastolic: null, weight_kg: null, source: APPLE_HEALTH_SOURCE, source_id: id });
  }

  for (const s of asArray(payload.weight)) {
    const id = sourceId(s.uuid), at = measuredAt(s.date, now);
    const raw = num(s.kg);
    const kg = raw == null ? null : Math.round(raw * 10) / 10;
    if (!id || !at || kg == null || kg < 20 || kg > 300) { dropped++; continue; }
    push({ metric_type: "weight", measured_at: at, weight_kg: kg, systolic: null, diastolic: null, glucose_mg_dl: null, glucose_context: null, source: APPLE_HEALTH_SOURCE, source_id: id });
  }

  const days: AppleDay[] = [];
  const seenDays = new Set<string>();
  const earliest = new Date(now - (APPLE_IMPORT_MAX_DAYS + 1) * DAY_MS).toISOString().slice(0, 10);
  const latest = new Date(now + DAY_MS).toISOString().slice(0, 10);
  const inRange = (v: number | null, lo: number, hi: number) => (v != null && v >= lo && v <= hi ? Math.round(v) : null);
  for (const s of asArray(payload.days ?? payload.steps).slice(0, APPLE_IMPORT_MAX_DAYS + 2)) {
    const day = typeof s.day === "string" && DAY_RE.test(s.day) ? s.day : null;
    const steps = inRange(num(s.steps), 0, 200000);
    const restingHr = inRange(num(s.restingHr), 25, 200);
    const sleepMinutes = inRange(num(s.sleepMinutes), 1, 1440);
    if (!day || day < earliest || day > latest || seenDays.has(day) || (steps == null && restingHr == null && sleepMinutes == null)) { dropped++; continue; }
    seenDays.add(day);
    days.push({ day, steps, restingHr, sleepMinutes });
  }

  return { metrics, days, dropped };
}

/** 既有的手動記錄（比對用的欄位） */
export interface ExistingMetric {
  metric_type: string;
  measured_at: string;
  weight_kg: number | null;
  systolic: number | null;
  diastolic: number | null;
  glucose_mg_dl: number | null;
}

/**
 * 長輩手動在暖暖記了一次、血壓計又把同一次量測寫進「健康」→ 只留手動那筆。
 * 同類型、數值一樣（體重差 ≤ 0.1）、時間差 ≤ 15 分鐘才算同一次。
 */
export function isManualDuplicate(row: ImportedMetricRow, manual: ExistingMetric[]): boolean {
  const t = Date.parse(row.measured_at);
  return manual.some((m) => {
    if (m.metric_type !== row.metric_type) return false;
    if (Math.abs(Date.parse(m.measured_at) - t) > MANUAL_DUPLICATE_WINDOW_MS) return false;
    if (row.metric_type === "blood_pressure") return m.systolic === row.systolic && m.diastolic === row.diastolic;
    if (row.metric_type === "blood_glucose") return m.glucose_mg_dl === row.glucose_mg_dl;
    return m.weight_kg != null && row.weight_kg != null && Math.abs(Number(m.weight_kg) - row.weight_kg) < 0.15; // 小數一位，差 0.1 以內（浮點誤差留餘地）
  });
}

/**
 * 家人異常通知用：這筆讀數能不能拿來警示。
 * 手動記的照舊；從 Apple 健康匯入的只看 48 小時內量的 —— 第一次連接會匯入 30 天的舊資料，
 * 那些不能讓家人一次收到一堆「血壓偏高」。
 */
export function alertableReading(reading: { source?: string | null; measured_at?: string | null }, now = Date.now()): boolean {
  if (reading.source !== APPLE_HEALTH_SOURCE) return true;
  const t = reading.measured_at ? Date.parse(reading.measured_at) : NaN;
  return Number.isFinite(t) && now - t <= IMPORTED_ALERT_MAX_AGE_MS;
}

/** 步數顯示：「8,123」 */
export function formatSteps(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** 睡著的一段（外掛只回睡著的：不含「在床上」「醒著」） */
export interface AppleSleepSpan { start: string; end: string }

/** 睡眠算在「醒來那天」：結束時間加 6 小時再取日期 —— 晚上 11 點半醒一下的那段也算明天早上那晚 */
export const SLEEP_DAY_SHIFT_MS = 6 * 60 * 60 * 1000;

/**
 * 每晚睡了幾分鐘（key = dayOf 給的日期，iPhone 用手機當地的日期）。
 * iPhone 和 Apple Watch 常同時記、分階段（核心／深層／快速動眼）的時段也會重疊 →
 * 先把所有睡著的時段合併，再加總，同一分鐘只算一次。超過 24 小時的不合理資料不收。
 */
export function sleepMinutesByDay(spans: unknown, dayOf: (ms: number) => string): Map<string, number> {
  const list = (Array.isArray(spans) ? spans : [])
    .map((s) => {
      const r = s as { start?: unknown; end?: unknown } | null;
      const a = typeof r?.start === "string" ? Date.parse(r.start) : NaN;
      const b = typeof r?.end === "string" ? Date.parse(r.end) : NaN;
      return [a, b] as [number, number];
    })
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a && b - a <= DAY_MS)
    .sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [a, b] of list) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const out = new Map<string, number>();
  for (const [a, b] of merged) {
    const day = dayOf(b + SLEEP_DAY_SHIFT_MS);
    out.set(day, (out.get(day) ?? 0) + (b - a) / 60000);
  }
  for (const [day, m] of out) out.set(day, Math.min(1440, Math.round(m)));
  return out;
}

/** 「7 小時 10 分」「45 分鐘」 */
export function formatSleep(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} 分鐘`;
  return m === 0 ? `${h} 小時` : `${h} 小時 ${m} 分`;
}

/**
 * 外掛讀到的步數、心率、睡眠 → 一天一筆，新的在前（只留最近 windowDays 天；三個都沒有的天不送）。
 * dayOf = 手機當地的日期（iPhone 外掛按天加總用的日曆）。
 */
export function buildAppleDays(
  data: { steps?: unknown; restingHeartRate?: unknown; sleep?: unknown },
  windowDays: number,
  dayOf: (ms: number) => string,
  now = Date.now(),
): AppleDay[] {
  const keep = new Set<string>();
  for (let i = 0; i < windowDays; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    keep.add(dayOf(d.getTime()));
  }
  const days = new Map<string, AppleDay>();
  const get = (day: string) => {
    let d = days.get(day);
    if (!d) { d = { day, steps: null, restingHr: null, sleepMinutes: null }; days.set(day, d); }
    return d;
  };
  const rows = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object");
  for (const r of rows(data.steps)) {
    if (typeof r.day === "string" && keep.has(r.day) && typeof r.steps === "number") get(r.day).steps = r.steps;
  }
  for (const r of rows(data.restingHeartRate)) {
    if (typeof r.day === "string" && keep.has(r.day) && typeof r.bpm === "number") get(r.day).restingHr = r.bpm;
  }
  for (const [day, minutes] of sleepMinutesByDay(data.sleep, dayOf)) {
    if (keep.has(day) && minutes > 0) get(day).sleepMinutes = minutes;
  }
  return [...days.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}
