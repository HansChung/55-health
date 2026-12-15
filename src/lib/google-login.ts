// ────────────────────────────────────────────────
// Google 登入走暖暖自己的網址（2026-12）
// 以前用 Supabase 的 signInWithOAuth：Google 回到 <project>.supabase.co，同意畫面寫「登入「ydnv…supabase.co」」，
// 長輩質疑是不是詐騙。現在：/api/auth/google/start → Google → /api/auth/google/callback（nuan55.com）
// → 伺服器用 code 換 ID token → supabase.auth.signInWithIdToken（Supabase 驗 Google 簽章、client id、nonce）
// 同一個 Google 帳號（sub）還是登入原本的暖暖帳號。沒設 GOOGLE_LOGIN_CLIENT_ID／SECRET 時畫面沿用舊的 Supabase 流程
// ────────────────────────────────────────────────

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** 記住這次登入的 state、nonce（httpOnly，10 分鐘） */
export const GOOGLE_STATE_COOKIE = "nuan_google_oauth";
export const GOOGLE_STATE_MAX_AGE = 10 * 60;

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  tokenUrl: string;
}

type Env = Record<string, string | undefined>;

export function googleConfig(env: Env = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_LOGIN_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_LOGIN_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    // 只給本機測試指到假的 Google
    authUrl: env.GOOGLE_AUTH_URL || GOOGLE_AUTH_URL,
    tokenUrl: env.GOOGLE_TOKEN_URL || GOOGLE_TOKEN_URL,
  };
}

/**
 * nonceHash：Supabase 的 signInWithIdToken 會把我們給它的原始 nonce 做 SHA-256（hex），
 * 跟 ID token 裡的 nonce 比對，所以送給 Google 的是雜湊過的值
 */
export function buildGoogleAuthorizeUrl(cfg: GoogleConfig, opts: { redirectUri: string; state: string; nonceHash: string }): string {
  const p = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: opts.redirectUri,
    scope: "openid email profile",
    state: opts.state,
    nonce: opts.nonceHash,
    // 手機上常常登了好幾個 Google 帳號（自己的、孫子的），讓他選
    prompt: "select_account",
    hl: "zh-TW",
  });
  return `${cfg.authUrl}?${p.toString()}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 失敗時帶回網址的代碼（?auth_error=google_<code>）→ 給長輩看的話 */
export const GOOGLE_ERRORS = {
  cancelled: "沒有完成 Google 登入，可以再試一次。",
  expired: "登入時間太久了，請再按一次「用 Google 帳號登入」。",
  failed: "Google 登入沒有成功，請再試一次，或改用 Email 登入。",
} as const;

export type GoogleErrorCode = keyof typeof GOOGLE_ERRORS;

/** auth_error 的值 → 中文；不是我們的代碼就給一般的說法 */
export function authErrorMessage(value: string | null): string | null {
  if (!value) return null;
  const code = value.startsWith("google_") ? value.slice("google_".length) : "";
  return code in GOOGLE_ERRORS
    ? GOOGLE_ERRORS[code as GoogleErrorCode]
    : "登入沒有成功，請再試一次，或改用 Email 登入。";
}
