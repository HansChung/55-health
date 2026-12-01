// ────────────────────────────────────────────────
// 名片夾（前後端共用）：把別人的數位名片收起來
// 只記收了誰的＋自己的備註，名片內容每次都看對方現在的；對方停止分享或換連結就看不到
// ────────────────────────────────────────────────

import { isCardSlug, type PublicBusinessCard } from "./business-card";

/** 一個人最多收幾張 */
export const SAVED_CARDS_MAX = 200;
/** 備註「在哪裡認識的」最多幾個字 */
export const MET_NOTE_MAX = 60;

/** 名片夾清單的一筆 */
export interface SavedCard {
  id: string;
  /** 對方現在還公開、連結也沒換：看得到名片 */
  available: boolean;
  /** 名片上的名字（看得到的用現在的，看不到的用收下當時的） */
  name: string;
  /** 以下只有看得到的名片才有 */
  intro: string;
  photo_url: string | null;
  met_note: string;
  created_at: string;
}

/** 打開名片夾裡的一張 */
export interface SavedCardDetail extends SavedCard {
  card: PublicBusinessCard | null;
}

/** 備註：一行字（換行、連續空白變一個空白），超過就截掉 */
export function normalizeMetNote(v: unknown): string {
  if (typeof v !== "string") return "";
  return [...v.normalize("NFC").replace(/\s+/g, " ").trim()].slice(0, MET_NOTE_MAX).join("").trim();
}

/** 對方現在的名片是不是還給這位收藏的人看：要公開，而且連結代碼跟收下當時一樣 */
export function savedCardAvailable(saved: { slug: string }, current: { slug: string; is_public: boolean } | null | undefined): boolean {
  return Boolean(current && current.is_public && current.slug === saved.slug);
}

/** 清單上名字下面那一行：有備註先顯示備註，沒有就顯示對方的介紹 */
export function savedCardSubtitle(card: Pick<SavedCard, "available" | "intro" | "met_note">): string {
  if (card.met_note) return `📍 ${card.met_note}`;
  if (!card.available) return "對方現在沒有公開名片";
  return card.intro;
}

// ── 在分享頁按「收進我的名片夾」→ 回到 App（可能要先登入）→ 名片畫面打開時收下 ──

export const PENDING_CARD_SAVE_KEY = "nuannuan_pending_card_save";

/** 分享頁的按鈕連到這裡 */
export function cardSaveLink(slug: string): string {
  return `/?open=business-card&save=${encodeURIComponent(slug)}`;
}

/** 記下要收的名片（登入、LINE 登入轉一圈回來都還在） */
export function savePendingCardSave(slug: string | null | undefined): boolean {
  if (!isCardSlug(slug)) return false;
  try {
    sessionStorage.setItem(PENDING_CARD_SAVE_KEY, slug);
    return true;
  } catch {
    return false;
  }
}

export function hasPendingCardSave(): boolean {
  try {
    return isCardSlug(sessionStorage.getItem(PENDING_CARD_SAVE_KEY));
  } catch {
    return false;
  }
}

/** 拿出來就清掉（只收一次） */
export function takePendingCardSave(): string | null {
  try {
    const slug = sessionStorage.getItem(PENDING_CARD_SAVE_KEY);
    sessionStorage.removeItem(PENDING_CARD_SAVE_KEY);
    return isCardSlug(slug) ? slug : null;
  } catch {
    return null;
  }
}
