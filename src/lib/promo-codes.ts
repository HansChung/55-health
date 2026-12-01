// ────────────────────────────────────────────────
// 兌換碼（前後端共用）：捐款活動等，輸入一組 8 位數字 → 專業版 N 天
// 碼由後台一次產生一批交給合作的組織；兌換一律走資料庫函式 promo_redeem（一組碼只能用一次）
// 兌換來的期限放在 user_promo_tiers（伺服器才能寫），算方案時取「付費方案」和「兌換期限內的方案」比較高的
// ────────────────────────────────────────────────

import type { SubscriptionTier } from "./plan-settings";

export const PROMO_CODE_LENGTH = 8;
/** 一次最多產生幾組 */
export const PROMO_BATCH_MAX = 2000;
export const PROMO_LIMITS = { name: 40, note: 200, daysMax: 366 } as const;

/** 長輩打的碼：只留數字（可以打「1234-5678」「1234 5678」、全形數字）；不是 8 位數回 null */
export function normalizePromoCode(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const digits = v.normalize("NFKC").replace(/[^0-9]/g, "");
  return digits.length === PROMO_CODE_LENGTH ? digits : null;
}

/** 顯示用：1234-5678 */
export function formatPromoCode(code: string): string {
  return code.length === PROMO_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export type RedeemReason = "locked" | "not_found" | "used" | "already" | "expired" | "disabled";

export interface RedeemResult {
  ok: boolean;
  reason?: RedeemReason;
  tier?: "basic" | "pro";
  until?: string;
  days?: number;
  campaign?: string;
}

/** 兌換失敗給長輩看的話 */
export function redeemErrorMessage(r: Pick<RedeemResult, "reason" | "campaign">): string {
  switch (r.reason) {
    case "locked": return "輸錯太多次了，請一個小時後再試。如果碼是對的，請問發碼給你的單位";
    case "not_found": return "找不到這組碼，請再看一次有沒有打錯";
    case "used": return "這組碼已經被用過了。如果是你的碼，請問發碼給你的單位";
    case "already": return `「${r.campaign ?? "這個活動"}」你已經兌換過了，每個人只能兌換一次`;
    case "expired": return `「${r.campaign ?? "這個活動"}」的兌換期限已經過了`;
    case "disabled": return `「${r.campaign ?? "這個活動"}」已經結束了`;
    default: return "沒兌換成功，請再試一次";
  }
}

const TIER_RANK: Record<SubscriptionTier, number> = { free: 0, basic: 1, pro: 2 };

/** 兌換期限：還沒過才算；過了或沒有回 null */
export function activePromoTier(row: { tier: string; until: string } | null | undefined, now: Date = new Date()): { tier: "basic" | "pro"; until: string } | null {
  if (!row || (row.tier !== "basic" && row.tier !== "pro")) return null;
  const t = Date.parse(row.until);
  if (!Number.isFinite(t) || t <= now.getTime()) return null;
  return { tier: row.tier, until: row.until };
}

/** 付費方案和兌換來的方案取比較高的 */
export function higherTier(a: SubscriptionTier, b: SubscriptionTier | null | undefined): SubscriptionTier {
  return b && TIER_RANK[b] > TIER_RANK[a] ? b : a;
}

/** 「2027/1/5」（台北日期） */
export function promoUntilLabel(iso: string): string {
  const d = new Date(Date.parse(iso) + 8 * 3600_000);
  return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

/** 產生一批不重複的碼（用傳進來的亂數，伺服器用 crypto.randomInt）；第一位不是 0，抄寫、Excel 都不會吃掉 */
export function generatePromoCodes(count: number, randomInt: (min: number, max: number) => number): string[] {
  const n = Math.min(PROMO_BATCH_MAX, Math.max(1, Math.floor(count)));
  const out = new Set<string>();
  while (out.size < n) out.add(String(randomInt(10_000_000, 100_000_000)));
  return [...out];
}

/** 給組織的 CSV（Excel 開得起來：加 BOM、碼用文字格式） */
export function promoCodesCsv(rows: { code: string; redeemed_at: string | null }[], appUrl: string): string {
  const head = "兌換碼,兌換連結,已兌換";
  const lines = rows.map((r) => `="${formatPromoCode(r.code)}",${appUrl.replace(/\/$/, "")}/?redeem=${r.code},${r.redeemed_at ? "是" : ""}`);
  return "﻿" + [head, ...lines].join("\r\n") + "\r\n";
}

/** 後台建活動的輸入 */
export interface CampaignInput {
  name: string;
  tier: "basic" | "pro";
  days: number;
  count: number;
  /** YYYY-MM-DD（台北），這天結束前要兌換；空＝不限 */
  redeemUntil: string | null;
  note: string;
}

export class CampaignInputError extends Error {}

export function normalizeCampaignInput(raw: unknown): CampaignInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim().slice(0, PROMO_LIMITS.name) : "";
  if (!name) throw new CampaignInputError("請填活動名稱");
  const days = Number(r.days);
  if (!Number.isInteger(days) || days < 1 || days > PROMO_LIMITS.daysMax) throw new CampaignInputError(`天數要 1～${PROMO_LIMITS.daysMax}`);
  const count = Number(r.count);
  if (!Number.isInteger(count) || count < 1 || count > PROMO_BATCH_MAX) throw new CampaignInputError(`一次產生 1～${PROMO_BATCH_MAX} 組`);
  const tier = r.tier === "basic" ? "basic" : "pro";
  const until = typeof r.redeemUntil === "string" && r.redeemUntil.trim() ? r.redeemUntil.trim() : null;
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new CampaignInputError("兌換期限的日期格式不對");
  const note = typeof r.note === "string" ? r.note.trim().slice(0, PROMO_LIMITS.note) : "";
  return { name, tier, days, count, redeemUntil: until, note };
}

/** 「2026-12-31」→ 台北那天 23:59:59 的 ISO */
export function taipeiDayEndIso(day: string): string {
  return new Date(Date.parse(`${day}T23:59:59+08:00`)).toISOString();
}

// ── 兌換連結：/?redeem=12345678 → 先記下來（可能要先登入），登入後打開兌換畫面、碼先填好 ──

export const PENDING_REDEEM_KEY = "nuannuan_pending_redeem";

export function savePendingRedeem(v: string | null | undefined): boolean {
  const code = normalizePromoCode(v);
  if (!code) return false;
  try {
    sessionStorage.setItem(PENDING_REDEEM_KEY, code);
    return true;
  } catch {
    return false;
  }
}

/** 看一下有沒有等著兌換的碼（不清掉：畫面可能重新載入，要等兌換畫面關掉才清，見 clearPendingRedeem） */
export function peekPendingRedeem(): string | null {
  try {
    return normalizePromoCode(sessionStorage.getItem(PENDING_REDEEM_KEY));
  } catch {
    return null;
  }
}

export function clearPendingRedeem(): void {
  try {
    sessionStorage.removeItem(PENDING_REDEEM_KEY);
  } catch { /* ignore */ }
}
