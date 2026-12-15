import type { ChapterLayout } from "./chapter-opening";

/** 支援登入後私人雲端草稿的版型（本頁卡片文字，不掃雲端／不搬檔） */
export const CLOUD_DRAFT_LAYOUTS = ["recipe-card", "life-assets"] as const;

export type CloudDraftLayout = (typeof CLOUD_DRAFT_LAYOUTS)[number];

export function supportsCloudDraft(layout: ChapterLayout | string | undefined): boolean {
  return CLOUD_DRAFT_LAYOUTS.includes(layout as CloudDraftLayout);
}

export function isChapterDraftId(id: string): boolean {
  return /^[0-9]{4}$/.test(id);
}

/** 判斷本機草稿是否「幾乎空白」（可被雲端覆蓋） */
export function isBlankDraftPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return true;
  const values = Object.entries(payload as Record<string, unknown>)
    .filter(([k]) => !k.startsWith("__"))
    .map(([, v]) => v);
  if (values.length === 0) return true;
  return values.every((v) => {
    if (typeof v === "string") return v.trim() === "";
    if (typeof v === "boolean") return !v;
    if (Array.isArray(v)) return v.length === 0;
    return v == null;
  });
}

/** 第四部練習卡的雲端草稿會帶這個標記；沒有標記的是改版前（舊版格子）存的 */
export const PART4_CLOUD_FORMAT = "part4";

export function isPart4CloudPayload(payload: unknown): boolean {
  return !!payload && typeof payload === "object" && (payload as Record<string, unknown>).__format === PART4_CLOUD_FORMAT;
}

/**
 * 改版前存的草稿（本機或雲端）裡讀者寫過的字：第四部換成新卡片後，這些字還要看得到。
 * 不拿回望（另外顯示）、選項 id 和時間這類不是讀者寫的值。
 */
export function legacyDraftTexts(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const skip = new Set(["reflectNote", "picked", "pick", "updatedAt", "savedAt"]);
  const out: string[] = [];
  const add = (v: unknown) => {
    if (typeof v !== "string") return;
    const t = v.trim();
    if (!t || /^[a-z0-9_-]+$/i.test(t) || /^\d{4}-\d{2}-\d{2}T/.test(t)) return;
    if (!out.includes(t)) out.push(t);
  };
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    if (skip.has(k) || k.startsWith("__")) continue;
    if (Array.isArray(v)) v.forEach(add);
    else add(v);
  }
  return out;
}
