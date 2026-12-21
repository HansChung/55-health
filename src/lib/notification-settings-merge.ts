// profiles.notification_settings 是一包 jsonb，好幾個地方都會寫（提醒通知頁、首頁報平安／天氣卡、
// 推播開關、伺服器的暫停報平安）。PATCH /api/profile 以前整包覆蓋：拿著舊資料的畫面存一個開關，
// 就把別處剛開的報平安、天氣洗掉（2026-12-18 正式站真的發生過）。
// 現在伺服器一層一層合併：送來的每一項整個換掉，沒送的項目照舊。

type Settings = Record<string, unknown>;

/** 現在存的 + 這次送來的：送來的項目（例如 daily_checkin）整個取代，其他項目留著 */
export function mergeNotificationSettings(current: unknown, incoming: Settings): Settings {
  const base = current && typeof current === "object" && !Array.isArray(current) ? (current as Settings) : {};
  return { ...base, ...incoming };
}
