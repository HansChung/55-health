// ────────────────────────────────────────────────
// 書本第三部〈躍升〉（KU0800–1010）暖暖優化 V1.1（2026-12-08）：每一頁的「主任務卡」
// 首屏按鈕捲到這張卡；原本版型的欄位留在下面「想多寫再寫」。
// 這裡只有資料型別和純函式（可測試）；畫面在 src/components/chapter-part3-task.tsx。
// 值都存在這台手機的 chapterExtraKey（`t_` 開頭），不上傳、不分享。
// ────────────────────────────────────────────────

export type Part3FieldKind =
  | "text" // 一格字
  | "choice" // 幾個按鈕選一個（單選；再按別的就換掉，預覽只留現在選的）
  | "pending" // 一格字＋「待補查／待確認」標記（暖暖不會自動補）
  | "signoff" // 只能由讀者自己寫（示範不會填、帶入不會填、AI 不會寫）
  | "hats" // 0805 六帽一次一頂，可暫停、下次接著
  | "timeline" // 0903 節點可增加、上下移、時間可留白
  | "sources" // 0906 兩個可回查的日期；不足就顯示「來源缺口」
  | "segments" // 0905 把一句話拆段，每段標事實／感受／猜測／待確認
  | "blocks" // 1009 共編區塊：未回覆／可改／分流／拒絕／撤回
  | "rest"; // 1006 休息留白放最上面，七段可重排，重疊會提醒

export interface Part3Option {
  id: string;
  label: string;
  hint?: string;
  /** 選了之後可以「到這一站」 */
  href?: string;
}

export interface Part3Field {
  id: string;
  kind: Part3FieldKind;
  label: string;
  placeholder?: string;
  /** 可略過 */
  optional?: boolean;
  /** choice */
  options?: Part3Option[];
  /** choice：沒選時預覽顯示的值（例如「未回覆」「待確認」） */
  defaultOption?: string;
  /** choice：換選項時記下「原本」（1002 未知→固定、保留修訂） */
  trackChange?: boolean;
  /** choice：選到這個選項時，預覽加上的提醒（例如 未知 → 待查） */
  optionNotes?: Record<string, string>;
  /** pending：標記的字（預設「待補查」） */
  pendingLabel?: string;
  /** pending：一打開就是待確認（0902 原因） */
  defaultPending?: boolean;
  /** 句架：{欄位 id} 換成讀者寫的字；按「用句架起頭」放進這一格，之後讀者自己改 */
  starter?: string;
  /** 預覽時跟哪一格並排（原文↔改寫） */
  besideOf?: string;
  /** 欄位下面的小提示 */
  help?: string;
  /** 點一下就填入的短句（讀者還是可以改） */
  quickFills?: string[];
  /** 寫到這些詞時溫和提醒（ch9：診斷／分數；用藥／治療） */
  warn?: "judgment" | "medical";
  /** 可以先撤掉、不放進這一頁（0910 個別確認、撤除素材） */
  removable?: boolean;
  /** 「帶入前面幾節寫的」：只填空白的格子 */
  importFrom?: { chapterId: string; keys: string[] }[];
  /** 文字看起來是網址時，給「打開原頁」 */
  linkable?: boolean;
  /** hats／timeline／rest：固定的項目 */
  items?: { id: string; label: string; hint?: string }[];
}

export interface Part3Task {
  /** 卡片名稱，例如「私人決策起點卡」 */
  cardTitle: string;
  /** 卡片最上面一句：這張卡要完成什麼 */
  lead: string;
  /** 本章規則（不推薦商品、不診斷、回官方來源…） */
  rule: string;
  fields: Part3Field[];
  /** 「用示例試做」：只填這裡的值；signoff 不會被填 */
  demo?: { label: string; values: Record<string, string> };
  /** 在卡片旁邊就地讀章首導讀 */
  showGuide?: boolean;
  /** 0810／0910／1010：本人確認後才算私人保存的版本 */
  confirmSave?: boolean;
  /** 預覽時的檢查清單（例如：有寫例外 ✓ 有寫限制 ✓） */
  checklist?: { label: string; fields: string[] }[];
  /** 延伸（工具）上面那一行說明 */
  extensionNote?: string;
}

