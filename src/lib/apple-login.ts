// ────────────────────────────────────────────────
// 用 Apple 登入（iPhone App；App Store 4.8：有 LINE 登入就要同時給「用 Apple 登入」）
// 流程：App 原生的 Sign in with Apple 拿到 identity token → POST /api/auth/apple/native →
//   伺服器用 Apple 的公開金鑰驗（簽章、iss、aud＝bundle ID、nonce）→ 找到（或建立）暖暖帳號 → 登入（cookie 留在 App 裡）
// 跟 LINE 一樣：Apple 給的 Email 已經有暖暖帳號時不自動合併，請他先用 Email 登入再到「我的」連結 Apple。
// 不用 Supabase 的 Apple provider（signInWithIdToken 會把同 Email 的帳號自動合併）
// ────────────────────────────────────────────────

export const APPLE_ISSUER = "https://appleid.apple.com";

/** 沒有 Email 的 Apple 帳號（理論上很少）用這個網域當帳號 Email（不寄信） */
export const APPLE_PLACEHOLDER_DOMAIN = "apple-login.invalid";
/** 長輩選「隱藏我的電子郵件」時 Apple 給的轉寄地址 */
export const APPLE_RELAY_DOMAIN = "privaterelay.appleid.com";

/** 記住這次登入的 nonce（httpOnly，10 分鐘） */
export const APPLE_NONCE_COOKIE = "nuan_apple_native";

export type AppleMode = "login" | "link";

export interface AppleConfig {
  /** identity token 的 aud 可以是哪些（App 的 bundle ID；以後網頁版再加 Services ID） */
  clientIds: string[];
  /** 撤銷授權（刪帳號時）要用的金鑰；沒設就只能登入、刪帳號時不撤銷 */
  teamId: string | null;
  keyId: string | null;
  privateKey: string | null;
  /** 只給本機測試指到假的 Apple */
  base: string;
}

type Env = Record<string, string | undefined>;

export const DEFAULT_APPLE_CLIENT_ID = "com.nuannuan.app";

/**
 * 金鑰可以跟 Apple 推播共用同一把 .p8（建立金鑰時兩個都勾）：沒設 APPLE_SIGNIN_* 就用 APNS_*。
 * APPLE_LOGIN_DISABLED=1 可以整個關掉（按鈕不顯示）
 */
export function appleConfig(env: Env = process.env): AppleConfig | null {
  if (env.APPLE_LOGIN_DISABLED === "1") return null;
  const clientIds = (env.APPLE_LOGIN_CLIENT_IDS || env.APNS_BUNDLE_ID || DEFAULT_APPLE_CLIENT_ID)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!clientIds.length) return null;
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = env[k]?.trim();
      if (v) return v;
    }
    return null;
  };
  return {
    clientIds,
    teamId: pick("APPLE_TEAM_ID", "APNS_TEAM_ID"),
    keyId: pick("APPLE_SIGNIN_KEY_ID", "APNS_KEY_ID"),
    privateKey: pick("APPLE_SIGNIN_PRIVATE_KEY", "APNS_PRIVATE_KEY"),
    base: (env.APPLE_ID_BASE || APPLE_ISSUER).replace(/\/+$/, ""),
  };
}

export function appleMode(v: unknown): AppleMode {
  return v === "link" ? "link" : "login";
}

export function applePlaceholderEmail(appleUserId: string): string {
  return `apple-${appleUserId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60)}@${APPLE_PLACEHOLDER_DOMAIN}`;
}

export function isAppleRelayEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${APPLE_RELAY_DOMAIN}`));
}

/** Apple 給的姓、名 → 顯示名稱（中文名姓在前、不加空白） */
export function appleDisplayName(given: unknown, family: unknown): string | null {
  const g = typeof given === "string" ? given.trim().slice(0, 30) : "";
  const f = typeof family === "string" ? family.trim().slice(0, 30) : "";
  if (!g && !f) return null;
  const cjk = /[㐀-鿿]/;
  if (cjk.test(g) || cjk.test(f)) return `${f}${g}`;
  return [g, f].filter(Boolean).join(" ");
}

/** 失敗時的代碼 → 給長輩看的話 */
export const APPLE_ERRORS = {
  cancelled: "沒有完成 Apple 登入，可以再試一次。",
  expired: "登入時間太久了，請再按一次「用 Apple 登入」。",
  failed: "Apple 登入沒有成功，請再試一次，或改用 Email 登入。",
  not_configured: "Apple 登入還沒開放，請先用 Email 登入。",
  need_login: "要先登入暖暖，才能連結 Apple。",
  taken: "這個 Apple ID 已經連結到另一個暖暖帳號了。",
  already_linked: "你的暖暖帳號已經連結了另一個 Apple ID。",
  email_exists: "這個 Apple ID 的 Email 已經有暖暖帳號了：請先用 Email 登入，再到「我的」按「用 Apple 登入」連結。",
} as const;

export type AppleErrorCode = keyof typeof APPLE_ERRORS;
