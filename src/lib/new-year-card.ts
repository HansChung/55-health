// ────────────────────────────────────────────────
// 首頁的 2027 新年賀卡（網頁版限定，到 2027/1/7 台北時間結束）
// iPhone App 裡不顯示：App 審查期間首頁不要多東西，賀卡上的品牌（55plus.ai）也和 App 名稱不同
// ────────────────────────────────────────────────

/** 最後一天（台北）過完的那一刻：2027/1/8 00:00 台北 */
export const NEW_YEAR_CARD_END = Date.parse("2027-01-07T16:00:00Z");

/** 這支手機按過「知道了」就不再出現 */
export const NEW_YEAR_CARD_DONE_KEY = "nuannuan_newyear_2027_done";

export const NEW_YEAR_CARD_IMAGE = "/greetings/newyear-2027.jpg";

export const NEW_YEAR_CARD_ALT = "55plus.ai 2027 新年賀卡：羊年迎新・幸福同行，新年快樂";

export const NEW_YEAR_CARD_TEXT = [
  "感謝每一位陪伴與支持 55plus.ai 的夥伴，讓我們在這一年裡，持續以科技傳遞溫暖，為熟齡生活創造更多美好的可能。",
  "迎接 2027 年，我們將帶著初心與熱情，讓智慧融入日常，讓陪伴不受年齡限制。",
  "願新的一年，人人健康、生活精彩、心中有光。",
  "55plus.ai 敬祝大家新年快樂，幸福常在！",
];

export function newYearCardVisible(opts: { now: number; iosApp: boolean; dismissed: boolean }): boolean {
  return !opts.iosApp && !opts.dismissed && opts.now < NEW_YEAR_CARD_END;
}
