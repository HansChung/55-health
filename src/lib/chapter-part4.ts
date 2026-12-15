// ────────────────────────────────────────────────
// 書本第四部〈圓夢〉（KU1100–1110、1200–1210）的「本頁練習卡」
// 依《SMART55 第四部暖暖優化工程 V1.1（2026-12-08）》：首屏按鈕直接捲到這張卡，
// 讀者在這一頁就能完成紙本主任務（單選、三色核對、本人核可、狀態可改可撤、五項核對、錄音回聽…）。
// 值存在這台手機（localStorage chapterExtraKey，跟第二部的 extraFields 同一個 key）；
// 分享／權限只「記在卡上」當草案，本頁不傳送、不建立連結、不改任何權限。
// 這個檔案只放資料和純函式（有測試）；畫面在 src/components/chapter-part4-practice.tsx。
// ────────────────────────────────────────────────

export interface P4Option {
  id: string;
  label: string;
  /** 選項下面的小字（例如完成門檻） */
  hint?: string;
}

export interface P4TextField {
  kind: "text";
  id: string;
  label: string;
  placeholder?: string;
  optional?: boolean;
  rows?: number;
  /** 一打開就有的字（讀者清空就是空的） */
  defaultValue?: string;
  hint?: string;
  /** 位置只寫簡稱：寫到門牌時提醒 */
  noAddress?: boolean;
  /** date＝日期選擇 */
  inputType?: "date";
  /** 只有某個選項被選時才出現 */
  showIf?: { id: string; equals: string[] };
  /** 只是工作欄位，卡片上不另外列（例如核心句的三段：卡片只放本人核可過的那句） */
  cardHidden?: boolean;
}

export interface P4ChoiceField {
  kind: "choice";
  id: string;
  label: string;
  options: P4Option[];
  optional?: boolean;
  hint?: string;
  /** 記下改動紀錄（畫面上看得到「之前選過…」，卡片只顯示現在的選擇） */
  log?: boolean;
  /** 卡片上畫成一條線上的一個點（1205 成長位置） */
  scale?: boolean;
}

export type P4MarkColor = "red" | "yellow" | "green";

export interface P4Mark {
  id: string;
  color: P4MarkColor;
  /** 一定有文字標籤，不只靠顏色（例如「紅｜要查證」） */
  tag: string;
  placeholder: string;
  /** 狀態（第一個是預設），例如 待查／已查證 */
  states?: P4Option[];
}

export interface P4MarksField {
  kind: "marks";
  id: string;
  label: string;
  marks: P4Mark[];
}

export interface P4ChecksField {
  kind: "checks";
  id: string;
  label: string;
  items: P4Option[];
}

export interface P4ApproveField {
  kind: "approve";
  id: string;
  label: string;
  /** {欄位 id} 換成讀者寫的字 */
  compose: string;
  /** 合成需要哪些欄位都寫了才能按 */
  needs: string[];
  confirmLabel: string;
  /** 「先不核可」：保留草案 */
  notYetLabel?: string;
  hint?: string;
  /** 卡片上的標題 */
  cardLabel: string;
  /** 卡片上還沒按確認時顯示的字 */
  pendingText: string;
}

export interface P4ComposeField {
  kind: "compose";
  id: string;
  label: string;
  compose: string;
  cardLabel: string;
}

export interface P4RecordField {
  kind: "record";
  id: string;
  label: string;
  /** 錄到幾秒自動停 */
  maxSeconds: number;
  /** 建議長度 */
  targetSeconds: number;
  /** 錄之前先看的提示 */
  prompts: string[];
}

export interface P4ImportField {
  kind: "import";
  id: string;
  label: string;
  fromChapter: string;
  /** 這一頁的欄位 ← 那一頁的欄位 */
  map: Record<string, string>;
}

export interface P4InfoField {
  kind: "info";
  id: string;
  text: string;
}

export type P4Field =
  | P4TextField
  | P4ChoiceField
  | P4MarksField
  | P4ChecksField
  | P4ApproveField
  | P4ComposeField
  | P4RecordField
  | P4ImportField
  | P4InfoField;

export interface P4Link {
  href: string;
  label: string;
}

export interface Part4Practice {
  chapterId: string;
  /** 卡片名稱 */
  cardTitle: string;
  /** 卡片最上面的一句（主任務） */
  task: string;
  fields: P4Field[];
  /** 寫了這些就算完成 */
  requiredIds: string[];
  /** 完成時顯示的一句 */
  doneText: string;
  /** 卡片底下固定的說明（例如「沒有傳送」） */
  cardNotes?: string[];
  /** 「用示例試試」 */
  demo: { label: string; values: Record<string, string> };
  /** 卡片做完之後的「延伸」（原本的工具；不是第一步） */
  extend?: P4Link[];
  /** 依某個選項給不同的延伸（1106 作品形式） */
  extendByChoice?: { field: string; map: Record<string, P4Link> };
  /** 登入後可私人保存到暖暖（只存卡片文字） */
  cloud?: boolean;
}

// ── 小工具 ──────────────────────────────────

/** 讀者寫的值；沒動過就用預設值（清空就是空的） */
export function p4Value(field: P4Field, values: Record<string, string>): string {
  const v = values[field.id];
  if (v !== undefined) return v;
  return field.kind === "text" ? field.defaultValue ?? "" : "";
}

function valueOf(spec: Part4Practice, id: string, values: Record<string, string>): string {
  const f = spec.fields.find((x) => x.id === id);
  if (!f) return values[id] ?? "";
  if (f.kind === "choice") {
    const opt = f.options.find((o) => o.id === values[id]);
    return opt?.label ?? "";
  }
  if (f.kind === "approve") return values[id] ?? "";
  return p4Value(f, values);
}

/** {id} 換成讀者寫的字（選項換成選項文字）；沒寫的換成＿＿ */
export function composeText(spec: Part4Practice, template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, id: string) => valueOf(spec, id, values).trim() || "＿＿");
}

export function fieldVisible(field: P4Field, values: Record<string, string>): boolean {
  if (field.kind !== "text" || !field.showIf) return true;
  return field.showIf.equals.includes(values[field.showIf.id] ?? "");
}

/** 寫到門牌號碼（位置請用簡稱） */
export function looksLikeAddress(text: string): boolean {
  return /\d+\s*(號|巷|弄|樓)|[路街]\s*\d|\d+\s*段/.test(text);
}

