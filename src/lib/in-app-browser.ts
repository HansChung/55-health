// ────────────────────────────────────────────────
// App 內建瀏覽器（LINE、Facebook、Instagram、Android App 的 WebView）
// Google 不准在這些地方登入（「錯誤 403：disallowed_useragent」）。長輩多半是在 LINE 裡點連結打開暖暖，
// 按 Google 登入就卡住（2026-12 回報）。LINE 有官方參數 openExternalBrowser=1，可以改用手機的瀏覽器打開
// ────────────────────────────────────────────────

export type InAppBrowser = "line" | "facebook" | "instagram" | "webview";

export function inAppBrowser(ua: string | null | undefined): InAppBrowser | null {
  const s = ua ?? "";
  if (/\bLine\//i.test(s)) return "line";
  if (/Instagram/i.test(s)) return "instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(s)) return "facebook";
  // Android WebView（暖暖的 Android App 也是）
  if (/Android/i.test(s) && /; wv\)/.test(s)) return "webview";
  return null;
}

/** LINE 內建瀏覽器打開這個網址時，會改用手機的瀏覽器（Safari／Chrome）打開 */
export function lineExternalUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set("openExternalBrowser", "1");
  return url.toString();
}
