// ────────────────────────────────────────────────
// 功能目錄：首頁的生活羅盤、類別頁、全部功能、找功能都從這裡讀（名稱、圖示、分類）
// 分類只有一套：羅盤中間的「問暖暖」＋五個方向（MENU_CATEGORIES）；一個功能只會在一個地方
// 能不能用（後台開關、方案）由 page.tsx 給每個 id 一個動作；沒給動作的就不顯示
// 新功能：加一個 MenuId、在 MENU_ITEMS 寫名稱、放進一個類別，再到 page.tsx 接上動作
// ────────────────────────────────────────────────

import { blueprintDim } from "@/lib/smart-blueprint";
import type { SmartDimension } from "@/lib/smart";

export type MenuId =
  | "clinic" | "health_metrics" | "apple_health" | "chronic" | "exercise" | "weekly_report"
  | "ask" | "voice" | "photo_ask"
  | "travel_video" | "greeting_video" | "greeting_card" | "stories" | "travel_map"
  | "weather" | "deals" | "study_tours" | "study_passport" | "blueprint" | "book"
  | "caregiver" | "scam_check" | "emergency_card" | "iot" | "family" | "business_card" | "birthdays" | "voice_notes"
  | "brain_game" | "achievements" | "smart";

export interface MenuItem {
  label: string;
  emoji: string;
  /** 一行說明（全部功能頁用） */
  desc: string;
  /** 找功能用的別名（名稱、說明裡沒有的說法，例如「詐騙」） */
  keywords?: string[];
}

export const MENU_ITEMS: Record<MenuId, MenuItem> = {
  clinic: { label: "看診小幫手", emoji: "🩺", desc: "回診提醒、看懂報告", keywords: ["看醫生", "醫院", "回診", "掛號", "檢驗", "報告"] },
  health_metrics: { label: "血壓血糖", emoji: "📈", desc: "記錄和看趨勢", keywords: ["量血壓", "血糖", "體重", "趨勢"] },
  // 只在 iPhone App 出現（page.tsx 只在有 Apple 健康外掛時給動作）；App 審查 2.5.1 要求畫面上清楚標出 HealthKit 功能
  apple_health: { label: "Apple 健康", emoji: "💗", desc: "連接 iPhone「健康」App", keywords: ["HealthKit", "健康App", "健康 App", "iPhone 健康", "手錶", "Apple Watch", "睡眠", "心跳"] },
  chronic: { label: "慢性病用藥", emoji: "💊", desc: "病史、藥物時間", keywords: ["吃藥", "藥", "用藥", "高血壓", "糖尿病"] },
  exercise: { label: "運動記錄", emoji: "🚶", desc: "散步、太極", keywords: ["走路", "散步", "運動", "步數", "走幾步"] },
  weekly_report: { label: "每週報告", emoji: "📊", desc: "這週吃得怎樣", keywords: ["飲食", "吃飯", "報告"] },
  ask: { label: "問暖暖", emoji: "💬", desc: "打字或用說的", keywords: ["問問題", "打字", "聊天"] },
  voice: { label: "跟暖暖聊聊", emoji: "🎙️", desc: "按著說話", keywords: ["說話", "聊天", "語音"] },
  photo_ask: { label: "拍照問暖暖", emoji: "🔍", desc: "花草、古蹟、菜單", keywords: ["拍照", "照片", "看不懂", "植物", "菜單"] },
  travel_video: { label: "出遊影片", emoji: "🎬", desc: "照片變影片、遊記", keywords: ["影片", "遊記", "MV", "年度回憶", "出遊"] },
  greeting_video: { label: "祝福影片", emoji: "🎁", desc: "生日、過年送家人", keywords: ["生日", "過年", "祝福"] },
  greeting_card: { label: "祝福卡片", emoji: "💌", desc: "做一張卡片傳 LINE", keywords: ["卡片", "賀卡", "早安圖", "長輩圖", "祝福圖", "生日卡", "母親節", "父親節", "中秋", "早日康復"] },
  stories: { label: "我的故事集", emoji: "📖", desc: "回憶錄、有聲書", keywords: ["回憶", "回憶錄", "故事", "錄音", "有聲書"] },
  travel_map: { label: "旅遊地圖", emoji: "🗺️", desc: "去過台灣哪些縣市", keywords: ["地圖", "去過", "縣市", "足跡", "環島", "玩過", "走過", "旅行", "旅遊"] },
  weather: { label: "今天天氣", emoji: "🌤️", desc: "幾度、下雨、穿什麼", keywords: ["天氣", "下雨", "氣溫", "溫度", "帶傘", "空氣", "穿什麼", "冷不冷", "熱不熱"] },
  deals: { label: "在地好康", emoji: "🛍️", desc: "合作店家的優惠、活動", keywords: ["好康", "優惠", "折扣", "特價", "便宜", "店家", "合作", "團購"] },
  study_tours: { label: "研學團", emoji: "🧭", desc: "報名、集章", keywords: ["旅遊", "報名", "出遊", "參加活動"] },
  study_passport: { label: "研學護照", emoji: "🏮", desc: "章和結業證書", keywords: ["集章", "證書", "護照"] },
  blueprint: { label: "圓夢藍圖", emoji: "✨", desc: "點亮 SMART 光點", keywords: ["光點", "SMART", "目標"] },
  book: { label: "書本練習", emoji: "📚", desc: "一拍、二問、三記下", keywords: ["書", "上課", "練習", "學"] },
  caregiver: { label: "家人狀況", emoji: "👨‍👩‍👧", desc: "看長輩、輸入邀請碼", keywords: ["邀請碼", "看爸媽", "長輩"] },
  scam_check: { label: "可疑訊息", emoji: "🛡️", desc: "截圖給暖暖看", keywords: ["詐騙", "防詐", "簡訊", "LINE", "假訊息", "165"] },
  emergency_card: { label: "緊急聯絡卡", emoji: "🆘", desc: "血型、過敏、打給家人", keywords: ["緊急", "求救", "求助", "救護車", "119", "血型", "過敏", "聯絡人", "SOS", "昏倒", "小卡"] },
  voice_notes: { label: "家人的話", emoji: "💌", desc: "家人錄給你的話", keywords: ["語音", "留言", "錄音", "家人說", "女兒", "兒子", "孫子", "想念", "聽聽"] },
  birthdays: { label: "家人生日", emoji: "🎂", desc: "快到了提醒你", keywords: ["生日", "壽星", "慶生", "農曆", "國曆", "蛋糕", "紅包", "幾歲", "大壽", "祝壽"] },
  iot: { label: "居家守護", emoji: "🏠", desc: "感測器通知家人", keywords: ["感測器", "跌倒", "居家"] },
  family: { label: "家人共享", emoji: "🤝", desc: "邀請家人", keywords: ["邀請家人", "分享", "家人"] },
  business_card: { label: "數位名片", emoji: "📇", desc: "掃一下就認識我", keywords: ["名片", "QR", "自我介紹"] },
  brain_game: { label: "每日一題", emoji: "🧩", desc: "算錢、記數字、成語", keywords: ["遊戲", "腦力", "算錢", "成語"] },
  achievements: { label: "健康成就", emoji: "🏅", desc: "徽章、連續天數", keywords: ["徽章", "成就"] },
  smart: { label: "幸福檢測", emoji: "🧠", desc: "智慧幸福指數", keywords: ["幸福", "檢測", "問卷"] },
};

