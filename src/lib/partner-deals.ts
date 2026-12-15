// ────────────────────────────────────────────────
// 在地好康（合作活動）的排序和「首頁今天推薦哪一則」（純計算，伺服器和畫面都用）
// 好康有自己的頁面（deals-screen）；首頁只放一張入口卡：今天推薦一則＋看全部 N 則
// ────────────────────────────────────────────────

/** 好康頁一次最多列幾則（伺服器撈這麼多） */
export const PARTNER_DEALS_MAX = 100;

/** 首頁推薦從排最前面的幾則裡輪流挑（每天換一則，不會天天同一家） */
export const HOME_HIGHLIGHT_POOL = 3;

interface Taggable {
  tags?: string[] | null;
}

/**
 * 跟使用者慢性病有關的排前面；其他順序不動（伺服器已經照後台的優先順序、新到舊排好）。
 */
export function sortDeals<T extends Taggable>(campaigns: T[], conditions: string[]): T[] {
  const matches = (c: T) => (c.tags ?? []).some((tag) => conditions.includes(tag));
  return [...campaigns.filter(matches), ...campaigns.filter((c) => !matches(c))];
}

/** 台北的「第幾天」（從 1970-01-01 算）：換日照台北時間 */
export function taipeiDayNumber(now: Date = new Date()): number {
  return Math.floor((now.getTime() + 8 * 3600_000) / 86_400_000);
}

/** 首頁今天推薦的那一則：前 HOME_HIGHLIGHT_POOL 則每天輪一則；沒有就 null */
export function dailyHighlight<T>(campaigns: T[], now: Date = new Date()): T | null {
  if (campaigns.length === 0) return null;
  const pool = Math.min(HOME_HIGHLIGHT_POOL, campaigns.length);
  return campaigns[taipeiDayNumber(now) % pool];
}
