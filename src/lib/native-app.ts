/**
 * 「現在是不是在 iPhone App 裡」。
 *
 * iPhone App（Capacitor，ios/）只是外殼，打開就載入正式站；它在每個請求的 User-Agent 後面加上
 * IOS_APP_UA_MARKER（capacitor.config.ts 的 ios.appendUserAgent），網站和伺服器都靠這段字認出來。
 *
 * 在 iPhone App 裡要遵守 App Store 規定：
 * - 不能賣數位內容、不能放付款或「去網站升級」的按鈕和字（3.1.1／3.1.3），兌換碼也不行 → 藏起來；
 * - 有第三方登入就要同時給「用 Apple 登入」（4.8）→ 先只留 Email 驗證碼登入；
 *   Google 也不准在 App 內嵌的瀏覽器登入（會顯示 disallowed_useragent）。
 * 網頁版、Android App 都不受影響。
 */
import { useSyncExternalStore } from "react";
import { isIosAppUserAgent } from "./ios-app-ua";
import { PAYMENTS_ENABLED } from "./payments";

export { IOS_APP_UA_MARKER, isIosAppUserAgent } from "./ios-app-ua";

/** 瀏覽器端：在 iPhone App 裡嗎？（伺服器上一律 false） */
export function isIosApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  if (cap?.getPlatform?.() === "ios") return true;
  return isIosAppUserAgent(window.navigator?.userAgent);
}

const noop = () => () => {};

/**
 * React 元件用：伺服器端和第一次 hydrate 時是 false，之後才換成真正的值，不會有 hydration 錯誤。
 * 付款、兌換碼、第三方登入的按鈕用這個決定藏不藏。
 */
export function useIsIosApp(): boolean {
  return useSyncExternalStore(noop, isIosApp, () => false);
}

/**
 * 不能提付費／升級的時候：iPhone App 裡（App Store 3.1.1），或網站整個不收費（payments.ts，預設）。
 * 升級按鈕、/pricing 連結、「升級後…」的字都看這個，不要直接看 isIosApp()。
 */
export function paymentsHidden(): boolean {
  return !PAYMENTS_ENABLED || isIosApp();
}

/** React 元件用的 paymentsHidden()（伺服器端：不收費就是 true） */
export function usePaymentsHidden(): boolean {
  return useSyncExternalStore(noop, paymentsHidden, () => !PAYMENTS_ENABLED);
}

/** 在 iPhone App 裡，方案不夠時只說「目前的方案不能用」，不提升級、不給連結 */
export const IOS_PLAN_LIMIT_MESSAGE = "你目前的方案還不能使用這個功能。";

const UPGRADE_WORDS = /升級|專業版|標準版|基本版|方案|訂閱|付費|pricing/i;

/**
 * 伺服器的錯誤訊息常帶「升級後就能…」：在 iPhone App 裡把提到升級／方案的那幾句拿掉，
 * 整句都是在講升級就換成 IOS_PLAN_LIMIT_MESSAGE。（不用 lookbehind：iOS 15 的 Safari 不支援，整包程式會壞）
 */
export function scrubUpgradeText(text: string): string {
  if (!UPGRADE_WORDS.test(text)) return text;
  const parts = text.match(/[^，。！？；,!?;\n]+[，。！？；,!?;\n]*/g) ?? [];
  const kept = parts.filter((p) => !UPGRADE_WORDS.test(p)).join("").replace(/[，,；;、\s]+$/, "");
  return kept || IOS_PLAN_LIMIT_MESSAGE;
}
