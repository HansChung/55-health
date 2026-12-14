/**
 * 「連接 Apple 健康」的規則（純函式，伺服器和測試共用）。
 *
 * iPhone App 的原生外掛（ios/App/App/AppleHealthPlugin.swift）從「健康」讀出血壓、血糖、體重和每天步數，
 * 網頁把它送到 POST /api/health-metrics/apple；這裡把送來的東西整理成 health_metrics / daily_steps 的列。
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
export interface AppleStepsDay { day: string; steps: number }

export interface AppleHealthPayload {
  bloodPressure?: unknown;
  glucose?: unknown;
  weight?: unknown;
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
  steps: AppleStepsDay[];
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

  const steps: AppleStepsDay[] = [];
  const days = new Set<string>();
  const earliest = new Date(now - (APPLE_IMPORT_MAX_DAYS + 1) * DAY_MS).toISOString().slice(0, 10);
  const latest = new Date(now + DAY_MS).toISOString().slice(0, 10);
  for (const s of asArray(payload.steps).slice(0, APPLE_IMPORT_MAX_DAYS + 2)) {
    const day = typeof s.day === "string" && DAY_RE.test(s.day) ? s.day : null;
    const n = num(s.steps);
    if (!day || day < earliest || day > latest || days.has(day) || n == null || n < 0 || n > 200000) { dropped++; continue; }
    days.add(day);
    steps.push({ day, steps: Math.round(n) });
  }

  return { metrics, steps, dropped };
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