/** 存在 extras 裡的 key */
export const taskKey = (id: string) => `t_${id}`;
export const PART3_CONFIRMED_AT = "t__confirmed_at";
export const PART3_SNAPSHOT = "t__snapshot";

/** 句架：{id} 換成讀者寫的字；沒寫的留＿＿ */
export function fillStarter(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, id: string) => (values[taskKey(id)] ?? "").trim() || "＿＿");
}

// ── 0805 六帽 ──────────────────────────────────

export const SIX_HATS = [
  { id: "white", label: "白帽｜事實與未知", hint: "現在確定知道什麼？還不知道什麼？" },
  { id: "red", label: "紅帽｜感受", hint: "想到這個選擇，我期待什麼、擔心什麼？" },
  { id: "yellow", label: "黃帽｜可能的價值", hint: "如果做，可能帶來什麼好處？" },
  { id: "black", label: "黑帽｜風險與底線", hint: "可能碰到哪條底線？最不利會怎樣？" },
  { id: "green", label: "綠帽｜替代的路", hint: "除了做或不做，還有沒有別的路？" },
  { id: "blue", label: "藍帽｜下一步", hint: "接下來先做哪一小步？什麼時候重看？" },
] as const;

/** 六帽走到第幾頂（0–5；6＝走完） */
export function hatIndex(values: Record<string, string | undefined>, fieldId: string): number {
  const n = Number(values[`${taskKey(fieldId)}__at`] ?? "0");
  return Number.isInteger(n) && n >= 0 && n <= SIX_HATS.length ? n : 0;
}

// ── 0905 四種訊息 ──────────────────────────────

export const SIGNAL_LABELS = [
  { id: "fact", label: "事實" },
  { id: "feel", label: "感受" },
  { id: "guess", label: "猜測" },
  { id: "check", label: "待確認" },
] as const;
export type SignalId = (typeof SIGNAL_LABELS)[number]["id"];