/** 每個功能的動作（page.tsx 給）；沒給＝後台關掉，不顯示 */
export type MenuActions = Partial<Record<MenuId, () => void>>;

// ── 類別：書本第三章 SMART RADAR 的五個方向（顏色照書），中間是暖暖 ──
// 畫面上只寫長輩看得懂的名字（家人朋友…），SMART 字母留在書本那邊

export type CategoryKey = "center" | SmartDimension;

export interface MenuCategory {
  key: CategoryKey;
  /** 長輩看得懂的類別名（大字） */
  label: string;
  /** 類別自己的圖示（跟功能的圖示不重複） */
  emoji: string;
  color: string;
  desc: string;
  /** 類別頁上面先排的 */
  items: MenuId[];
  /** 排在「比較少用的」下面（類別裡東西多才分） */
  less: MenuId[];
}

/** 羅盤中間的暖暖：不知道在哪裡就問 */
export const COMPASS_CENTER: MenuCategory = {
  key: "center", label: "問暖暖", emoji: "🍊", color: "var(--primary)", desc: "不知道在哪裡？直接問暖暖",
  items: ["ask", "voice", "photo_ask"], less: [],
};

const direction = (key: SmartDimension, emoji: string, label: string, desc: string, items: MenuId[], less: MenuId[] = []): MenuCategory =>
  ({ key, label, emoji, color: blueprintDim(key).color, desc, items, less });

/** 順時針排：從上面開始 */
export const COMPASS_DIRECTIONS: MenuCategory[] = [
  direction("S", "💞", "家人朋友", "跟家人朋友聯絡、分享", ["caregiver", "voice_notes", "birthdays", "family", "greeting_video"], ["business_card", "greeting_card"]),
  direction("M", "🎞️", "回憶故事", "留下故事、照片和影片", ["stories", "travel_video", "travel_map", "blueprint", "smart"]),
  direction("A", "👟", "出門運動", "看天氣、走出門、動一動", ["weather", "exercise", "study_tours", "deals", "achievements"], ["study_passport"]),
  direction("R", "❤️", "健康平安", "顧身體、防詐騙", ["health_metrics", "apple_health", "chronic", "clinic", "scam_check"], ["emergency_card", "weekly_report", "iot"]),
  direction("T", "💡", "學新東西", "練習用手機、動動腦", ["book", "brain_game"]),
];

