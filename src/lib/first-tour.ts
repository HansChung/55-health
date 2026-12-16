// ────────────────────────────────────────────────
// 第一次打開的帶路（純函式，畫面在 components/first-tour.tsx）
// 首頁真的按鈕一個一個圈起來講：報平安 → 羅盤 → 問暖暖 → 拍餐點 → 找不到。
// 圈的是 data-tour="…" 的元素；畫面上沒有（例如沒開報平安）就跳過那一步。
// 每個人每台裝置只自動出現一次；「我的 → 重新看教學」可以再看。
// ────────────────────────────────────────────────

export type TourTarget = "checkin" | "compass" | "ask" | "camera" | "search";

export interface TourStep {
  id: "welcome" | TourTarget | "done";
  /** 要圈起來的元素（data-tour 的值）；沒有 = 畫面正中間的對話框 */
  target?: TourTarget;
  title: string;
  body: string;
}

/**
 * 字要短（測試會擋）：320×640 開大字時，羅盤（約 240 px 高）和對話框要一起放得下，
 * 所以圈東西的步驟標題 ≤ 8 字一行、說明 ≤ 12 字兩行；開頭和結尾在畫面正中間，可以長一點。
 */
export const TOUR_STEPS: TourStep[] = [
  { id: "welcome", title: "我是暖暖", body: "帶你看一下怎麼用，只要一分鐘。" },
  { id: "checkin", target: "checkin", title: "每天按一下", body: "家人就知道你今天平安。" },
  { id: "compass", target: "compass", title: "想做什麼，按這裡", body: "功能都分在這五個按鈕裡。" },
  { id: "ask", target: "ask", title: "不會用，就問暖暖", body: "打字或用說的都可以。" },
  { id: "camera", target: "camera", title: "吃飯前，拍一下", body: "暖暖幫你看吃了多少。" },
  { id: "search", target: "search", title: "找不到的時候", body: "在這裡打字或用說的。" },
  { id: "done", title: "好了！", body: "現在按一個大按鈕試試看。想再看一次，到「我的」按「重新看教學」。" },
];

/**
 * 這次要走的步驟：畫面上找不到的目標就拿掉。
 * `available` = 這次畫面上看得到的目標（大小 > 0）。
 */
export function tourStepsFor(available: Iterable<TourTarget>): TourStep[] {
  const has = new Set(available);
  return TOUR_STEPS.filter((s) => !s.target || has.has(s.target));
}

const KEY_PREFIX = "nuannuan_tour_done_";
export const TOUR_VOICE_KEY = "nuannuan_tour_voice";

/** 每個帳號各記一次（同一支手機換人登入，新的人也會看到） */
export function tourStorageKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

/** 這個帳號在這台裝置看過帶路了沒（無痕模式讀不到就當看過，免得每次都跳出來） */
export function tourSeen(userId: string): boolean {
  try {
    return localStorage.getItem(tourStorageKey(userId)) !== null;
  } catch {
    return true;
  }
}

export function markTourSeen(userId: string): void {
  try {
    localStorage.setItem(tourStorageKey(userId), new Date().toISOString());
  } catch { /* 無痕模式 */ }
}

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** 圈圈比元素大一點，不要貼著字 */
export const SPOT_PAD = 8;
/** 對話框離圈圈、離螢幕邊的距離 */
const GAP = 14;

/**
 * 對話框放哪裡：圈圈下面放得下就放下面，不然放上面；都放不下（元素很高）就貼底。
 * 回傳對話框的 top（px，視窗座標）。
 */
export function placeCard(spot: Rect, cardHeight: number, viewportHeight: number): { top: number; side: "below" | "above" | "bottom" } {
  const spotTop = spot.top - SPOT_PAD;
  const spotBottom = spot.top + spot.height + SPOT_PAD;
  if (spotBottom + GAP + cardHeight + GAP <= viewportHeight) return { top: spotBottom + GAP, side: "below" };
  if (spotTop - GAP - cardHeight >= GAP) return { top: spotTop - GAP - cardHeight, side: "above" };
  return { top: Math.max(GAP, viewportHeight - cardHeight - GAP), side: "bottom" };
}

/** 念給長輩聽的句子 */
export function tourSpeech(step: TourStep): string {
  return `${step.title}。${step.body}`;
}
