/**
 * 認出「iPhone App」的 User-Agent（純函式，伺服器和瀏覽器都能用）。React hook 在 native-app.ts。
 * capacitor.config.ts 的 ios.appendUserAgent 會把 IOS_APP_UA_MARKER 加在每個請求的 User-Agent 後面。
 */

export const IOS_APP_UA_MARKER = "NuanNuanApp-iOS";

export function isIosAppUserAgent(ua: string | null | undefined): boolean {
  return typeof ua === "string" && ua.includes(IOS_APP_UA_MARKER);
}
