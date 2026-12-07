/**
 * App Store 審查員專用登入。
 *
 * 一般人用 Email 收 6～8 位數驗證碼登入，但審查員收不到信。送審時在 App Store Connect 的「審查資訊」填一組
 * 專用帳號（APP_REVIEW_EMAIL）和固定驗證碼（APP_REVIEW_CODE，6～8 位數字），審查員在登入畫面輸入這個 Email、
 * 按「收驗證碼」、再輸入固定驗證碼就能登入（POST /api/auth/review-login）。
 * 兩個環境變數沒設＝這個功能不存在（一律 404）。審查通過後可以拿掉，或換一組碼。
 */
import { timingSafeEqual } from "node:crypto";

export interface ReviewLoginConfig {
  email: string;
  code: string;
}

export function reviewLoginConfig(env: Record<string, string | undefined> = process.env): ReviewLoginConfig | null {
  const email = (env.APP_REVIEW_EMAIL ?? "").trim().toLowerCase();
  const code = (env.APP_REVIEW_CODE ?? "").trim();
  if (!email.includes("@") || !/^\d{6,8}$/.test(code)) return null;
  return { email, code };
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 這組 Email＋驗證碼是不是審查員的（大小寫、前後空白不計） */
export function isReviewLogin(cfg: ReviewLoginConfig | null, email: unknown, code: unknown): boolean {
  if (!cfg || typeof email !== "string" || typeof code !== "string") return false;
  const okEmail = sameText(email.trim().toLowerCase(), cfg.email);
  const okCode = sameText(code.trim(), cfg.code);
  return okEmail && okCode;
}