/** 全部類別（問暖暖排第一）：全部功能頁、找功能的順序都照這個 */
export const MENU_CATEGORIES: MenuCategory[] = [COMPASS_CENTER, ...COMPASS_DIRECTIONS];

export const categoryItems = (c: MenuCategory): MenuId[] => [...c.items, ...c.less];

/** 所有功能照類別排好的順序 */
export const MENU_ORDER: MenuId[] = MENU_CATEGORIES.flatMap(categoryItems);

export function findCategory(key: string | null | undefined): MenuCategory | null {
  return MENU_CATEGORIES.find((c) => c.key === key) ?? null;
}

// ── 羅盤的版面（純計算）：單位是「羅盤寬度的 %」，高度照方向數量算，上下留白一樣多 ──

/** 方向按鈕中心離羅盤中心多遠 */
export const COMPASS_RADIUS = 34.5;
/** 方向按鈕的寬、高；中間暖暖的直徑 */
export const COMPASS_BUTTON = { width: 30, height: 23 };
export const COMPASS_CENTER_SIZE = 31;
const COMPASS_MARGIN = 1.5;

export interface CompassLayout {
  /** 羅盤高度（寬度是 100） */
  height: number;
  /** 圓心 */
  cx: number;
  cy: number;
  /** 每個方向按鈕的中心，照 COMPASS_DIRECTIONS 的順序（從正上方順時針平均排） */
  spots: { x: number; y: number }[];
}

/**
 * 方向按鈕平均排在同一個圓環上（每顆的中心都在環上，大小一樣）。
 * 五個方向是五邊形，上下不對稱，所以高度和圓心照實際佔的範圍算：按鈕不會超出羅盤，上下留白也一樣。
 * 取到小數兩位：伺服器和瀏覽器算出來的最後一位會不一樣（hydration 對不上）
 */
export function compassLayout(count: number): CompassLayout {
  const at = (v: number) => Math.round(v * 100) / 100;
  const n = Math.max(0, Math.floor(count));
  const rel = Array.from({ length: n }, (_, i) => {
    const angle = (i / n) * 2 * Math.PI;
    return { x: COMPASS_RADIUS * Math.sin(angle), y: -COMPASS_RADIUS * Math.cos(angle) };
  });
  const half = COMPASS_BUTTON.height / 2;
  const top = Math.min(-COMPASS_RADIUS, ...rel.map((p) => p.y - half));
  const bottom = Math.max(COMPASS_RADIUS, ...rel.map((p) => p.y + half));
  const cy = COMPASS_MARGIN - top;
  return {
    height: at(bottom - top + COMPASS_MARGIN * 2),
    cx: 50,
    cy: at(cy),
    spots: rel.map((p) => ({ x: at(50 + p.x), y: at(cy + p.y) })),
  };
}

/** 找功能時比對用：去掉空白和標點、英文轉小寫 */
function normalizeSearch(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/[\s,.!?;:'"()~\-、，。！？；：「」『』（）・…～]/g, "");
}

const searchTerms = (id: MenuId): string[] =>
  [MENU_ITEMS[id].label, ...(MENU_ITEMS[id].keywords ?? [])].map(normalizeSearch).filter((t) => t.length >= 2);

/**
 * 一句話裡提到哪些功能（「我想量血壓」→ 血壓血糖）：話裡有功能名稱或別名才算。
 * 提到的字越長越前面（「高血壓」比「報告」明確），一樣長照目錄順序；只回 available 裡的。
 */
export function menuMentions(text: string, available: MenuId[]): MenuId[] {
  const q = normalizeSearch(text);
  if (!q) return [];
  const hits: { id: MenuId; len: number }[] = [];
  for (const id of MENU_ORDER) {
    if (!available.includes(id)) continue;
    const len = Math.max(0, ...searchTerms(id).filter((t) => q.includes(t)).map((t) => t.length));
    if (len > 0) hits.push({ id, len });
  }
  return hits.sort((a, b) => b.len - a.len).map((h) => h.id);
}

/**
 * 找功能：打字（「血壓」）或說一整句（「我想量血壓」）都找得到。
 * 名稱／說明／別名裡有打的字，或打的話裡有功能名稱／別名，就算找到。照目錄順序，只回 available 裡的。
 */
export function searchMenu(query: string, available: MenuId[]): MenuId[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  const mentioned = menuMentions(query, available);
  return MENU_ORDER.filter((id) => {
    if (!available.includes(id)) return false;
    const item = MENU_ITEMS[id];
    const haystack = normalizeSearch([item.label, item.desc, ...(item.keywords ?? [])].join(" "));
    return haystack.includes(q) || mentioned.includes(id);
  });
}
