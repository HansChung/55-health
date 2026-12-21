/**
 * 網站要不要收費（2026-12-21 起預設不收費：老闆說「App 不要收費、收費的頁面拿掉」）。
 *
 * 不收費時（預設）：網頁版也和 iPhone App 一樣，看不到 /pricing、升級按鈕和「升級後…」的字，
 * /api/stripe/checkout 一律拒絕。方案（免費版／專業版）還在：專業版由管理員在後台
 * 「方案與次數 → 個人功能開通」或兌換碼開給特定會員（例如研學團團員）。
 *
 * 要重新開放付費：在 Vercel 設 NEXT_PUBLIC_PAYMENTS_ENABLED=1 再重新部署（NEXT_PUBLIC_ 是建置時寫進程式的）。
 * 純函式檔，伺服器和瀏覽器都能 import。
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "1";
