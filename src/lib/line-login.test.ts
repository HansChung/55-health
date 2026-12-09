import { describe, it, expect } from "vitest";
import {
  browserKind,
  buildLineAuthorizeUrl,
  isPlaceholderEmail,
  lineAutoLoginLeavesBrowser,
  lineConfig,
  lineErrorMessage,
  lineStartPath,
  lineMode,
  placeholderEmail,
  safeNext,
} from "./line-login";

describe("LINE 登入：設定", () => {
  it("沒設 Channel ID／Secret 就是還沒開", () => {
    expect(lineConfig({})).toBeNull();
    expect(lineConfig({ LINE_LOGIN_CHANNEL_ID: "123" })).toBeNull();
    const cfg = lineConfig({ LINE_LOGIN_CHANNEL_ID: " 123 ", LINE_LOGIN_CHANNEL_SECRET: "s" });
    expect(cfg).toMatchObject({ channelId: "123", channelSecret: "s", requestEmail: false, accessBase: "https://access.line.me", apiBase: "https://api.line.me" });
  });
  it("同意畫面網址：申請到 Email 權限才要 email", () => {
    const base = { LINE_LOGIN_CHANNEL_ID: "123", LINE_LOGIN_CHANNEL_SECRET: "s" };
    const opts = { redirectUri: "https://nuan55.com/api/auth/line/callback", state: "st", nonce: "no" };
    const u = new URL(buildLineAuthorizeUrl(lineConfig(base)!, opts));
    expect(u.origin + u.pathname).toBe("https://access.line.me/oauth2/v2.1/authorize");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({
      response_type: "code", client_id: "123", redirect_uri: opts.redirectUri, state: "st", nonce: "no", scope: "openid profile",
    });
    const withEmail = new URL(buildLineAuthorizeUrl(lineConfig({ ...base, LINE_LOGIN_REQUEST_EMAIL: "1" })!, opts));
    expect(withEmail.searchParams.get("scope")).toBe("openid profile email");
  });
});

describe("LINE 登入：安全", () => {
  it("登入後只回站內路徑", () => {
    expect(safeNext("/?open=stories")).toBe("/?open=stories");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(lineMode("link")).toBe("link");
    expect(lineMode("admin")).toBe("login");
  });
  it("沒有 Email 的 LINE 帳號用假地址（不寄信）", () => {
    const e = placeholderEmail("U4af4980629abc");
    expect(e).toBe("line-u4af4980629abc@line-login.invalid");
    expect(isPlaceholderEmail(e)).toBe(true);
    expect(isPlaceholderEmail("someone@gmail.com")).toBe(false);
    expect(isPlaceholderEmail(null)).toBe(false);
  });
  it("錯誤代碼 → 給長輩看的話；不認得的代碼不顯示", () => {
    expect(lineErrorMessage("email_exists")).toContain("先用 Email 登入");
    expect(lineErrorMessage("taken")).toContain("另一個暖暖帳號");
    expect(lineErrorMessage("<script>")).toBeNull();
  });
});

describe("LINE 登入：瀏覽器類別", () => {
  it("分得出 LINE 內建瀏覽器、iPhone Chrome、Android WebView", () => {
    expect(browserKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0")).toBe("ios:line_inapp");
    expect(browserKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1")).toBe("ios:chrome");
    expect(browserKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toBe("ios:safari");
    expect(browserKind("Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36")).toBe("android:webview");
    expect(browserKind("Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36")).toBe("android:chrome");
    expect(browserKind(null)).toBe("other:browser");
  });
});

describe("LINE 自動登入會不會跳到別的瀏覽器", () => {
  const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const iosChrome = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
  const iosLine = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0";
  const iosFb = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.38.109]";
  const androidChrome = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const androidWv = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
  const androidLine = `${androidWv} Line/14.20.0`;
  const desktop = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const leaves = (userAgent: string, standalone = false, androidApp = false) =>
    lineAutoLoginLeavesBrowser({ userAgent, standalone, androidApp });

  it("iPhone Safari、LINE 裡的瀏覽器、Android Chrome、電腦：照常自動登入", () => {
    expect(leaves(safari)).toBe(false);
    expect(leaves(iosLine)).toBe(false);
    expect(leaves(androidLine)).toBe(false);
    expect(leaves(androidChrome)).toBe(false);
    expect(leaves(androidChrome, true)).toBe(false);
    expect(leaves(desktop)).toBe(false);
  });
  it("iPhone 主畫面的暖暖、iPhone 的 Chrome／FB、Android WebView 與暖暖 Android App：關掉自動登入", () => {
    expect(leaves(safari, true)).toBe(true);
    expect(leaves(iosChrome)).toBe(true);
    expect(leaves(iosFb)).toBe(true);
    expect(leaves(androidWv)).toBe(true);
    expect(leaves(androidChrome, false, true)).toBe(true);
  });
  it("開始登入的網址", () => {
    expect(lineStartPath("login", "/", false)).toBe("/api/auth/line/start?mode=login&next=%2F");
    expect(lineStartPath("link", "/", true)).toBe("/api/auth/line/start?mode=link&next=%2F&auto=0");
    expect(lineStartPath("login", "//evil.com", false)).toBe("/api/auth/line/start?mode=login&next=%2F");
  });
  it("關掉自動登入時同意畫面網址帶 disable_auto_login", () => {
    const cfg = lineConfig({ LINE_LOGIN_CHANNEL_ID: "123", LINE_LOGIN_CHANNEL_SECRET: "s" })!;
    const opts = { redirectUri: "https://nuan55.com/api/auth/line/callback", state: "st", nonce: "no" };
    expect(new URL(buildLineAuthorizeUrl(cfg, opts)).searchParams.has("disable_auto_login")).toBe(false);
    expect(new URL(buildLineAuthorizeUrl(cfg, { ...opts, disableAutoLogin: true })).searchParams.get("disable_auto_login")).toBe("true");
  });
  it("接不回來有自己的說明", () => {
    expect(lineErrorMessage("other_browser")).toContain("另一個瀏覽器");
  });
});