/** 把一句話依標點拆段（逗號、句號、分號、頓號、問號、驚嘆號、換行） */
export function splitSegments(sentence: string): string[] {
  return sentence
    .split(/[，,。．.；;！!？?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

/** 工具先試標（只是猜，讀者會改）：待確認 > 猜測 > 感受 > 事實 */
export function guessSignal(segment: string): SignalId {
  if (/(要問|問醫生|問問|再查|確認|檢查|不知道|待查|是不是|會不會|嗎)/.test(segment)) return "check";
  if (/(可能|應該|大概|也許|好像|恐怕|我猜|說不定)/.test(segment)) return "guess";
  if (/(覺得|感覺|好累|很累|很煩|擔心|害怕|開心|難過|不安|心情|煩)/.test(segment)) return "feel";
  return "fact";
}

export const segmentKey = (fieldId: string, seg: string) => `${taskKey(fieldId)}__seg:${seg}`;
export const segmentToolKey = (fieldId: string, seg: string) => `${taskKey(fieldId)}__tool:${seg}`;

// ── 0906 來源缺口 ──────────────────────────────

/** 有日期、也寫了在哪裡查得到的來源數；少於 2 就是缺口 */
export function sourceCount(values: Record<string, string | undefined>, fieldId: string, rows: number): number {
  let n = 0;
  for (let i = 0; i < rows; i++) {
    const date = (values[`${taskKey(fieldId)}_${i}_date`] ?? "").trim();
    const where = (values[`${taskKey(fieldId)}_${i}_where`] ?? "").trim();
    if (date && where && !/待補查|待查|不知道/.test(date)) n++;
  }
  return n;
}
export const SOURCE_ROWS = 3;
export function sourceGap(values: Record<string, string | undefined>, fieldId: string): number {
  return Math.max(0, 2 - sourceCount(values, fieldId, SOURCE_ROWS));
}

// ── 1006 休息留白 ──────────────────────────────

/** 「14:00–14:30」「14:00-14:30」「14：00~14：30」→ 分鐘；看不懂回 null */
export function parseTimeRange(text: string): { start: number; end: number } | null {
  const m = text
    .replace(/：/g, ":")
    .match(/(\d{1,2}):(\d{2})\s*[-–—~～至到]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (start >= end || end > 24 * 60) return null;
  return { start, end };
}

export function rangesOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

export function restRange(values: Record<string, string | undefined>, fieldId: string) {
  const s = (values[`${taskKey(fieldId)}_start`] ?? "").trim();
  const e = (values[`${taskKey(fieldId)}_end`] ?? "").trim();
  return s && e ? parseTimeRange(`${s}–${e}`) : null;
}

/** 目前的段落順序（存成 "0,1,2…"；壞掉或缺的補回來） */
export function readOrder(raw: string | undefined, count: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const p of (raw ?? "").split(",")) {
    const n = Number(p);
    if (p !== "" && Number.isInteger(n) && n >= 0 && n < count && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  for (let i = 0; i < count; i++) if (!seen.has(i)) out.push(i);
  return out;
}

export function moveInOrder(order: number[], index: number, delta: -1 | 1): number[] {
  const j = index + delta;
  if (j < 0 || j >= order.length) return order;
  const next = [...order];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

/** 和留白重疊的段（段的時間寫成「13:30–14:15」） */
export function restConflicts(values: Record<string, string | undefined>, field: Part3Field): string[] {
  const rest = restRange(values, field.id);
  if (!rest) return [];
  return (field.items ?? [])
    .filter((it, i) => {
      const r = parseTimeRange(values[`${taskKey(field.id)}_${i}_time`] ?? "");
      return r ? rangesOverlap(r, rest) : false;
    })
    .map((it) => it.label);
}

// ── 1009 共編區塊 ──────────────────────────────

export const BLOCK_STATUSES = ["未回覆", "可改", "分流", "拒絕", "撤回"] as const;
export const BLOCK_MAX = 4;

/** 可以加列的欄位（時間軸節點、來源、共編區塊）現在有幾列 */
export function rowCount(values: Record<string, string | undefined>, fieldId: string, def: number, max: number): number {
  const n = Number(values[`${taskKey(fieldId)}__n`] ?? String(def));
  return Number.isInteger(n) && n >= def && n <= max ? n : def;
}

export function blockCount(values: Record<string, string | undefined>, fieldId: string): number {
  return rowCount(values, fieldId, 1, BLOCK_MAX);
}

/** 換狀態：記下前一個狀態（「分流 → 撤回」），只動這一個區塊 */
export function setBlockStatus(
  values: Record<string, string | undefined>,
  fieldId: string,
  index: number,
  status: string,
): Record<string, string> {
  const k = `${taskKey(fieldId)}_${index}_status`;
  const prev = values[k] || "未回覆";
  if (prev === status) return {};
  const hk = `${taskKey(fieldId)}_${index}_hist`;
  const hist = values[hk] ? `${values[hk]} → ${status}` : `${prev} → ${status}`;
  return { [k]: status, [hk]: hist };
}

export function summarizeBlocks(values: Record<string, string | undefined>, fieldId: string): string {
  const n = blockCount(values, fieldId);
  const lines: string[] = [];
  for (let i = 0; i < n; i++) {
    const name = (values[`${taskKey(fieldId)}_${i}_name`] ?? "").trim();
    if (!name) continue;
    lines.push(`${name}（${values[`${taskKey(fieldId)}_${i}_status`] || "未回覆"}）`);
  }
  return lines.join("；");
}

// ── 0901／0907 溫和提醒 ────────────────────────

/** 判決、分數、診斷的字眼：可觀察問題裡不放這些 */
export function judgmentHits(text: string): string[] {
  const words = ["診斷", "生病", "疾病", "分數", "評分", "變差", "惡化", "一定是", "失智", "退化"];
  return words.filter((w) => text.includes(w));
}

/** 治療、用藥：微調不碰這些，請先問合格專業人員 */
export function medicalHits(text: string): string[] {
  const words = ["藥", "劑量", "停藥", "減藥", "加藥", "治療", "針", "保健食品", "胰島素"];
  return words.filter((w) => text.includes(w));
}

// ── 0810／0910／1010 帶入前面幾節 ─────────────

/** 從另一頁的 extras 讀一個欄位；`@blocks:<id>`、`@rest:<id>` 是摘要 */
export function importedValue(extras: Record<string, string | undefined>, key: string): string {
  if (key.startsWith("@blocks:")) return summarizeBlocks(extras, key.slice(8));
  if (key.startsWith("@rest:")) {
    const id = key.slice(6);
    const s = extras[`${taskKey(id)}_start`] ?? "";
    const e = extras[`${taskKey(id)}_end`] ?? "";
    const how = (extras[`${taskKey(id)}_how`] ?? "").trim();
    return s && e ? `留白 ${s}–${e}${how ? `：${how}` : ""}` : "";
  }
  const v = (extras[taskKey(key)] ?? "").trim();
  if (extras[`${taskKey(key)}__pending`] === "1") return v ? `${v}（待補查）` : "（待補查）";
  return v;
}

/** 這一頁（確認過的版本）的欄位值，用來比對「有改過、還沒確認」 */
export function taskValuesSnapshot(values: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (k.startsWith("t_") && !k.startsWith("t__") && typeof v === "string" && v !== "") out[k] = v;
  }
  return out;
}

/** 「回到我確認過的版本」：要寫回的值（現在有、確認版沒有的清成空白） */
export function restorePatch(current: Record<string, string | undefined>, snapshot: Record<string, string>): Record<string, string> {
  const patch: Record<string, string> = {};
  for (const k of Object.keys(taskValuesSnapshot(current))) if (!(k in snapshot)) patch[k] = "";
  for (const [k, v] of Object.entries(snapshot)) if ((current[k] ?? "") !== v) patch[k] = v;
  return patch;
}

export function readSnapshot(values: Record<string, string | undefined>): Record<string, string> | null {
  try {
    const raw = values[PART3_SNAPSHOT];
    if (!raw) return null;
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object") return null;
    const out: Record<string, string> = {};
    for (const [k, s] of Object.entries(v as Record<string, unknown>)) if (typeof s === "string") out[k] = s;
    return out;
  } catch {
    return null;
  }
}

/** 示範只填這些值：signoff（最後一句、署名）永遠不會被填 */
export function demoPatch(task: Part3Task): Record<string, string> {
  const banned = new Set(task.fields.filter((f) => f.kind === "signoff").map((f) => taskKey(f.id)));
  const patch: Record<string, string> = {};
  for (const [k, v] of Object.entries(task.demo?.values ?? {})) {
    const key = taskKey(k);
    if ([...banned].some((b) => key === b || key.startsWith(`${b}_`))) continue;
    patch[key] = v;
  }
  return patch;
}

/** 帶入前面幾節：只填空白的格子；signoff 不帶 */
export function importPatch(
  task: Part3Task,
  current: Record<string, string | undefined>,
  readExtras: (chapterId: string) => Record<string, string | undefined>,
): Record<string, string> {
  const patch: Record<string, string> = {};
  const cache = new Map<string, Record<string, string | undefined>>();
  for (const f of task.fields) {
    if (!f.importFrom || f.kind === "signoff") continue;
    if ((current[taskKey(f.id)] ?? "").trim()) continue;
    const parts: string[] = [];
    for (const src of f.importFrom) {
      if (!cache.has(src.chapterId)) cache.set(src.chapterId, readExtras(src.chapterId));
      const ex = cache.get(src.chapterId)!;
      for (const k of src.keys) {
        const v = importedValue(ex, k);
        if (v) parts.push(v);
      }
    }
    if (parts.length) patch[taskKey(f.id)] = parts.join("；");
  }
  return patch;
}

export function sameSnapshot(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? "") !== (b[k] ?? "")) return false;
  return true;
}

/** 0810／0910／1010：最後一句與署名都寫了才可以確認 */
export function signoffReady(task: Part3Task, values: Record<string, string | undefined>): boolean {
  const sign = task.fields.filter((f) => f.kind === "signoff");
  return sign.length > 0 && sign.every((f) => (values[taskKey(f.id)] ?? "").trim().length > 0);
}

/** 「把這句話點成光點」：讀者自己寫的最後一句優先（不拿署名），沒有就用前幾格寫的字 */
export function part3SparkLine(task: Part3Task, values: Record<string, string | undefined>): string {
  for (const f of task.fields) {
    if (f.kind !== "signoff" || f.id === "sign") continue;
    const v = (values[taskKey(f.id)] ?? "").trim();
    if (v) return v;
  }
  return task.fields
    .filter((f) => f.kind === "text" || f.kind === "pending")
    .map((f) => (values[taskKey(f.id)] ?? "").trim())
    .filter(Boolean)
    .slice(0, 3)
    .join("｜");
}
