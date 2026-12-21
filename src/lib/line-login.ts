// ────────────────────────────────────────────────
// LINE 登入（前後端共用的設定、網址、錯誤訊息）
// 流程：/api/auth/line/start → LINE 同意畫面 → /api/auth/line/callback → 找到（或建立）暖暖帳號 → 登入
// 已經有帳號的人先用原本的方式登入，到「我的」按「連結 LINE」（mode=link），之後就能直接用 LINE 登入。
// 不用 LINE 給的 Email 自動合併帳號（避免別人用同一個 Email 冒用）
// ────────────────────────────────────────────────

export const LINE_ACCESS_BASE = "https://access.line.me";
export const LINE_API_BASE = "https://api.line.me";

/** 記住這次登入的 state、nonce（httpOnly，10 分鐘） */
export const LINE_STATE_COOKIE = "nuan_line_oauth";
// 只記暫時使用網頁登入的偏好，絕不能用它代替 OAuth state 或 nonce。
export const LINE_WEB_RETRY = "nuan_line_web_retry";
export const LINE_STATE_MAX_AGE = 10 * 60;

/** 沒有 Email 的 LINE 帳號用這個網域當帳號 Email（不會寄信；Email 驗證碼登入也用不了，只能用 LINE 登入） */
export const LINE_PLACEHOLDER_DOMAIN = "line-login.invalid";

export type LineMode = "login" | "link";

export interface LineConfig {
  channelId: string;
  channelSecret: string;
  /** 已經向 LINE 申請到 Email 權限才打開（LINE_LOGIN_REQUEST_EMAIL=1） */
  requestEmail: boolean;
  accessBase: string;
  apiBase: string;
}

type Env = Record<string, string | undefined>;

/** 沒設 LINE_LOGIN_CHANNEL_ID／SECRET 就是還沒開（畫面不顯示 LINE 按鈕） */
export function lineConfig(env: Env = process.env): LineConfig | null {
  const channelId = env.LINE_LOGIN_CHANNEL_ID?.trim();
  const channelSecret = env.LINE_LOGIN_CHANNEL_SECRET?.trim();
  if (!channelId || !channelSecret) return null;
  return {
    channelId,
    channelSecret,
    requestEmail: env.LINE_LOGIN_REQUEST_EMAIL === "1",
    // 只給本機測試指到假的 LINE
    accessBase: (env.LINE_ACCESS_BASE || LINE_ACCESS_BASE).replace(/\/+$/, ""),
    apiBase: (env.LINE_API_BASE || LINE_API_BASE).replace(/\/+$/, ""),
  };
}

export function buildLineAuthorizeUrl(
  cfg: LineConfig,
  opts: { redirectUri: string; state: string; nonce: string; disableAutoLogin?: boolean }
): string {
  const p = new URLSearchParams({
    response_type: "code",
    client_id: cfg.channelId,
    redirect_uri: opts.redirectUri,
    state: opts.state,
    scope: cfg.requestEmail ? "openid profile email" : "openid profile",
    nonce: opts.nonce,
    ui_locales: "zh-TW",
  });
  if (opts.disableAutoLogin) p.set("disable_auto_login", "true");
  return `${cfg.accessBase}/oauth2/v2.1/authorize?${p.toString()}`;
}

/**
 * LINE 的「自動登入」會跳到 LINE App（iOS Universal Links／Android App Links），按完同意再把網址交給手機的
 * 預設瀏覽器打開。這幾種地方的 cookie 跟預設瀏覽器不是同一份，回來的那個瀏覽器沒有我們記的 state，
 * 登入一定接不上（以前顯示「登入時間太久了」，再按幾次都一樣）：
 * - iPhone「加到主畫面」的暖暖（standalone，cookie 跟 Safari 分開）
 * - iPhone 上不是 Safari 的瀏覽器（Chrome、Firefox、FB／IG 等 App 內的瀏覽器；LINE 文件說自動登入只支援 Safari）
 * - Android 的 WebView（暖暖 Android App、FB／IG 等 App 內的瀏覽器）
 * LINE 自己的 App 內瀏覽器不會跳出去，照常自動登入。
 * 這些地方改關掉自動登入（disable_auto_login）：LINE 會在原本的畫面請他輸入 LINE 的 Email 和密碼。
 */
export function lineAutoLoginLeavesBrowser(env: { userAgent: string; standalone: boolean; androidApp?: boolean }): boolean {
  const ua = env.userAgent || "";
  if (env.androidApp) return true;
  if (/\sLine\//i.test(ua)) return false;
  const ios = /iPhone|iPad|iPod/i.test(ua);
  if (ios) {
    if (env.standalone) return true;
    return /CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|FBIOS|Instagram|GSA\/|YaBrowser|DuckDuckGo|Snapchat|MicroMessenger/i.test(ua);
  }
  return /Android/i.test(ua) && /;\s*wv\)/i.test(ua);
}