/** 錄音長度：2 分 58 秒 */
export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m} 分 ${r} 秒` : `${r} 秒`;
}

/** 單選的改動紀錄（存成 JSON 字串在 `${id}_log`） */
export interface P4LogEntry {
  at: string;
  label: string;
}

export function readLog(values: Record<string, string>, id: string): P4LogEntry[] {
  try {
    const arr = JSON.parse(values[`${id}_log`] ?? "[]") as unknown;
    return Array.isArray(arr)
      ? arr.filter((e): e is P4LogEntry => !!e && typeof (e as P4LogEntry).label === "string")
      : [];
  } catch {
    return [];
  }
}

/** 加一筆改動紀錄（最多留 8 筆） */
export function appendLog(values: Record<string, string>, id: string, label: string, at: Date = new Date()): string {
  const prev = readLog(values, id);
  const stamp = at.toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  return JSON.stringify([...prev, { at: stamp, label }].slice(-8));
}

/** 核可狀態：approved＝現在的字就是核可過的那版；changed＝核可後又改了；notyet＝本人選擇先不核可；none */
export function approveState(spec: Part4Practice, field: P4ApproveField, values: Record<string, string>):
  "approved" | "changed" | "notyet" | "none" {
  const approved = values[field.id] ?? "";
  if (values[`${field.id}_state`] === "notyet" && !approved) return "notyet";
  if (!approved) return "none";
  return approved === composeText(spec, field.compose, values) ? "approved" : "changed";
}

export function approveReady(field: P4ApproveField, values: Record<string, string>, spec: Part4Practice): boolean {
  return field.needs.every((id) => valueOf(spec, id, values).trim() !== "");
}

export function checksDone(field: P4ChecksField, values: Record<string, string>): number {
  return field.items.filter((it) => values[`${field.id}_${it.id}`] === "done").length;
}

function requiredDone(spec: Part4Practice, id: string, values: Record<string, string>): boolean {
  const f = spec.fields.find((x) => x.id === id);
  if (!f) return false;
  if (f.kind === "approve") return !!values[id] && approveState(spec, f, values) !== "none";
  if (f.kind === "record") return Number(values[`${id}_kept`] ?? 0) > 0;
  if (f.kind === "marks") return f.marks.every((m) => (values[`${id}_${m.id}`] ?? "").trim() !== "");
  if (f.kind === "checks") return f.items.every((it) => !!values[`${id}_${it.id}`]);
  return valueOf(spec, id, values).trim() !== "";
}

/** 還沒完成的必填（畫面上「還差：…」） */
export function part4Missing(spec: Part4Practice, values: Record<string, string>): string[] {
  return spec.requiredIds
    .filter((id) => !requiredDone(spec, id, values))
    .map((id) => {
      const f = spec.fields.find((x) => x.id === id);
      const label = f && "label" in f ? f.label : id;
      return label.replace(/^[①-⑩]\s*/, "").replace(/（.*?）/g, "").trim();
    });
}

/** 必填都寫了 → 完成 */
export function isPart4Complete(spec: Part4Practice, values: Record<string, string>): boolean {
  return part4Missing(spec, values).length === 0;
}

export interface P4CardRow {
  label: string;
  value: string;
  /** 三色、核可、待補的提示 */
  tone?: P4MarkColor | "pending" | "ok";
  /** 1205：第幾個位置（0 起）與總數 */
  scale?: { index: number; total: number; labels: string[] };
}

const EMPTY = "＿＿＿＿";

/** 卡片（畫面預覽＝列印卡）上的每一列：單選只顯示現在的選擇；核可稿只顯示本人核可過的版本 */
export function part4CardRows(spec: Part4Practice, values: Record<string, string>): P4CardRow[] {
  const rows: P4CardRow[] = [];
  for (const f of spec.fields) {
    if (!fieldVisible(f, values)) continue;
    switch (f.kind) {
      case "text": {
        if (f.cardHidden) break;
        const v = p4Value(f, values).trim();
        if (!v && f.optional) break;
        rows.push({ label: f.label, value: v || EMPTY });
        break;
      }
      case "choice": {
        const opt = f.options.find((o) => o.id === values[f.id]);
        if (!opt && f.optional) break;
        if (f.scale) {
          rows.push({
            label: f.label,
            value: opt ? opt.label : EMPTY,
            scale: opt ? { index: f.options.indexOf(opt), total: f.options.length, labels: f.options.map((o) => o.label) } : undefined,
          });
        } else {
          rows.push({ label: f.label, value: opt ? (opt.hint ? `${opt.label}（${opt.hint}）` : opt.label) : EMPTY });
        }
        break;
      }
      case "marks":
        for (const m of f.marks) {
          const text = (values[`${f.id}_${m.id}`] ?? "").trim();
          const st = m.states?.find((s) => s.id === values[`${f.id}_${m.id}_state`]) ?? m.states?.[0];
          rows.push({ label: m.tag, value: (text || EMPTY) + (st ? `（${st.label}）` : ""), tone: m.color });
        }
        break;
      case "checks": {
        for (const it of f.items) {
          const s = values[`${f.id}_${it.id}`];
          rows.push({ label: it.label, value: s === "done" ? "✓ 完成" : s === "todo" ? "待補" : "還沒標", tone: s === "done" ? "ok" : "pending" });
        }
        const todo = f.items.filter((it) => values[`${f.id}_${it.id}`] !== "done").map((it) => it.label);
        rows.push({ label: f.label, value: `完成 ${checksDone(f, values)}／${f.items.length}${todo.length ? `；待補：${todo.join("、")}` : "；全部完成"}` });
        break;
      }
      case "approve": {
        const st = approveState(spec, f, values);
        const approved = (values[f.id] ?? "").trim();
        if (approved) {
          rows.push({ label: f.cardLabel, value: approved, tone: st === "approved" ? "ok" : "pending" });
          if (st === "changed") rows.push({ label: "提醒", value: "上面有新的修改還沒確認；卡片仍顯示上次確認的版本。", tone: "pending" });
        } else {
          rows.push({ label: f.cardLabel, value: st === "notyet" ? "本人選擇先不核可（草案保留中）" : f.pendingText, tone: "pending" });
        }
        break;
      }
      case "compose":
        rows.push({ label: f.cardLabel, value: composeText(spec, f.compose, values) });
        break;
      case "record": {
        const kept = Number(values[`${f.id}_kept`] ?? 0);
        rows.push({
          label: f.label,
          value: kept > 0 ? `已留下一份本人原聲（${formatSeconds(kept)}，只在這台手機）` : "還沒留下錄音",
          tone: kept > 0 ? "ok" : "pending",
        });
        break;
      }
      default:
        break;
    }
  }
  return rows;
}

/** 點成光點用的一句（核可稿／合成句優先） */
export function part4SparkLine(spec: Part4Practice, values: Record<string, string>): string {
  for (const f of spec.fields) {
    if (f.kind === "approve" && (values[f.id] ?? "").trim()) return values[f.id].trim();
    if (f.kind === "compose") {
      const t = composeText(spec, f.compose, values);
      if (!t.includes("＿＿")) return t;
    }
  }
  return spec.requiredIds.map((id) => valueOf(spec, id, values).trim()).filter(Boolean).join("｜");
}

/** 延伸（卡片之後才出現的原本工具） */
export function part4Extensions(spec: Part4Practice, values: Record<string, string>): P4Link[] {
  const out = [...(spec.extend ?? [])];
  if (spec.extendByChoice) {
    const link = spec.extendByChoice.map[values[spec.extendByChoice.field] ?? ""];
    if (link) out.unshift(link);
  }
  return out;
}

// ── 共用選項 ─────────────────────────────────

export const SMART_DIRECTIONS: P4Option[] = [
  { id: "S", label: "S 社交與分享" },
  { id: "M", label: "M 意義" },
  { id: "A", label: "A 自主" },
  { id: "R", label: "R 韌性" },
  { id: "T", label: "T 信任與科技" },
];

/** 1101 主題界線：三種都算完成 */
export const BOUNDARY_OPTIONS: P4Option[] = [
  { id: "keep", label: "想留下", hint: "願意慢慢整理成作品" },
  { id: "private", label: "只供珍藏", hint: "只給自己，不做成公開稿" },
  { id: "pause", label: "暫時不碰", hint: "先放著，之後想碰再回來" },
];

/** 1106 作品形式：四選一，附完成門檻 */
export const FORM_OPTIONS: P4Option[] = [
  { id: "card", label: "故事卡", hint: "一張照片＋一段一百字" },
  { id: "booklet", label: "圖文小冊", hint: "四頁：封面＋三頁圖文" },
  { id: "audio", label: "聲音故事", hint: "三分鐘的本人錄音" },
  { id: "video", label: "微影音", hint: "六十秒、三到五張照片" },
];

/** 1108 一位人物的呈現狀態（可改、可撤回） */
export const PERSON_STATES: P4Option[] = [
  { id: "ok", label: "可呈現", hint: "對方同意照現在的寫法" },
  { id: "adjust", label: "調整後呈現", hint: "改稱呼、拿掉照片或某一句" },
  { id: "pending", label: "待確認", hint: "還沒問到，先留在私人版" },
  { id: "withdraw", label: "不使用或撤回", hint: "這個人先不出現在作品裡" },
];

/** 1110 作品分享護照：四種距離 */
export const PASSPORT_DISTANCES: P4Option[] = [
  { id: "self", label: "只給自己", hint: "先珍藏，這也是完整的作品" },
  { id: "family", label: "家人或指定對象", hint: "只給寫下名字的人" },
  { id: "community", label: "受邀社群", hint: "例如同學會、讀書會" },
  { id: "public", label: "公開世界", hint: "任何人都可能看到" },
];

/** 1207 五種距離 */
export const FIVE_DISTANCES: P4Option[] = [
  { id: "D1", label: "D1 只給自己", hint: "私人主檔，誰都看不到" },
  { id: "D2", label: "D2 親近家人", hint: "幾位家人" },
  { id: "D3", label: "D3 同行夥伴", hint: "一起學、一起走的人" },
  { id: "D4", label: "D4 社區舞台", hint: "社區、課堂、小型發表" },
  { id: "D5", label: "D5 公共世界", hint: "網路上任何人" },
];

/** 1205 成長位置（不是分數） */
export const GROWTH_POSITIONS: P4Option[] = [
  { id: "start", label: "起步" },
  { id: "forming", label: "正在形成" },
  { id: "using", label: "已能運用" },
  { id: "leading", label: "願意帶人" },
];

const STORY_EXT: P4Link = { href: "/?open=stories&from=chapter{id}", label: "到「我的故事集」說給暖暖聽" };
const link = (l: P4Link, id: string): P4Link => ({ ...l, href: l.href.replace("{id}", id) });

// ── 22 頁 ────────────────────────────────────

const P4_LIST: Part4Practice[] = [
  {
    chapterId: "1100",
    cardTitle: "作品意向卡",
    task: "選一段最想留下的生命經驗，記下願意從哪裡開始。",
    fields: [
      { kind: "text", id: "exp", label: "① 一段最想留下的經驗", placeholder: "例如：外婆那只裝滷蛋的老瓷碗，每年過年才拿出來…", rows: 3 },
      {
        kind: "choice", id: "startAt", label: "② 願意從哪裡開始說", optional: true, hint: "選一個就好，可以改選",
        options: [
          { id: "thing", label: "從一件東西說起" },
          { id: "person", label: "從一個人說起" },
          { id: "day", label: "從那一天說起" },
          { id: "words", label: "從一句話說起" },
        ],
      },
      { kind: "info", id: "noUpload", text: "不用上傳照片或素材，只寫一段就能完成。想用說的，可以用下面的「延伸」到故事集錄給暖暖聽（選填）。完成後，往下聽章首導讀、寫一句回望。" },
    ],
    requiredIds: ["exp"],
    doneText: "私人意向卡完成了，只存在這台手機。",
    cardNotes: ["這是私人意向，不會傳給任何人。"],
    demo: { label: "老物件", values: { exp: "外婆那只裝滷蛋的老瓷碗，每年過年才拿出來，她說「慢慢燉才入味」。", startAt: "thing" } },
    extend: [link(STORY_EXT, "1100"), { href: "/?open=stories&audio=1&from=chapter1100", label: "用說的：到故事集錄一段（選填）" }],
  },
  {
    chapterId: "1101",
    cardTitle: "主題與界線卡",
    task: "替一個故事選定目前的界線：想留下、只供珍藏，或暫時不碰。",
    fields: [
      { kind: "text", id: "topic", label: "① 這個故事（一句話就好）", placeholder: "例如：第一次搬家那天的選擇" },
      { kind: "choice", id: "boundary", label: "② 現在的界線（三選一，都算完成）", options: BOUNDARY_OPTIONS, log: true, hint: "改選會換掉原本的選擇；之後隨時可以回來改" },
    ],
    requiredIds: ["topic", "boundary"],
    doneText: "界線記好了。這只是現在的決定，之後可以改。",
    cardNotes: ["本頁不會產生公開稿，也不會把題材傳出去。"],
    demo: { label: "搬家那天", values: { topic: "第一次搬家那天的選擇", boundary: "pause" } },
    extend: [link(STORY_EXT, "1101")],
  },
  {
    chapterId: "1102",
    cardTitle: "故事線索卡",
    task: "替一件記憶線索做一張卡：是什麼、為何重要、放在哪裡、還想問誰。",
    fields: [
      { kind: "text", id: "what", label: "① 是什麼", placeholder: "例如：外婆的手寫食譜" },
      { kind: "text", id: "why", label: "② 為什麼今天仍重要", placeholder: "例如：上面有她寫的「火要小」三個字" },
      { kind: "text", id: "where", label: "③ 放在哪裡（簡稱就好，不寫地址）", placeholder: "例如：廚房抽屜、舊相簿第 3 頁", noAddress: true },
      { kind: "text", id: "ask", label: "④ 還想問誰", placeholder: "例如：問妹妹當年是誰抄的", optional: true },
      { kind: "info", id: "noPhoto", text: "不用拍照、不用上傳；記下位置就好，原件留在原處。" },
    ],
    requiredIds: ["what", "why", "where"],
    doneText: "線索卡完成了，之後打開這頁還看得到。",
    demo: { label: "外婆食譜", values: { what: "外婆的手寫食譜", why: "上面有她寫的「火要小」，想起她做菜不趕", where: "廚房抽屜", ask: "問妹妹當年是誰抄下來的" } },
    extend: [link(STORY_EXT, "1102")],
  },
  {
    chapterId: "1103",
    cardTitle: "三色核可卡",
    task: "為同一段故事做三色核對：紅查證、黃問當事人、綠留本人原話。",
    fields: [
      { kind: "text", id: "passage", label: "① 一段故事文字", placeholder: "貼上或寫下一小段，例如：1975 年我們搬到基隆，妹妹哭了一路…", rows: 4 },
      {
        kind: "marks", id: "mark", label: "② 三色核對（每一色都有文字標籤）",
        marks: [
          { id: "red", color: "red", tag: "🔴 紅｜要查證", placeholder: "例如：搬家年份 1975 年", states: [{ id: "todo", label: "待查" }, { id: "done", label: "已查證" }, { id: "unsure", label: "保留「大約」" }] },
          { id: "yellow", color: "yellow", tag: "🟡 黃｜涉及他人", placeholder: "例如：妹妹哭了一路（要問她願不願意被寫）", states: [{ id: "ask", label: "待本人確認" }, { id: "ok", label: "已確認可寫" }, { id: "private", label: "先留私人版" }] },
          { id: "green", color: "green", tag: "🟢 綠｜本人原話", placeholder: "例如：「那時候我選了留下，而不是趕著證明自己。」", states: [{ id: "keep", label: "原句保留" }] },
        ],
      },
    ],
    requiredIds: ["passage", "mark"],
    doneText: "三色核可卡完成。不確定的地方誠實留著，沒問題。",
    cardNotes: ["黃色的人還沒確認前，只留在私人版。"],
    demo: {
      label: "虛構一段",
      values: {
        passage: "1975 年我們搬到基隆，妹妹在車上哭了一路。我跟媽媽說：「那時候我選了留下，而不是趕著證明自己。」",
        mark_red: "搬家年份 1975 年", mark_red_state: "todo",
        mark_yellow: "妹妹哭了一路", mark_yellow_state: "ask",
        mark_green: "「那時候我選了留下，而不是趕著證明自己。」", mark_green_state: "keep",
      },
    },
    extend: [link(STORY_EXT, "1103")],
  },
  {
    chapterId: "1104",
    cardTitle: "故事核心句",
    task: "用一句話說出故事核心，大聲念一次，再由本人核可。",
    fields: [
      { kind: "text", id: "faced", label: "① 那時我面對……", placeholder: "例如：要不要離開熟悉的城市", cardHidden: true },
      { kind: "text", id: "chose", label: "② 我選擇……", placeholder: "例如：先安頓家人，再慢慢找下一步", cardHidden: true },
      { kind: "text", id: "leave", label: "③ 今天我想留下的是……", placeholder: "例如：緩慢也是一種負責任的選擇", cardHidden: true },
      {
        kind: "approve", id: "core", label: "④ 大聲念一次，像自己的話再核可",
        compose: "那時我面對{faced}，我選擇{chose}，今天我想留下的是{leave}。",
        needs: ["faced", "chose", "leave"],
        confirmLabel: "🗣️ 我念過了，核可這一版",
        hint: "念起來不像自己，就回到上面改字；改過要再核可一次，卡片才會換成新的。",
        cardLabel: "本人核可的核心句",
        pendingText: "還沒核可（念過一次再按核可）",
      },
    ],
    requiredIds: ["core"],
    doneText: "核心句已由本人核可。",
    demo: { label: "離開城市", values: { faced: "要不要離開熟悉的城市", chose: "先安頓家人，再慢慢找下一步", leave: "緩慢也是一種負責任的選擇" } },
    extend: [link(STORY_EXT, "1104")],
  },
  {
    chapterId: "1105",
    cardTitle: "原聲與口述初稿卡",
    task: "錄三分鐘口述，聽回自己的聲音，選要留下的那一份。",
    fields: [
      {
        kind: "record", id: "voice", label: "本人原聲", maxSeconds: 240, targetSeconds: 180,
        prompts: ["事情怎麼開始？", "哪一刻改變了？", "今天想留下什麼？", "找個安靜的地方，手機離嘴巴一個拳頭；說錯可以停下來重錄。"],
      },
      {
        kind: "choice", id: "pauses", label: "停頓、口頭禪要留多少（您決定）", optional: true,
        options: [
          { id: "all", label: "全部照原樣留下" },
          { id: "one", label: "保留一段停頓" },
          { id: "smooth", label: "整理成順一點的稿" },
        ],
      },
      { kind: "text", id: "words", label: "三個原聲詞語（選填）", placeholder: "例如：慢慢來｜先安頓｜不必證明", optional: true },
      { kind: "text", id: "draft", label: "口述初稿（選填，跟錄音分開存）", placeholder: "想打字整理的話寫在這裡；不寫也可以，錄音本身就是成果。", optional: true, rows: 3 },
    ],
    requiredIds: ["voice"],
    doneText: "已留下一份本人原聲。文字稿跟錄音分開，改字不會動到錄音。",
    cardNotes: ["錄音只存在這台手機的瀏覽器裡；換手機或清除瀏覽資料會不見。要長久保存，請用下面的延伸存進故事集。", "含其他人的聲音時，沒問過不要公開。"],
    demo: { label: "搬家前那頓飯", values: { pauses: "one", words: "慢慢來｜先安頓｜不必證明" } },
    extend: [{ href: "/?open=stories&audio=1&from=chapter1105", label: "要長久保存：到故事集錄一段聲音故事" }],
  },
  {
    chapterId: "1106",
    cardTitle: "作品形式藍圖",
    task: "只選一種現在能做完的作品形式，看清楚完成門檻。",
    fields: [
      { kind: "choice", id: "form", label: "① 四選一（改選會換掉原本的）", options: FORM_OPTIONS, hint: "選小一點、這週做得完的就好" },
      { kind: "text", id: "audience", label: "② 想給誰看（選填）", placeholder: "例如：給手足", optional: true },
      { kind: "text", id: "firstStep", label: "③ 今天的第一步", placeholder: "例如：先選三張照片" },
    ],
    requiredIds: ["form", "firstStep"],
    doneText: "形式選好了。照完成門檻做完，就是一件完整作品。",
    demo: { label: "先選聲音", values: { form: "audio", audience: "給手足", firstStep: "先寫三個想說的重點" } },
    extendByChoice: {
      field: "form",
      map: {
        card: { href: "/?open=stories&from=chapter1106", label: "做故事卡：到「我的故事集」" },
        booklet: { href: "/?open=stories&from=chapter1106", label: "做圖文小冊：到故事集，再印成回憶錄" },
        audio: { href: "/?open=stories&audio=1&from=chapter1106", label: "做聲音故事：到故事集錄音" },
        video: { href: "/?open=travel-video&from=chapter1106", label: "做微影音：到出遊回憶影片" },
      },
    },
  },
  {
    chapterId: "1107",
    cardTitle: "三色核可稿",
    task: "把同一段的原稿和 AI 共編稿並排核對，念過再由本人核可。",
    fields: [
      { kind: "text", id: "original", label: "① 我的原稿（原話）", placeholder: "例如：那年夏天我們搬家，我選了留下。", rows: 3 },
      { kind: "text", id: "coedit", label: "② AI 或家人幫忙整理的共編稿", placeholder: "貼上整理後的版本", rows: 3 },
      {
        kind: "marks", id: "mark", label: "③ 對照兩份，做三色核對",
        marks: [
          { id: "red", color: "red", tag: "🔴 紅｜AI 新增的細節", placeholder: "例如：共編稿多了「1983 年 7 月 2 日」", states: [{ id: "todo", label: "待查" }, { id: "back", label: "已改回原話" }, { id: "done", label: "已查證" }] },
          { id: "yellow", color: "yellow", tag: "🟡 黃｜涉及他人", placeholder: "例如：共編稿寫了妹妹的名字", states: [{ id: "ask", label: "待本人確認" }, { id: "ok", label: "已確認可寫" }, { id: "private", label: "先留私人版" }] },
          { id: "green", color: "green", tag: "🟢 綠｜要保留的原句", placeholder: "例如：「我選了留下」", states: [{ id: "keep", label: "原句保留" }] },
        ],
      },
      { kind: "text", id: "final", label: "④ 我改好的版本", placeholder: "從共編稿開始改，把新增的細節改回自己的話", rows: 4, cardHidden: true },
      {
        kind: "approve", id: "approved", label: "⑤ 念一次，再決定要不要核可",
        compose: "{final}", needs: ["final"],
        confirmLabel: "🗣️ 我念過了，核可這一版",
        notYetLabel: "先不核可，草案留著",
        cardLabel: "本人核可稿",
        pendingText: "尚未核可（草案保留中）",
      },
    ],
    requiredIds: ["original", "final"],
    doneText: "原稿和核可稿都留著，可以隨時對照。",
    cardNotes: ["原稿一直保留，不會被共編稿蓋掉。"],
    demo: {
      label: "模擬稿",
      values: {
        original: "那年夏天我們搬家，我選了留下，沒有急著去台北證明自己。",
        coedit: "1983 年 7 月 2 日，我們全家搬到基隆。那天我淚流滿面，毅然選擇留下，沒有急著去台北證明自己。",
        mark_red: "共編稿多了「1983 年 7 月 2 日」和「淚流滿面」", mark_red_state: "back",
        mark_yellow: "「全家」包含妹妹，要問她", mark_yellow_state: "ask",
        mark_green: "「我選了留下」", mark_green_state: "keep",
        final: "大約那年夏天，我們搬到基隆。我選了留下，沒有急著去台北證明自己。",
      },
    },
    extend: [link(STORY_EXT, "1107")],
  },
  {
    chapterId: "1108",
    cardTitle: "共同記憶確認卡",
    task: "為故事裡的一位人物，記下他現在的呈現狀態；可以改，也可以撤回。",
    fields: [
      { kind: "text", id: "person", label: "① 一位人物（用稱呼就好）", placeholder: "例如：妹妹" },
      { kind: "text", id: "memory", label: "② 哪一段共同記憶（選填）", placeholder: "例如：搬家那天的合照", optional: true },
      { kind: "choice", id: "state", label: "③ 這位人物現在的呈現狀態", options: PERSON_STATES, log: true, hint: "改選或撤回都會記下時間；本頁不會通知任何人" },
      { kind: "text", id: "how", label: "④ 怎麼調整（選填）", placeholder: "例如：名字改成「妹妹」、不放她的照片", optional: true, showIf: { id: "state", equals: ["adjust"] } },
    ],
    requiredIds: ["person", "state"],
    doneText: "這位人物的狀態記好了。",
    cardNotes: ["本頁沒有傳送任何東西，私人原稿也不會被看到。真的要給家人看，請另外跟對方確認後再分享。"],
    demo: { label: "妹妹", values: { person: "妹妹", memory: "搬家那天的合照", state: "pending" } },
    extend: [{ href: "/?open=stories&from=chapter1108", label: "另行確認後：到故事集選一篇給家人看" }],
  },
  {
    chapterId: "1109",
    cardTitle: "數位傳家寶完成卡",
    task: "對同一件傳家寶做五項核對，每項標「完成」或「待補」。",
    fields: [
      { kind: "text", id: "work", label: "① 這件傳家寶", placeholder: "例如：母親的故事卡（PDF）" },
      {
        kind: "checks", id: "kit", label: "② 五項核對",
        items: [
          { id: "main", label: "主作品", hint: "用另一台手機或平板打開一次" },
          { id: "source", label: "來源註記", hint: "照片、聲音是誰的、哪一年" },
          { id: "share", label: "分享說明", hint: "給誰看、不給誰看" },
          { id: "access", label: "可及性", hint: "字幕、逐字稿或圖說讀得懂" },
          { id: "backup", label: "兩地備份", hint: "由本人確認：例如雲端一份＋隨身碟一份" },
        ],
      },
      { kind: "text", id: "backupWhere", label: "③ 兩地備份在哪（簡稱，選填）", placeholder: "例如：雲端相簿＋抽屜裡的隨身碟", optional: true, noAddress: true },
      { kind: "text", id: "cheer", label: "④ 給自己一句喝采（選填）", placeholder: "例如：我完成了母親的故事卡", optional: true },
    ],
    requiredIds: ["work"],
    doneText: "草稿已存。待補的項目之後補上，再回來改成「完成」。",
    cardNotes: ["請不要把帳號密碼寫在卡上，也不要交給別人。"],
    demo: { label: "母親的故事卡", values: { work: "母親的故事卡（PDF）", kit_main: "done", kit_source: "done", kit_share: "done", kit_access: "done", kit_backup: "todo", cheer: "我完成了母親的故事卡" } },
    extend: [{ href: "/?open=stories&from=chapter1109", label: "到故事集，把故事印成回憶錄" }],
  },
  {
    chapterId: "1110",
    cardTitle: "作品分享護照",
    task: "先欣賞自己的作品，再圈一個目前的分享距離；之後可調整或撤回。",
    fields: [
      { kind: "text", id: "work", label: "① 先看一眼：這件作品", placeholder: "例如：母親的三張照片故事卡" },
      { kind: "text", id: "intent", label: "② 作品心意（選填）", placeholder: "例如：把她那句「慢慢來」留下來", optional: true },
      { kind: "choice", id: "distance", label: "③ 目前的分享距離（四選一）", options: PASSPORT_DISTANCES, log: true, hint: "改選會換掉原本的；這裡只記下意願，不會傳出去" },
      { kind: "text", id: "who", label: "④ 指定給誰", placeholder: "例如：妹妹、弟弟", showIf: { id: "distance", equals: ["family"] } },
      {
        kind: "choice", id: "consent", label: "⑤ 故事裡其他人的意願", optional: true,
        options: [
          { id: "none", label: "沒有涉及別人" },
          { id: "ok", label: "相關的人已同意" },
          { id: "pending", label: "還在確認" },
        ],
      },
      { kind: "text", id: "withdraw", label: "⑥ 想收回時怎麼做（選填）", placeholder: "例如：請對方刪除、關掉連結、改回只給自己", optional: true },
    ],
    requiredIds: ["work", "distance"],
    doneText: "分享護照的草案記好了。真的要分享時，由您自己另外確認。",
    cardNotes: ["這是意願草案：本頁沒有建立連結，也沒有傳給任何人。"],
    demo: { label: "先私人再指定", values: { work: "母親的三張照片故事卡", intent: "把她那句「慢慢來」留下來", distance: "self", consent: "pending" } },
    extend: [link(STORY_EXT, "1110")],
  },
  // ── 第十二章 ──
  {
    chapterId: "1200",
    cardTitle: "世界舞台起點卡",
    task: "選一件現在最想留下的作品，寫下自己看見的意義。",
    fields: [
      { kind: "text", id: "work", label: "① 一件作品", placeholder: "例如：孫子出生時我縫的小被子" },
      { kind: "text", id: "meaning", label: "② 我自己看見的意義", placeholder: "例如：那段日子我學會慢下來" },
      {
        kind: "choice", id: "kind", label: "③ 它是（選填）", optional: true,
        options: [
          { id: "craft", label: "紙本或手作" }, { id: "photo", label: "照片" }, { id: "story", label: "故事文字" },
          { id: "voice", label: "聲音" }, { id: "video", label: "影片" },
        ],
      },
    ],
    requiredIds: ["work", "meaning"],
    doneText: "私人起點卡完成了。",
    cardNotes: ["作品不必上傳，也不必公開；先被自己看見就夠了。"],
    demo: { label: "紙本手作", values: { work: "孫子出生時我縫的小被子", meaning: "那段日子我學會慢下來", kind: "craft" } },
    extend: [{ href: "/?open=stories&from=chapter1200", label: "從「我的故事集」挑一篇（選填）" }],
  },
  {
    chapterId: "1201",
    cardTitle: "生命資產卡",
    task: "圈一件最有生命重量的資產，說得出它為什麼值得先找回。",
    fields: [
      {
        kind: "choice", id: "type", label: "① 資產類型",
        options: [
          { id: "photo", label: "照片" }, { id: "voice", label: "錄音" }, { id: "text", label: "文字或信" },
          { id: "craft", label: "手作或物件" }, { id: "video", label: "影片" },
        ],
      },
      { kind: "text", id: "name", label: "② 是哪一件", placeholder: "例如：父親留下的一段錄音" },
      { kind: "text", id: "where", label: "③ 放在哪裡（簡稱，不搬檔）", placeholder: "例如：舊手機的語音備忘", noAddress: true },
      { kind: "text", id: "context", label: "④ 生活脈絡：它在什麼日子裡出現", placeholder: "例如：他住院前一晚，叮嚀我們要常回家" },
      { kind: "text", id: "why", label: "⑤ 為什麼先找回它", placeholder: "例如：那是他最後一次這樣跟我說話" },
    ],
    requiredIds: ["type", "name", "where", "why"],
    doneText: "生命資產卡完成了，檔案不用搬，原處留著就好。",
    demo: { label: "一段錄音", values: { type: "voice", name: "父親留下的一段錄音", where: "舊手機的語音備忘", context: "他住院前一晚，叮嚀我們要常回家", why: "那是他最後一次這樣跟我說話" } },
    extend: [{ href: "/?open=stories&from=chapter1201", label: "把散落的照片和故事收進故事集（選填）" }],
    cloud: true,
  },
  {
    chapterId: "1202",
    cardTitle: "私人故事館首頁卡",
    task: "完成一頁可以回來改的私人故事館首頁：館名、一句導覽、三個展區。",
    fields: [
      { kind: "text", id: "name", label: "① 館名", placeholder: "例如：慢慢來的故事館" },
      { kind: "text", id: "guide", label: "② 本人一句導覽", placeholder: "例如：這裡放我願意留下、也願意慢慢看的作品" },
      { kind: "text", id: "zone1", label: "③ 展區一（可以先空著）", defaultValue: "好好生活", optional: true },
      { kind: "text", id: "zone2", label: "展區二（可以先空著）", defaultValue: "走向更大的世界", optional: true },
      { kind: "text", id: "zone3", label: "展區三（可以先空著）", defaultValue: "留下生命的光", optional: true },
      { kind: "info", id: "entry", text: "🔒 私人入口：這一頁只存在這台手機；登入後可「私人保存」到您自己的暖暖帳戶，別的帳戶打不開。展區不用先放作品。" },
      {
        kind: "approve", id: "home", label: "④ 看一眼，確認保存",
        compose: "{name}｜{guide}", needs: ["name", "guide"],
        confirmLabel: "✅ 確認保存這一頁",
        hint: "之後再打開這頁可以繼續改；改完再按一次確認。",
        cardLabel: "已確認的首頁",
        pendingText: "還沒確認保存",
      },
    ],
    requiredIds: ["name", "guide", "home"],
    doneText: "私人故事館首頁存好了，之後回來可以再改。",
    cardNotes: ["首頁是私人的，沒有發布。"],
    demo: { label: "慢慢來", values: { name: "慢慢來的故事館", guide: "這裡放我願意留下、也願意慢慢看的作品" } },
    extend: [{ href: "/?open=stories&from=chapter1202", label: "看看我的故事集（選填）" }],
    cloud: true,
  },
  {
    chapterId: "1203",
    cardTitle: "作品進館卡",
    task: "先選一件作品，完成進館四項：位置、導覽、展示副本、觀看權限。",
    fields: [
      { kind: "text", id: "work", label: "① 一件作品", placeholder: "例如：外婆的食譜卡" },
      { kind: "text", id: "zone", label: "② 位置：放進哪個展區", placeholder: "例如：好好生活" },
      { kind: "text", id: "guide", label: "③ 導覽：一句本人的話", placeholder: "例如：家的味道可以傳下去" },
      {
        kind: "checks", id: "copy", label: "④ 獨立展示副本",
        items: [{ id: "made", label: "另存一份展示副本", hint: "拿掉住址、電話、病歷等；主檔不動，一直是私人的" }],
      },
      {
        kind: "choice", id: "perm", label: "⑤ 觀看權限（只套在展示副本上）",
        options: [
          { id: "me", label: "只有我" }, { id: "named", label: "我指定的人" },
          { id: "invited", label: "受邀的人" }, { id: "public", label: "公開" },
        ],
        hint: "這裡只記下您的打算；真正的權限要在存放副本的地方設定",
      },
    ],
    requiredIds: ["work", "zone", "guide", "copy", "perm"],
    doneText: "進館四項都檢查好了。",
    cardNotes: ["主檔：始終私人。", "本頁沒有改任何權限；要給人看時，請在存放副本的地方設定，並用另一個帳號試開一次。"],
    demo: { label: "食譜卡", values: { work: "外婆的食譜卡", zone: "好好生活", guide: "家的味道可以傳下去", copy_made: "done", perm: "named" } },
    extend: [{ href: "/?open=travel-video&from=chapter1203", label: "想做成影片：到出遊回憶影片（選做）" }],
  },
  {
    chapterId: "1204",
    cardTitle: "前後證據卡",
    task: "選一個 SMART 方向，寫下以前、具體證據、現在多了什麼選擇。",
    fields: [
      { kind: "choice", id: "dir", label: "① 選一個方向", options: SMART_DIRECTIONS },
      { kind: "text", id: "before", label: "② 以前我常……", placeholder: "例如：照片都堆在手機裡，找不到" },
      { kind: "text", id: "evidence", label: "③ 具體的生活證據（可以改寫或換一個）", placeholder: "例如：我把孫子的照片整理成一本小相簿" },
      { kind: "text", id: "now", label: "④ 現在我多了這個選擇", placeholder: "例如：想找哪段回憶，自己就找得到" },
    ],
    requiredIds: ["dir", "before", "evidence", "now"],
    doneText: "前後證據卡完成了。下一頁可以沿用這份證據。",
    cardNotes: ["不評分、不排名；保持不變也可以如實寫。"],
    demo: { label: "整理作品", values: { dir: "A", before: "照片都堆在手機裡，找不到", evidence: "我把孫子的照片整理成一本小相簿", now: "想找哪段回憶，自己就找得到" } },
  },
  {
    chapterId: "1205",
    cardTitle: "SMART 成長點",
    task: "把同一份證據放到一個方向和一個位置，寫下理由。",
    fields: [
      { kind: "import", id: "from1204", label: "📥 帶入上一頁（1204）的方向和證據", fromChapter: "1204", map: { dir: "dir", evidence: "evidence" } },
      { kind: "choice", id: "dir", label: "① 方向", options: SMART_DIRECTIONS },
      { kind: "text", id: "evidence", label: "② 證據（可以自己寫）", placeholder: "例如：我把孫子的照片整理成一本小相簿" },
      { kind: "choice", id: "pos", label: "③ 現在的位置（只選一個）", options: GROWTH_POSITIONS, scale: true, hint: "這是位置，不是分數；改選會移動同一個點" },
      { kind: "text", id: "why", label: "④ 為什麼放在這裡", placeholder: "例如：我已經會自己整理，還不太會教別人" },
    ],
    requiredIds: ["dir", "evidence", "pos", "why"],
    doneText: "成長點放好了。只有一個點，沒有總分、沒有排名。",
    cardNotes: ["不計總分，也不跟別人比。"],
    demo: { label: "整理作品", values: { dir: "A", evidence: "我把孫子的照片整理成一本小相簿", pos: "forming", why: "我已經會自己整理，還不太會教別人" } },
  },
  {
    chapterId: "1206",
    cardTitle: "成長故事原聲卡",
    task: "錄下六十秒的成長故事，聽回自己的聲音，選要留下的那一份。",
    fields: [
      { kind: "text", id: "work", label: "① 代表作", placeholder: "例如：母親的故事卡" },
      {
        kind: "record", id: "voice", label: "② 本人原聲（約六十秒）", maxSeconds: 90, targetSeconds: 60,
        prompts: ["開始：我從哪裡開始？", "轉折：途中學會了什麼？", "現在：現在更能做什麼？", "下一步：接下來想做什麼？"],
      },
      { kind: "text", id: "text", label: "③ 文字稿（選填，跟錄音分開存）", placeholder: "開始…轉折…現在…下一步…；不寫也可以", optional: true, rows: 4 },
    ],
    requiredIds: ["work", "voice"],
    doneText: "已留下一份本人原聲；文字稿不會蓋掉錄音。",
    cardNotes: ["錄音只存在這台手機的瀏覽器裡；要長久保存，請用下面的延伸存進故事集。"],
    demo: { label: "故事卡", values: { work: "母親的故事卡", text: "我從母親的故事卡開始。途中學會：私人也是完整。現在更能自己決定距離。接下來想先邀請手足一起看。" } },
    extend: [{ href: "/?open=stories&audio=1&from=chapter1206", label: "要長久保存：到故事集錄一段聲音故事" }],
  },
  {
    chapterId: "1207",
    cardTitle: "五距離分享卡",
    task: "只為一件作品選一個分享距離；之後可以改，也可以退回。",
    fields: [
      { kind: "text", id: "work", label: "① 一件作品", placeholder: "例如：母親的故事卡" },
      { kind: "choice", id: "dist", label: "② 選一個距離（五選一）", options: FIVE_DISTANCES, log: true, hint: "改選會換掉原本的，並記下改動時間" },
      { kind: "text", id: "withdraw", label: "③ 想退回時怎麼做（選填）", placeholder: "例如：關掉連結、請家人刪除", optional: true },
    ],
    requiredIds: ["work", "dist"],
    doneText: "距離草案記好了。",
    cardNotes: ["這是「距離草案」，不是實際授權：本頁不建立連結、不改任何權限。", "真的分享後要撤回，請到存放作品的地方關掉連結或移除對方。"],
    demo: { label: "D2 改回 D1", values: { work: "母親的故事卡", dist: "D2", withdraw: "關掉連結，改回只給自己" } },
    extend: [{ href: "/?open=stories&from=chapter1207", label: "到故事集看看作品（選填）" }],
  },
  {
    chapterId: "1208",
    cardTitle: "同行邀請單",
    task: "寫給一位同行者一句邀請，讓對方可以自在回應、也不轉傳。",
    fields: [
      { kind: "text", id: "who", label: "① 一位對象（稱呼就好）", placeholder: "例如：妹妹", cardHidden: true },
      { kind: "text", id: "line", label: "② 一句邀請", placeholder: "例如：我做了一張媽媽的故事卡，想請你一起看看。", rows: 2, cardHidden: true },
      {
        kind: "choice", id: "dist", label: "③ 合適的距離",
        options: [
          { id: "D2", label: "D2 親近家人" }, { id: "D3", label: "D3 同行夥伴" }, { id: "D4", label: "D4 社區舞台" },
        ],
      },
      { kind: "text", id: "decline", label: "④ 可以婉拒（一定要有）", defaultValue: "不方便也沒關係，回一句或不回都好。", cardHidden: true },
      { kind: "text", id: "noForward", label: "⑤ 不轉傳的界線（一定要有）", defaultValue: "這是只給你的，請先不要轉傳。", cardHidden: true },
      {
        kind: "approve", id: "draft", label: "⑥ 看一眼整封邀請，存成草稿",
        compose: "給{who}：{line}{decline}{noForward}", needs: ["who", "line", "decline", "noForward"],
        confirmLabel: "💾 存成草稿（不會傳出去）",
        cardLabel: "邀請草稿",
        pendingText: "還沒存成草稿",
      },
    ],
    requiredIds: ["who", "line", "decline", "noForward", "draft"],
    doneText: "邀請草稿存好了，沒有傳送。要不要傳、什麼時候傳，由您自己決定。",
    cardNotes: ["只存草稿：本頁不讀取通訊錄、不傳送。"],
    demo: { label: "邀妹妹", values: { who: "妹妹", line: "我做了一張媽媽的故事卡，想請你一起看看。", dist: "D2" } },
    extend: [{ href: "/?open=travel-video&mode=greeting&from=chapter1208", label: "想附一支祝福影片：到祝福影片（選做，會先預覽）" }],
  },
  {
    chapterId: "1209",
    cardTitle: "微型首演紀錄",
    task: "用三到五分鐘，把一件作品分享給一位觀眾，再記下這一次。",
    fields: [
      { kind: "text", id: "work", label: "① 一件作品", placeholder: "例如：母親的故事卡" },
      { kind: "text", id: "audience", label: "② 一位觀眾", placeholder: "例如：妹妹" },
      {
        kind: "choice", id: "mode", label: "③ 線上還是現場",
        options: [{ id: "online", label: "線上（視訊、傳訊息）" }, { id: "inperson", label: "現場（面對面）" }, { id: "both", label: "先線上、再見面" }],
      },
      {
        kind: "choice", id: "planB", label: "④ 出狀況時的替代方式", optional: true,
        options: [{ id: "paper", label: "改拿紙本給他看" }, { id: "phone", label: "改打電話念給他聽" }, { id: "later", label: "改天再約" }],
      },
      { kind: "text", id: "prep", label: "⑤ 三到五分鐘要說的（選填）", placeholder: "一件作品、一項成長、一個希望", optional: true, rows: 2 },
      { kind: "text", id: "response", label: "⑥ 對方自願說的一句（選填，可以不寫）", placeholder: "例如：她說想再看食譜卡", optional: true },
      {
        kind: "approve", id: "done", label: "⑦ 分享完了，記下這一次",
        compose: "{work}｜給{audience}｜{mode}", needs: ["work", "audience", "mode"],
        confirmLabel: "🎉 記下這次首演",
        hint: "對方沒有回應也可以記；回應是自願的。",
        cardLabel: "首演紀錄",
        pendingText: "還沒記下",
      },
    ],
    requiredIds: ["work", "audience", "mode", "done"],
    doneText: "首演記下來了。作品抵達一位觀眾，就是真實的掌聲。",
    cardNotes: ["私人主檔沒有被分享；本頁只是紀錄。", "要錄音錄影，請先問過在場的人。"],
    demo: { label: "給妹妹看", values: { work: "母親的故事卡", audience: "妹妹", mode: "inperson", planB: "paper", prep: "這張卡、我學會慢慢來、希望她也說一段" } },
    extend: [{ href: "/?open=travel-video&mode=greeting&from=chapter1209", label: "想做成影片送他：到祝福影片（選做）" }],
  },
  {
    chapterId: "1210",
    cardTitle: "九十日續航卡",
    task: "寫下一個九十天內可以開始的燈塔行動：對象、成果、第一步。",
    fields: [
      { kind: "text", id: "who", label: "① 為誰", placeholder: "例如：家人", cardHidden: true },
      { kind: "text", id: "result", label: "② 九十天內的成果", placeholder: "例如：整理一張食譜", cardHidden: true },
      { kind: "text", id: "first", label: "③ 現在就能開始的第一步", placeholder: "例如：選一張照片", cardHidden: true },
      { kind: "compose", id: "promise", label: "④ 我的承諾（自動合成，改上面的字就會變）", compose: "九十天內，我要為{who}{result}；第一步：{first}。", cardLabel: "我的承諾" },
      { kind: "text", id: "lookDate", label: "⑤ 回看日期（選填）", inputType: "date", optional: true },
    ],
    requiredIds: ["who", "result", "first"],
    doneText: "九十天的承諾寫好了，之後打開這頁還在，可以隨時改。",
    cardNotes: ["提醒只為自己，不排名、不催促。"],
    demo: { label: "整理食譜", values: { who: "家人", result: "整理一張食譜", first: "選一張照片" } },
  },
];

export const PART4_PRACTICES: Record<string, Part4Practice> = Object.fromEntries(P4_LIST.map((p) => [p.chapterId, p]));

export function part4PracticeFor(chapterId: string): Part4Practice | undefined {
  return PART4_PRACTICES[chapterId];
}
