// 使用 AI 功能前的同意（App Store 5.1.2(i)：把個人資料交給第三方 AI 之前，要先說清楚並取得明確同意）。
// 同意記在 profiles.notification_settings.ai_consent = { agreed, at, version }（不用另外加欄位）。
// 這個檔只有規則，沒有畫面、不碰瀏覽器，可以測。

/** 說明文字有實質改變（多了新的 AI 供應商、多送了一種資料）就加 1，大家會再被問一次 */
export const AI_CONSENT_VERSION = 1;

export interface AiConsentSetting {
  agreed: boolean;
  /** ISO 時間 */
  at: string;
  version: number;
}

/** 存著的設定（可能沒有、格式不對、是舊版）→ 現在算不算同意過 */
export function hasAiConsent(setting: unknown): boolean {
  if (!setting || typeof setting !== "object") return false;
  const s = setting as Partial<AiConsentSetting>;
  return s.agreed === true && typeof s.version === "number" && s.version >= AI_CONSENT_VERSION;
}

export function aiConsentSetting(agreed: boolean, now: Date = new Date()): AiConsentSetting {
  return { agreed, at: now.toISOString(), version: AI_CONSENT_VERSION };
}

// 會把使用者的文字、照片、錄音或個人資料送到第三方 AI 的 API（其他的不用問）。
// 新增 AI 路由時要加在這裡（ai-consent.test.ts 會檢查 /api/ai 底下每一支路由都有被歸類）。
const AI_CALLS: { method: string; path: RegExp }[] = [
  { method: "POST", path: /^\/api\/ai\/analyze-food$/ },
  { method: "POST", path: /^\/api\/ai\/analyze-prescription$/ },
  { method: "POST", path: /^\/api\/ai\/chat$/ },
  { method: "POST", path: /^\/api\/ai\/photo-ask$/ },
  { method: "GET", path: /^\/api\/ai\/suggest$/ },
  { method: "POST", path: /^\/api\/ai\/transcribe$/ },
  { method: "POST", path: /^\/api\/ai\/voice-turn$/ },
  { method: "POST", path: /^\/api\/ai\/voice-clone$/ },
  // 出遊回憶影片：單張（MiniMax）、AI 寫口白、試聽口白、多張遊記（配音；PATCH＝重做）、AI 寫每張的一句話、MV 歌詞與歌曲
  { method: "POST", path: /^\/api\/ai\/travel-video$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/script$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/narration$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/montage$/ },
  { method: "PATCH", path: /^\/api\/ai\/travel-video\/montage$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/montage\/script$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/[^/]+\/mv\/lyrics$/ },
  { method: "POST", path: /^\/api\/ai\/travel-video\/[^/]+\/mv$/ },
  { method: "POST", path: /^\/api\/stories\/write$/ },
  { method: "POST", path: /^\/api\/stories\/[^/]+\/voice$/ },
  { method: "POST", path: /^\/api\/scam-check$/ },
  { method: "POST", path: /^\/api\/clinic\/prepare$/ },
  { method: "POST", path: /^\/api\/clinic\/[^/]+\/report$/ },
];

/** 這個請求會不會把資料送到第三方 AI（path 可以帶 ?query） */
export function needsAiConsent(path: string, method: string = "GET"): boolean {
  const clean = path.split("?")[0];
  const m = method.toUpperCase();
  return AI_CALLS.some((c) => c.method === m && c.path.test(clean));
}

/** 沒同意時 API 丟出的訊息 */
export const AI_CONSENT_DECLINED = "這個功能要用到 AI，同意之後才能用喔";

/** 同意畫面的內容（畫面和測試共用） */
export const AI_CONSENT_COPY = {
  title: "用 AI 功能之前，請先看一下",
  intro: "暖暖有些功能是請 AI 幫忙的，例如問暖暖、拍餐點、拍照問暖暖、看診小幫手、這則訊息可疑嗎、說話變文字、影片口白。",
  sentTitle: "用這些功能時，會傳給 AI 的資料",
  sent: [
    "你打的字、說的話（錄音）",
    "你拍的或選的照片",
    "你的稱呼、年齡、有哪些慢性病",
    "今天吃了什麼（給飲食建議時）",
  ],
  whoTitle: "交給誰處理",
  who: "經由邁笙 AI 平台（lk888）交給 Google Gemini；影片和配音另外會用到 MiniMax、豆包、Suno。",
  neverTitle: "不會傳給 AI 的",
  never: "Apple 健康的資料、血壓血糖紀錄、緊急聯絡人、家人的資料。",
  purpose: "這些資料只用來回答你、幫你做出結果，不會拿去做廣告，也不會賣給別人。",
  later: "之後可以到「我的 → 使用設定 → AI 功能的資料」取消同意。",
  agree: "同意，開始使用",
  decline: "先不要",
  withdraw: "取消同意",
} as const;