/** 瀏覽器端：這裡用 LINE 自動登入會不會跳到別的瀏覽器（伺服器上一律 false） */
export function lineAutoLoginLeavesThisBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const standalone = nav.standalone === true || Boolean(window.matchMedia?.("(display-mode: standalone)").matches);
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  const androidApp = Boolean(cap?.isNativePlatform?.() && cap.getPlatform?.() === "android");
  return lineAutoLoginLeavesBrowser({ userAgent: nav.userAgent, standalone, androidApp });
}

/** 「用 LINE 登入」／「連結 LINE」按鈕要去的網址 */
export function lineStartPath(mode: LineMode, next: string, disableAutoLogin: boolean): string {
  const p = new URLSearchParams({ mode, next: safeNext(next) });
  if (disableAutoLogin) p.set("auto", "0");
  return `/api/auth/line/start?${p.toString()}`;
}

/** 登入後要回去的地方：只收站內路徑（/ 開頭、不是 //別的網站） */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next.slice(0, 300);
}

export function lineMode(v: unknown): LineMode {
  return v === "link" ? "link" : "login";
}

export function placeholderEmail(lineUserId: string): string {
  return `line-${lineUserId.toLowerCase().replace(/[^a-z0-9]/g, "")}@${LINE_PLACEHOLDER_DOMAIN}`;
}

/** Apple 登入沒有 Email 時用的網域（apple-login.ts 的 APPLE_PLACEHOLDER_DOMAIN；寫在這裡免得互相 import） */
const APPLE_PLACEHOLDER = "apple-login.invalid";

/** 只用 LINE（或 Apple）登入、沒有真的 Email 的帳號：不寄信、不能解除連結 */
export function isPlaceholderEmail(email: string | null | undefined): boolean {
  const e = email?.toLowerCase() ?? "";
  return Boolean(e && (e.endsWith(`@${LINE_PLACEHOLDER_DOMAIN}`) || e.endsWith(`@${APPLE_PLACEHOLDER}`)));
}

/** 「我的」最上面顯示的登入方式：沒有真的 Email 的帳號顯示「用 LINE 登入」／「用 Apple 登入」 */
export function placeholderLoginLabel(email: string | null | undefined): string | null {
  const e = email?.toLowerCase() ?? "";
  if (e.endsWith(`@${LINE_PLACEHOLDER_DOMAIN}`)) return "用 LINE 登入";
  // Apple 的轉寄地址照樣顯示：在電腦上要用 Email 驗證碼登入時，得知道這個地址
  if (e.endsWith(`@${APPLE_PLACEHOLDER}`)) return "用 Apple 登入";
  return null;
}

/** 失敗時帶回網址的代碼 → 給長輩看的話 */
export const LINE_ERRORS = {
  cancelled: "沒有完成 LINE 登入，可以再試一次。",
  expired: "登入時間太久了，請再按一次「用 LINE 登入」。",
  other_browser: "LINE 可能開了另一個瀏覽器。請在這裡重新登入。",
  failed: "LINE 登入沒有成功，請再試一次，或改用 Email 登入。",
  not_configured: "LINE 登入還沒開放，請先用 Email 或 Google 登入。",
  need_login: "要先登入暖暖，才能連結 LINE。",
  taken: "這個 LINE 已經連結到另一個暖暖帳號了。",
  already_linked: "你的暖暖帳號已經連結了另一個 LINE，請先到「我的」解除連結。",
  email_exists: "這個 LINE 的 Email 已經有暖暖帳號了：請先用 Email 登入，再到「我的」按「連結 LINE」。",
} as const;

export type LineErrorCode = keyof typeof LINE_ERRORS;

export function lineErrorMessage(code: unknown): string | null {
  return typeof code === "string" && Object.prototype.hasOwnProperty.call(LINE_ERRORS, code) ? LINE_ERRORS[code as LineErrorCode] : null;
}

/**
 * 記錄 LINE 登入是在哪一種瀏覽器裡做的（只記類別，不記完整 User-Agent）：
 * LINE 內建瀏覽器、iPhone 的 Chrome、Android App 的 WebView…最常是「有的人成功、有的人失敗」的原因
 */
export function browserKind(ua: string | null | undefined): string {
  const s = ua ?? "";
  const os = /iPhone|iPad|iPod/i.test(s) ? "ios" : /Android/i.test(s) ? "android" : /Macintosh|Windows|Linux/i.test(s) ? "desktop" : "other";
  let app = "browser";
  if (/\bLine\//i.test(s)) app = "line_inapp";
  else if (/NuanNuanApp-iOS/.test(s)) app = "ios_app";
  else if (/FBAN|FBAV|Instagram/i.test(s)) app = "fb_inapp";
  else if (os === "android" && /; wv\)/.test(s)) app = "webview";
  else if (/CriOS/.test(s)) app = "chrome";
  else if (/FxiOS|Firefox/.test(s)) app = "firefox";
  else if (/EdgiOS|Edg\//.test(s)) app = "edge";
  else if (/SamsungBrowser/.test(s)) app = "samsung";
  else if (/Chrome\//.test(s)) app = "chrome";
  else if (/Safari\//.test(s)) app = "safari";
  return `${os}:${app}`;
}
