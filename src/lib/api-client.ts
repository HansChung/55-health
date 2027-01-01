/**
 * 前端 API 客戶端 — 統一處理 fetch 邏輯
 * 在 Capacitor 環境用 NEXT_PUBLIC_API_URL 指向後端
 */

import { AI_CONSENT_DECLINED, needsAiConsent } from "./ai-consent";
import { ensureAiConsent } from "./ai-consent-client";
import type { BookSettings, ChapterOverrides } from "./chapter-content";
import type { VideoCommentsView, VideoReaction } from "./video-comments";
import type {
  MontageMusicId,
  MvLanguageId,
  MvStyleId,
  MvVocal,
  MyVoiceStatus,
  NarrationAccentId,
  NarrationVoiceChoice,
  TravelNarration,
  TravelVideo,
  TravelVideoQuota,
  TravelVideoStyleId,
} from "./travel-video";
import type {
  AdminStudyTour,
  AdminStudyTourRegistration,
  AdminStudyTourStop,
  StudyTourBroadcast,
  StudyTourElder,
  StudyTourRow,
  StudyTourStampResult,
  StudyTourView,
} from "./study-tours";
import { paymentsHidden, scrubUpgradeText } from "./native-app";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

interface FetchOptions extends RequestInit {
  json?: unknown;
  /** 逾時毫秒數，預設 15 秒。網路掛起時不會無限等待 */
  timeoutMs?: number;
  /** 額外重試次數（僅對 GET 生效），預設 GET=2、其他=0。重試只發生在網路錯誤/逾時/5xx，不重試 4xx */
  retries?: number;
  /** 這個請求會把資料交給 AI 而且是畫面自己載入的（不是使用者按的）：還沒同意就不跳出來問，直接當作失敗 */
  aiConsentSilent?: boolean;
}


/** iPhone App 裡報平安、按「已吃」之後叫主畫面小工具重讀（網頁版什麼都不做） */
function refreshWidgets<T>(result: T): T {
  if (typeof window !== "undefined") {
    import("./device-link").then((m) => m.reloadWidgets()).catch(() => undefined);
  }
  return result;
}

/** 這支手機在「今天天氣」選過的縣市（weather-screen 的 nuannuan_weather_county）；沒有就 null */
function deviceWeatherCounty(): string | null {
  try {
    return typeof window !== "undefined" ? localStorage.getItem("nuannuan_weather_county") : null;
  } catch {
    return null;
  }
}

/** 「我的 → 已連結的裝置」的一列 */
export interface LinkedDevice {
  id: string;
  kind: "iphone" | "watch";
  label: string;
  createdAt: string;
  lastUsedAt: string;
}

export class ApiError extends Error {
  status: number;
  data: unknown;
  /** 是否為網路/逾時等「連線層」錯誤（非伺服器回應的業務錯誤） */
  isNetwork: boolean;
  constructor(message: string, opts: { status?: number; data?: unknown; isNetwork?: boolean } = {}) {
    // iPhone App 裡不能叫人去升級（App Store 3.1.1）：伺服器訊息裡講升級的句子拿掉
    super(paymentsHidden() ? scrubUpgradeText(message) : message);
    this.name = "ApiError";
    this.status = opts.status ?? 0;
    this.data = opts.data ?? null;
    this.isNetwork = opts.isNetwork ?? false;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { json, headers, timeoutMs = 15000, retries, aiConsentSilent, ...rest } = options;
  const method = (rest.method ?? "GET").toUpperCase();
  // 會把資料交給第三方 AI 的請求：先確定使用者同意過（App Store 5.1.2(i)），沒同意就不送出
  if (needsAiConsent(path, method) && !(await ensureAiConsent({ silent: aiConsentSilent }))) {
    throw new ApiError(AI_CONSENT_DECLINED, { status: 403, data: { aiConsent: true } });
  }
  // 預設：只有 GET 自動重試（POST/PATCH/DELETE 重試可能造成重複寫入，不安全）
  const maxRetries = retries ?? (method === "GET" ? 2 : 0);

  const init: RequestInit = {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };
  if (json !== undefined) init.body = JSON.stringify(json);

  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${API_BASE}${path}`, { ...init, signal: controller.signal });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const apiErr = new ApiError(data?.error || `HTTP ${res.status}`, {
          status: res.status,
          data,
        });
        // 4xx 是用戶端錯誤（如未登入、配額用完），重試無意義 → 直接拋
        if (res.status < 500) throw apiErr;
        // 5xx 伺服器錯誤 → 記下來，可重試
        lastError = apiErr;
      } else {
        return data as T;
      }
    } catch (e) {
      clearTimeout(timer);
      // 已是業務錯誤（4xx）直接往外拋，不重試
      if (e instanceof ApiError && !e.isNetwork && e.status >= 400 && e.status < 500) {
        throw e;
      }
      // AbortError（逾時）或 fetch 連線失敗 → 視為網路錯誤，可重試
      const isTimeout = e instanceof DOMException && e.name === "AbortError";
      lastError = new ApiError(
        isTimeout ? "連線逾時" : "網路連線失敗",
        { isNetwork: true }
      );
    }

    // 還有重試機會 → 指數退避（0.5s、1s）後再試
    if (attempt < maxRetries) {
      await sleep(500 * Math.pow(2, attempt));
    }
  }

  throw lastError ?? new ApiError("網路連線失敗", { isNetwork: true });
}

export const api = {
  // AI
  // 看圖模型會先「思考」，實測約 10～15 秒 → 逾時放寬，避免還在辨識就被判逾時
  /** 照片：photoPayload() 給的 { photoPath }（直傳 Supabase）或 { imageBase64, mimeType }（舊方式） */
  analyzeFood: (photo: PhotoInput) =>
    apiFetch<{
      result: import("./ai/gemini").FoodAnalysisResult;
      quota: { used: number; limit: number; tier: string };
    }>("/api/ai/analyze-food", { method: "POST", json: photo, timeoutMs: 45000 }),

  /** fresh＝「換一個建議」：伺服器不用快取、一定重新產生 */
  getSuggestion: (opts: { fresh?: boolean; auto?: boolean } = {}) =>
    apiFetch<{ suggestion: AiSuggestion; limited?: boolean }>(opts.fresh ? "/api/ai/suggest?fresh=1" : "/api/ai/suggest", { aiConsentSilent: opts.auto }),

  // 出遊回憶影片（MiniMax）；列表會順便同步進行中的影片，做好時要轉存影片 → 給長一點的逾時
  listTravelVideos: () =>
    apiFetch<{
      videos: TravelVideo[];
      quota: TravelVideoQuota;
      montage_quota?: TravelVideoQuota;
      mv_quota?: TravelVideoQuota;
      enabled: boolean;
    }>(
      "/api/ai/travel-video",
      { timeoutMs: 60000, retries: 0 }
    ),

  // 多張照片遊記：AI 一次看全部照片、每張寫一句（看圖約 10～20 秒）
  /** 照片：photoPaths（直傳 Supabase）或 images（data URL，直傳失敗時） */
  writeTravelMontageScript: (input: ({ photoPaths: string[] } | { images: string[] }) & { place?: string }) =>
    apiFetch<{ lines: string[] }>("/api/ai/travel-video/montage/script", {
      method: "POST",
      json: input,
      timeoutMs: 55000,
    }),

  // 建立遊記（照片上傳＋開始配音）；逾時要比伺服器 maxDuration 長
  createTravelMontage: (input: ({ photoPaths: string[] } | { images: string[] }) & {
    sizes: { width: number; height: number }[];
    lines: string[];
    voice: NarrationVoiceChoice;
    accent?: NarrationAccentId;
    /** 配樂；null＝不要音樂 */
    music: MontageMusicId | null;
    place?: string;
  }) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>("/api/ai/travel-video/montage", {
      method: "POST",
      json: input,
      timeoutMs: 70000,
    }),

  // 年度回憶影片：候選照片（今年／去年）、建立（照片複製好就回來，剪輯在背景做）
  yearlyCandidates: (year?: number) =>
    apiFetch<{
      year: number;
      years: number[];
      candidates: import("./travel-yearly").YearlyCandidate[];
      defaultPicks: string[];
      quota: TravelVideoQuota;
    }>(`/api/ai/travel-video/yearly${year ? `?year=${year}` : ""}`, { timeoutMs: 30000 }),
  // 研學團共享相簿、全團遊記影片
  tourAlbum: (tourId: string) =>
    apiFetch<{ album: import("./tour-album").TourAlbumView }>(`/api/study-tours/${tourId}/album`),
  addTourAlbumPhoto: (tourId: string, photo: { photoPath: string; width: number; height: number }) =>
    apiFetch<{ album: import("./tour-album").TourAlbumView }>(`/api/study-tours/${tourId}/album`, { method: "POST", json: photo, timeoutMs: 30000 }),
  deleteTourAlbumPhoto: (tourId: string, photoId: string) =>
    apiFetch<{ album: import("./tour-album").TourAlbumView }>(`/api/study-tours/${tourId}/album/${photoId}`, { method: "DELETE" }),
  tourVideoCandidates: (tourId: string) =>
    apiFetch<{
      title: string;
      candidates: import("./travel-yearly").YearlyCandidate[];
      defaultPicks: string[];
      quota: TravelVideoQuota;
    }>(`/api/study-tours/${tourId}/album/video`, { timeoutMs: 30000 }),
  createTourVideo: (tourId: string, input: { title: string; music: MontageMusicId; picks: { key: string; caption: string }[] }) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>(`/api/study-tours/${tourId}/album/video`, {
      method: "POST",
      json: input,
      timeoutMs: 70000,
    }),
  greetingQuota: () => apiFetch<{ quota: TravelVideoQuota }>("/api/ai/travel-video/greeting"),
  createGreetingVideo: (input: {
    occasion: import("./greeting-video").GreetingOccasion;
    to: string;
    from: string;
    music: MontageMusicId;
    photos: { photoPath: string; width: number; height: number; caption: string }[];
  }) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>("/api/ai/travel-video/greeting", { method: "POST", json: input, timeoutMs: 70000 }),
  createYearlyVideo: (input: { year: number; title: string; music: MontageMusicId; picks: { key: string; caption: string }[] }) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>("/api/ai/travel-video/yearly", {
      method: "POST",
      json: input,
      timeoutMs: 70000,
    }),

  // 逾時要比伺服器 maxDuration（60 秒）長：前端先放棄時，伺服器可能已經建好付費任務
  // AI 看照片寫一句口白（看圖模型約 10～15 秒）
  /** 照片：photoPath（直傳 Supabase）或 image（data URL，直傳失敗時） */
  writeTravelNarration: (input: ({ photoPath: string } | { image: string }) & { style: TravelVideoStyleId; place?: string }) =>
    apiFetch<{ text: string }>("/api/ai/travel-video/script", { method: "POST", json: input, timeoutMs: 45000 }),

  // 試聽口白：AI 配音約 10～20 秒
  createTravelNarration: (input: { text: string; voice: NarrationVoiceChoice; accent?: NarrationAccentId }) =>
    apiFetch<{ narration: TravelNarration }>("/api/ai/travel-video/narration", {
      method: "POST",
      json: input,
      timeoutMs: 60000,
    }),

  createTravelVideo: (input: ({ photoPath: string } | { image: string }) & {
    style: TravelVideoStyleId;
    place?: string;
    narration?: { id: string; voice: NarrationVoiceChoice; accent?: NarrationAccentId; text: string };
  }) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>("/api/ai/travel-video", {
      method: "POST",
      json: input,
      timeoutMs: 70000,
    }),

  // 遊記 MV（專業版）：AI 寫歌詞（約 10 秒）、建立 MV（開始做歌）
  writeMvLyrics: (videoId: string, input: { language: MvLanguageId; style: MvStyleId }) =>
    apiFetch<{ title: string; lyrics: string }>(`/api/ai/travel-video/${videoId}/mv/lyrics`, {
      method: "POST",
      json: input,
      timeoutMs: 60000,
    }),
  createMv: (
    videoId: string,
    input: { language: MvLanguageId; style: MvStyleId; vocal: MvVocal; title: string; lyrics: string }
  ) =>
    apiFetch<{ video: TravelVideo; quota: TravelVideoQuota }>(`/api/ai/travel-video/${videoId}/mv`, {
      method: "POST",
      json: input,
      timeoutMs: 70000,
    }),
  /** MV 換另一個版本：另外做一支（不扣次數），原本的留著 */
  createMvAltVersion: (mvId: string) =>
    apiFetch<{ video: TravelVideo }>(`/api/ai/travel-video/${mvId}/mv/alt`, { method: "POST", timeoutMs: 70000 }),

  retryMontage: (id: string, version: string, mode: "voice" | "captions" | "restore") =>
    apiFetch<{ video: TravelVideo }>("/api/ai/travel-video/montage", {
      method: "POST", json: { retry: { id, version, mode } },
    }),

  deleteTravelVideo: (id: string) =>
    apiFetch<{ ok: true }>(`/api/ai/travel-video/${id}`, { method: "DELETE" }),

  // 我的故事集（暖暖一題一題問 → 整理成文章 → 存下來；家人看得到的可以按讚留言）
  listStories: () => apiFetch<{ stories: import("./life-stories").LifeStory[] }>("/api/stories"),
  writeStory: (messages: import("./ask").AskMessage[]) =>
    apiFetch<{ draft: import("./life-stories").StoryDraft; quota: { used: number; limit: number } }>("/api/stories/write", {
      method: "POST",
      json: { messages },
      timeoutMs: 60000,
    }),
  createStory: (input: {
    title: string;
    era?: string;
    body: string;
    shareWithFamily: boolean;
    photoPaths?: string[];
    photoSizes?: { width: number; height: number }[];
    interview?: import("./ask").AskMessage[];
    /** 聲音故事：已經用 storyAudioUpload 傳好的暫存路徑（App 裡錄的要轉檔，等久一點） */
    audioPath?: string;
    audioSeconds?: number;
  }) =>
    apiFetch<{ story: import("./life-stories").LifeStory }>("/api/stories", {
      method: "POST",
      json: input,
      timeoutMs: input.audioPath ? 120000 : 30000,
    }),
  storyAudioUpload: (input: { fileName: string; size: number; type: string }) =>
    apiFetch<{ path: string; token: string; contentType: string }>("/api/stories/audio-upload", { method: "POST", json: input }),
  updateStory: (id: string, patch: { title?: string; era?: string; body?: string; shareWithFamily?: boolean }) =>
    apiFetch<{ story: import("./life-stories").LifeStory }>(`/api/stories/${id}`, { method: "PATCH", json: patch }),
  deleteStory: (id: string) => apiFetch<{ ok: true }>(`/api/stories/${id}`, { method: "DELETE" }),
  // 故事用自己的聲音念（專業版）：一段段合成再接起來，3000 字約 1～2 分鐘
  storyVoiceQuota: (id: string) =>
    apiFetch<{ quota: { used: number; limit: number } }>(`/api/stories/${id}/voice`),
  readStoryInMyVoice: (id: string) =>
    apiFetch<{ story: import("./life-stories").LifeStory; quota: { used: number; limit: number } }>(`/api/stories/${id}/voice`, {
      method: "POST",
      timeoutMs: 300000,
    }),
  deleteStoryVoice: (id: string) =>
    apiFetch<{ story: import("./life-stories").LifeStory }>(`/api/stories/${id}/voice`, { method: "DELETE" }),
  reactToStory: (id: string, emoji: VideoReaction) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/stories/${id}/comments`, { method: "POST", json: { emoji } }),
  commentOnStory: (id: string, body: string) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/stories/${id}/comments`, { method: "POST", json: { body } }),
  deleteStoryComment: (id: string, commentId: string) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/stories/${id}/comments/${commentId}`, { method: "DELETE" }),
  familyStories: () =>
    apiFetch<{ elders: { elder_id: string; name: string; stories: import("./life-stories").LifeStory[] }[] }>("/api/family/stories"),

  // 這則訊息可疑嗎？（截圖或文字給暖暖看；所有方案每天幾次）
  listScamChecks: () =>
    apiFetch<{ checks: import("./scam-check").ScamCheck[]; quota: { used: number; limit: number } }>("/api/scam-check"),
  checkScam: (input: Partial<{ photoPath: string; imageBase64: string; mimeType: string }> & { text?: string; source?: string }) =>
    apiFetch<{ check: import("./scam-check").ScamCheck; quota: { used: number; limit: number } }>("/api/scam-check", {
      method: "POST",
      json: input,
      timeoutMs: 45000,
    }),
  shareScamCheck: (id: string) =>
    apiFetch<{ family: number; pushed: number; already?: boolean }>(`/api/scam-check/${id}/share`, { method: "POST" }),
  deleteScamCheck: (id: string) => apiFetch<{ ok: true }>(`/api/scam-check/${id}`, { method: "DELETE" }),
  // 長輩手錶最近記到的跌倒、心跳比較快／慢、心律不規則（長輩同意通知的家人才有）
  familyWatchEvents: () =>
    apiFetch<{ elders: { elder_id: string; name: string; events: import("@/app/api/family/watch-events/route").FamilyWatchEvent[] }[] }>("/api/family/watch-events"),
  familyScamChecks: () =>
    apiFetch<{ elders: { elder_id: string; name: string; checks: import("./scam-check").ScamCheck[] }[] }>("/api/family/scam-checks"),

  // 出遊影片的按讚、留言（影片本人或看得到影片的家人）
  reactToVideo: (id: string, emoji: VideoReaction) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/ai/travel-video/${id}/comments`, { method: "POST", json: { emoji } }),
  commentOnVideo: (id: string, body: string) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/ai/travel-video/${id}/comments`, { method: "POST", json: { body } }),
  // 語音留言：audioPayload() 給的 { audioPath }（直傳 Supabase）或 { audio: dataURL }（轉檔約幾秒）
  voiceCommentOnVideo: (id: string, audio: { audioPath: string } | { audio: string }) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/ai/travel-video/${id}/comments`, {
      method: "POST",
      json: audio,
      timeoutMs: 65000,
    }),
  deleteVideoComment: (id: string, commentId: string) =>
    apiFetch<{ comments: VideoCommentsView }>(`/api/ai/travel-video/${id}/comments/${commentId}`, { method: "DELETE" }),
  // 家人看長輩的出遊影片
  familyVideos: () => apiFetch<{ elders: FamilyElderVideos[] }>("/api/family/videos"),
  /** 家人播放了影片（長輩那邊顯示「看過了」） */
  markVideoViewed: (id: string) => apiFetch<{ ok: true }>(`/api/ai/travel-video/${id}/view`, { method: "POST" }),

  // 我的聲音（專業版）：錄一段自己的聲音，影片口白用自己的聲音念
  getMyVoice: () => apiFetch<{ status: MyVoiceStatus }>("/api/ai/voice-clone"),
  // 後台「方案與次數」：功能開關、最低方案、自己的個別開通
  planSettings: () =>
    apiFetch<{
      settings: import("./plan-settings").PlanSettings;
      grants: import("./plan-settings").FeatureGrant[];
      tier: import("./plan-settings").SubscriptionTier | "admin";
      /** 兌換碼換來的方案到哪一天（沒有是 null）；tier 已經算進去了 */
      promoUntil?: string | null;
      /** 要外部金鑰的功能有沒有設好（沒設好入口就不顯示） */
      services?: { weather?: boolean };
    }>("/api/plan-settings"),
  // 轉檔＋送去平台複製約 10～30 秒
  createMyVoice: (input: ({ audioPath: string } | { audio: string }) & { consent: true }) =>
    apiFetch<{ status: MyVoiceStatus }>("/api/ai/voice-clone", { method: "POST", json: input, timeoutMs: 65000 }),
  deleteMyVoice: () => apiFetch<{ status: MyVoiceStatus }>("/api/ai/voice-clone", { method: "DELETE" }),

  // 打字問暖暖：所有人都能用，每天限題數
  askQuota: () => apiFetch<{ quota: { used: number; limit: number } }>("/api/ai/chat"),
  ask: (input: {
    messages: import("./ask").AskMessage[];
    mode?: import("./ask").AskMode;
    chapterId?: string | null;
    chapterTitle?: string | null;
    guide?: { label: string; text: string } | null;
  }) =>
    apiFetch<{ reply: string; quota: { used: number; limit: number } }>("/api/ai/chat", {
      method: "POST",
      // 問天氣時用這支手機「今天天氣」選過的縣市（伺服器只在問天氣時才用）
      json: { ...input, weatherCounty: deviceWeatherCounty() },
      timeoutMs: 60000,
    }),

  // 說話變文字（伺服器聽寫）：App 的 WebView、Firefox 沒有內建語音辨識時用
  transcribe: (input: ({ audioPath: string } | { audio: string }) & { where?: string }) =>
    apiFetch<{ text: string; quota: { used: number; limit: number } }>("/api/ai/transcribe", {
      method: "POST",
      json: input,
      timeoutMs: 45000,
    }),

  // 跟暖暖聊聊（語音）：錄音 → 暖暖聽懂並回答；和問暖暖共用每天的題數
  voiceTurn: (input: ({ audioPath: string } | { audio: string }) & {
    history: import("./ask").AskMessage[];
    chapterTitle?: string | null;
  }) =>
    apiFetch<{ heard: string; reply: string; quota: { used: number; limit: number } }>("/api/ai/voice-turn", {
      method: "POST",
      json: input,
      timeoutMs: 65000,
    }),

  // 拍照問暖暖：看圖模型約 10～15 秒；和拍照記餐共用每月拍照次數
  askPhoto: (input: PhotoInput & { question?: string; place?: string }) =>
    apiFetch<{ result: import("./photo-ask").PhotoAskResult; quota: { used: number; limit: number; tier: string; period?: "day" | "month" } }>(
      "/api/ai/photo-ask",
      { method: "POST", json: input, timeoutMs: 45000 }
    ),

  // 研學團（報名不收費；集章＝掃站點 QR Code）
  listStudyTours: () =>
    apiFetch<{ tours: StudyTourView[]; elders: StudyTourElder[] }>("/api/study-tours"),

  registerStudyTour: (
    tourId: string,
    input: { participant_name: string; participant_phone: string; party_size: number; note?: string; for_user_id?: string }
  ) =>
    apiFetch<{ registration: { id: string; status: "confirmed" | "waitlisted" }; tours: StudyTourView[] | null }>(
      `/api/study-tours/${tourId}/register`,
      { method: "POST", json: input }
    ),

  cancelStudyTourRegistration: (registrationId: string) =>
    apiFetch<{ ok: true; tours: StudyTourView[] | null }>(`/api/study-tours/registrations/${registrationId}/cancel`, {
      method: "POST",
    }),

  stampStudyTour: (token: string) =>
    apiFetch<{ result: StudyTourStampResult }>("/api/study-tours/stamp", { method: "POST", json: { token }, timeoutMs: 20000 }),

  // Family
  listFamily: () =>
    apiFetch<{ family: FamilyLink[] }>("/api/family"),

  inviteFamily: (input: { family_name: string; relationship: string; permissions?: FamilyPermissions }) =>
    apiFetch<{ link: FamilyLink }>("/api/family", { method: "POST", json: input }),

  updateFamily: (id: string, patch: { permissions?: FamilyPermissions; status?: "pending" | "accepted" | "revoked" }) =>
    apiFetch<{ link: FamilyLink }>(`/api/family/${id}`, { method: "PATCH", json: patch }),

  removeFamily: (id: string) =>
    apiFetch<{ ok: true }>(`/api/family/${id}`, { method: "DELETE" }),

  // Alerts（異常預警守護紀錄）
  listAlerts: (params?: { elderId?: string; unresolved?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.elderId) q.set("elder", params.elderId);
    if (params?.unresolved) q.set("unresolved", "1");
    const qs = q.toString();
    return apiFetch<{ alerts: PersistedAlert[] }>(`/api/alerts${qs ? `?${qs}` : ""}`);
  },

  resolveAlert: (id: string) =>
    apiFetch<{ alert: PersistedAlert }>(`/api/alerts/${id}`, { method: "PATCH" }),

  // SMART RADAR / SHI 檢測
  listSmartAssessments: () =>
    apiFetch<{ assessments: SmartAssessment[] }>("/api/smart-assessment"),

  submitSmartAssessment: (answers: number[]) =>
    apiFetch<{ assessment: SmartAssessment; previous_shi: number | null; delta: number | null }>(
      "/api/smart-assessment",
      { method: "POST", json: { answers } }
    ),

  // SMART 圓夢藍圖 — 日常光點
  listSmartSparks: () =>
    apiFetch<{
      sparks: import("./smart-blueprint").SmartSpark[];
      counts: Record<import("./smart").SmartDimension, number>;
      scores: import("./smart").SmartScores;
    }>("/api/smart-sparks"),

  createSmartSpark: (body: import("./smart-blueprint").SparkInput) =>
    apiFetch<{ spark: import("./smart-blueprint").SmartSpark }>("/api/smart-sparks", {
      method: "POST",
      json: body,
    }),

  // 章節開篇私人草稿（0207／1201 等）
  getChapterDraft: (chapterId: string) =>
    apiFetch<{
      draft: {
        chapter_id: string;
        payload: Record<string, unknown>;
        updated_at: string;
      } | null;
    }>(`/api/chapter-drafts?chapter_id=${encodeURIComponent(chapterId)}`),

  saveChapterDraft: (input: { chapter_id: string; payload: Record<string, unknown> }) =>
    apiFetch<{
      draft: {
        chapter_id: string;
        payload: Record<string, unknown>;
        updated_at: string;
      };
    }>("/api/chapter-drafts", { method: "PUT", json: input }),

  /** 家人輸入長輩給的邀請碼 */
  acceptFamilyInvite: (code: string) =>
    apiFetch<{ elderName: string }>("/api/family/accept", { method: "POST", json: { code } }),

  // 子女／家人儀表板
  familyOverview: () =>
    apiFetch<{ elders: ElderOverview[] }>("/api/family/overview"),

  // IoT 居家感測
  listIotDevices: () =>
    apiFetch<{ devices: IotDevice[] }>("/api/iot/devices"),

  listIotEvents: () =>
    apiFetch<{ events: IotEvent[] }>("/api/iot/events"),

  simulateIotEvent: (eventKind: string) =>
    apiFetch<{ ok: true; alerted: boolean; notified?: number }>("/api/iot/simulate", {
      method: "POST",
      json: { eventKind },
    }),

  // Conversations（語音對話記錄）
  listConversations: (params?: { sessionId?: string; days?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.sessionId) q.set("session_id", params.sessionId);
    if (params?.days) q.set("days", String(params.days));
    if (params?.limit) q.set("limit", String(params.limit));
    return apiFetch<{ messages: ConversationMessage[] }>(`/api/conversations?${q}`);
  },

  logConversation: (input: {
    role: "user" | "assistant" | "system";
    content: string;
    session_id?: string;
    audio_url?: string | null;
  }) =>
    apiFetch<{ message: { id: string; session_id: string | null; created_at: string } }>(
      "/api/conversations",
      { method: "POST", json: input }
    ),

  // Health metrics
  listMetrics: (type?: "weight" | "blood_pressure" | "blood_glucose", days = 30) => {
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    params.set("days", String(days));
    return apiFetch<{ metrics: HealthMetric[] }>(`/api/health-metrics?${params}`);
  },

  createMetric: (input: Partial<HealthMetric>) =>
    apiFetch<{ metric: HealthMetric }>("/api/health-metrics", { method: "POST", json: input }),

  /** iPhone App 從 Apple 健康同步來的每天步數、安靜心率、睡眠（新的在前；沒有的是 null） */
  appleSteps: (days = 7) =>
    apiFetch<{ steps: AppleDailyRow[]; ready?: boolean }>(`/api/health-metrics/apple?days=${days}`),

  familyMetrics: (elderId: string, type: "weight" | "blood_pressure" | "blood_glucose", days: number) =>
    apiFetch<{ metrics: HealthMetric[] }>(`/api/family/health-metrics?${new URLSearchParams({ elder: elderId, type, days: String(days) })}`),

  deleteMetric: (id: string) =>
    apiFetch<{ ok: true }>(`/api/health-metrics/${id}`, { method: "DELETE" }),

  getWeeklyReport: () =>
    apiFetch<{ report: WeeklyReport }>("/api/reports/weekly"),

  analyzePrescription: (photo: PhotoInput) =>
    apiFetch<{ result: PrescriptionResult }>("/api/ai/analyze-prescription", {
      method: "POST",
      json: photo,
      timeoutMs: 45000,
    }),

  // Profile
  getProfile: () =>
    apiFetch<{ profile: ProfileData }>("/api/profile"),

  updateProfile: (patch: Partial<ProfileData>) =>
    apiFetch<{ profile: ProfileData }>("/api/profile", { method: "PATCH", json: patch }),

  /** 標記吃了一次藥（time 不給＝今天全部）；伺服器拿最新的清單改，不會蓋掉別處剛改的 */
  takeMedication: (med: { name: string; added_at?: string }, time?: string) =>
    apiFetch<{ profile: ProfileData }>("/api/profile/medications", {
      method: "POST", json: { action: "take", name: med.name, added_at: med.added_at, time },
    }).then(refreshWidgets),

  /** 把新的藥接在清單後面（拍藥袋） */
  addMedications: (medications: ProfileMedication[]) =>
    apiFetch<{ profile: ProfileData }>("/api/profile/medications", { method: "POST", json: { action: "add", medications } }),

  dailyWeatherStatus: () => apiFetch<{ available: boolean }>("/api/daily-weather"),
  /** 今天天氣；weather 是 null＝還不知道縣市，請他選 */
  todayWeather: (county?: string | null) =>
    apiFetch<{ weather: import("./today-weather").TodayWeather | null }>(
      `/api/weather${county ? `?county=${encodeURIComponent(county)}` : ""}`,
      // 拿不到的結果伺服器會記 5 分鐘，馬上重試也一樣
      { retries: 0 }
    ),

  // iPhone 主畫面小工具、Siri 的裝置權杖（「我的 → 已連結的裝置」）
  linkedDevices: () =>
    apiFetch<{ devices: LinkedDevice[] }>("/api/device-tokens", { retries: 0 }),
  unlinkDevice: (id: string) =>
    apiFetch<{ ok: true }>(`/api/device-tokens/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // 每日平安打卡
  checkinToday: () => apiFetch<{ checkedAt: string | null }>("/api/checkin"),
  checkin: () => apiFetch<{ checkedAt: string; first: boolean }>("/api/checkin", { method: "POST" }).then(refreshWidgets),
  /** 暫停報平安到 until（最後一天，YYYY-MM-DD）；null＝恢復 */
  checkinPause: (until: string | null) =>
    apiFetch<{ daily_checkin: { on: boolean; deadline: number; pause_until?: string } }>("/api/checkin/pause", { method: "POST", json: { until } }),

  getVapidPublicKey: () =>
    apiFetch<{ configured: boolean; publicKey: string | null }>("/api/push/vapid-public-key"),

  // iPhone App 的 Apple 推播
  nativePushStatus: () => apiFetch<{ configured: boolean }>("/api/push/native"),
  registerNativePush: (token: string) =>
    apiFetch<{ ok: true }>("/api/push/native", { method: "POST", json: { token } }),
  unregisterNativePush: (token: string) =>
    apiFetch<{ ok: true }>("/api/push/native", { method: "DELETE", json: { token } }),

  subscribePush: (input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userAgent?: string;
  }) =>
    apiFetch<{ ok: true }>("/api/push/subscribe", { method: "POST", json: input }),

  unsubscribePush: (endpoint: string) =>
    apiFetch<{ ok: true }>("/api/push/subscribe", {
      method: "DELETE",
      json: { endpoint },
    }),

  // Meals
  listMeals: (days = 7) =>
    apiFetch<{ meals: MealRecord[] }>(`/api/meals?days=${days}`),

  createMeal: (meal: Partial<MealRecord>) =>
    apiFetch<{ meal: MealRecord }>("/api/meals", { method: "POST", json: meal }),

  deleteMeal: (id: string) =>
    apiFetch<{ ok: true }>(`/api/meals/${id}`, { method: "DELETE" }),

  // Exercises
  listExercises: (days = 7) =>
    apiFetch<{ exercises: ExerciseRecord[] }>(`/api/exercises?days=${days}`),

  createExercise: (ex: Partial<ExerciseRecord>) =>
    apiFetch<{ exercise: ExerciseRecord }>("/api/exercises", { method: "POST", json: ex }),

  // Admin
  adminCosts: (month?: string) =>
    apiFetch<AdminCostsResponse>(`/api/admin/costs${month ? `?month=${encodeURIComponent(month)}` : ""}`),
  saveAdminCostSettings: (settings: import("./admin-costs").CostSettings) =>
    apiFetch<{ settings: import("./admin-costs").CostSettings }>("/api/admin/costs", { method: "PUT", json: { settings } }),
  adminUsageSummary: (days = 30) =>
    apiFetch<AdminUsageSummary>(`/api/admin/usage?days=${days}`),

  adminTelemetry: (days = 7) =>
    apiFetch<AdminTelemetry>(`/api/admin/telemetry?days=${days}`),

  adminListBrands: () =>
    apiFetch<{ brands: BrandRow[] }>("/api/admin/brands"),
  adminCreateBrand: (input: Partial<BrandRow> & { id: string; host: string; app_name: string }) =>
    apiFetch<{ brand: BrandRow }>("/api/admin/brands", { method: "POST", json: input }),
  adminUpdateBrand: (id: string, patch: Partial<BrandRow>) =>
    apiFetch<{ brand: BrandRow }>(`/api/admin/brands/${id}`, { method: "PATCH", json: patch }),
  adminDeleteBrand: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/brands/${id}`, { method: "DELETE" }),

  // 書本練習內容（章節覆蓋＋後台新增章節）
  adminListChapters: () =>
    apiFetch<{ chapters: AdminChapterListItem[] }>("/api/admin/chapters"),
  adminCreateChapter: (input: { id: string; title: string }) =>
    apiFetch<{ id: string }>("/api/admin/chapters", { method: "POST", json: input }),
  adminGetChapter: (id: string) =>
    apiFetch<AdminChapterDetail>(`/api/admin/chapters/${id}`),
  adminSaveChapter: (id: string, overrides: ChapterOverrides, published?: boolean) =>
    apiFetch<{ overrides: ChapterOverrides; updated_at: string; published: boolean }>(`/api/admin/chapters/${id}`, {
      method: "PUT",
      json: { overrides, published },
    }),
  adminResetChapter: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/chapters/${id}`, { method: "DELETE" }),
  adminGetBookSettings: () =>
    apiFetch<{ settings: BookSettings; ready: boolean }>("/api/admin/book-settings"),
  adminSaveBookSettings: (settings: BookSettings) =>
    apiFetch<{ settings: BookSettings }>("/api/admin/book-settings", { method: "PUT", json: { settings } }),

  // 書本目錄（公開）：已發布的新章節＋改過的標題
  chapterCatalog: () =>
    apiFetch<{ custom: { id: string; title: string }[]; titles: Record<string, string> }>("/api/chapters/catalog"),

  // 看診小幫手（回診前整理看診小卡、看懂檢驗報告）
  listClinicVisits: () => apiFetch<{ visits: import("./clinic").ClinicVisit[] }>("/api/clinic"),
  prepareClinicVisit: (input: { department?: string; symptoms: string; since?: string; questions?: string }) =>
    apiFetch<{ visit: import("./clinic").ClinicVisit; quota: { used: number; limit: number } }>("/api/clinic/prepare", {
      method: "POST",
      json: input,
      timeoutMs: 60000,
    }),
  readClinicReport: (visitId: string | "new", input: Partial<{ photoPath: string; imageBase64: string; mimeType: string }>) =>
    apiFetch<{ visit: import("./clinic").ClinicVisit }>(`/api/clinic/${visitId}/report`, { method: "POST", json: input, timeoutMs: 60000 }),
  updateClinicVisit: (id: string, patch: { doctorNotes?: string; visitDate?: string; department?: string }) =>
    apiFetch<{ visit: import("./clinic").ClinicVisit }>(`/api/clinic/${id}`, { method: "PATCH", json: patch }),
  deleteClinicVisit: (id: string) => apiFetch<{ ok: true }>(`/api/clinic/${id}`, { method: "DELETE" }),
  // 動動腦（腦力小遊戲）
  brainStats: () => apiFetch<{ stats: BrainStats }>("/api/brain"),
  brainAnswer: (input: { kind: string; correct: boolean }) =>
    apiFetch<{ stats: BrainStats; first: boolean }>("/api/brain", { method: "POST", json: input }),
  // 數位名片
  getBusinessCard: () =>
    apiFetch<{
      card: import("./business-card").BusinessCard | null;
      works: import("./business-card").CardWork[];
      choices: import("./business-card").CardWorkChoice[];
      suggestedName: string;
    }>("/api/business-card"),
  saveBusinessCard: (fields: import("./business-card").CardFields) =>
    apiFetch<{ card: import("./business-card").BusinessCard; works: import("./business-card").CardWork[] }>("/api/business-card", { method: "PUT", json: fields }),
  businessCardSharing: (action: "share" | "unshare" | "new_link") =>
    apiFetch<{ card: import("./business-card").BusinessCard }>("/api/business-card", { method: "POST", json: { action } }),
  setBusinessCardPhoto: (photo: { photoPath: string } | { imageBase64: string; mimeType: string }) =>
    apiFetch<{ card: import("./business-card").BusinessCard }>("/api/business-card/photo", { method: "POST", json: photo, timeoutMs: 30000 }),
  removeBusinessCardPhoto: () =>
    apiFetch<{ card: import("./business-card").BusinessCard | null }>("/api/business-card/photo", { method: "DELETE" }),
  // 名片夾（收別人的名片）；retries: 0＝沒跑 SQL 時是 503，不要重試
  savedCards: () => apiFetch<{ saved: import("./card-holder").SavedCard[] }>("/api/business-card/saved", { retries: 0 }),
  saveReceivedCard: (slug: string) =>
    apiFetch<{ saved: import("./card-holder").SavedCard; already: boolean }>("/api/business-card/saved", { method: "POST", json: { slug } }),
  savedCard: (id: string) => apiFetch<{ saved: import("./card-holder").SavedCardDetail }>(`/api/business-card/saved/${id}`),
  updateSavedCardNote: (id: string, met_note: string) =>
    apiFetch<{ saved: import("./card-holder").SavedCard }>(`/api/business-card/saved/${id}`, { method: "PATCH", json: { met_note } }),
  deleteSavedCard: (id: string) => apiFetch<{ ok: true }>(`/api/business-card/saved/${id}`, { method: "DELETE" }),
  // 兌換碼（捐款活動等）
  redeemPromoCode: (code: string) =>
    apiFetch<{ ok: true; tier: "basic" | "pro"; until: string; days: number; campaign: string }>("/api/promo/redeem", { method: "POST", json: { code } }),
  // 旅遊地圖（去過的縣市足跡）
  travelMap: () => apiFetch<{ visits: import("./travel-map").CountyVisit[]; canMark: boolean }>("/api/travel-map"),
  markTravelMapCounty: (county: string, visited: boolean) =>
    apiFetch<{ visits: import("./travel-map").CountyVisit[]; canMark: boolean }>("/api/travel-map", { method: "POST", json: { county, visited } }),
  // 旅遊地圖・世界地圖的圖釘；retries: 0＝沒跑 SQL 時是 503，不要重試
  travelPins: () => apiFetch<{ pins: import("./travel-pins").TravelPin[] }>("/api/travel-map/pins", { retries: 0 }),
  addTravelPin: (pin: import("./travel-pins").PinInput) =>
    apiFetch<{ pin: import("./travel-pins").TravelPin }>("/api/travel-map/pins", { method: "POST", json: pin }),
  deleteTravelPin: (id: string) => apiFetch<{ ok: true }>(`/api/travel-map/pins/${id}`, { method: "DELETE" }),
  searchTravelPlaces: (q: string) =>
    apiFetch<{ results: import("./travel-pins").PlaceResult[] }>(`/api/travel-map/search?${new URLSearchParams({ q })}`, { retries: 0, timeoutMs: 25000 }),
  // 家人生日提醒
  /** 首頁卡片用 retries: 0（沒跑 SQL 時是 503，不要每次開首頁都重試兩次） */
  // 家人每日語音留言
  listVoiceNotes: (opts: { retries?: number } = {}) =>
    apiFetch<{ notes: import("./family-voice").VoiceNote[] }>("/api/voice-notes", opts),
  voiceNoteAction: (id: string, action: "heard" | "heart") =>
    apiFetch<{ note: import("./family-voice").VoiceNote | null }>(`/api/voice-notes/${id}`, { method: "POST", json: { action } }),
  replyVoiceNote: (id: string, audio: { audioPath: string } | { audio: string }) =>
    apiFetch<{ note: import("./family-voice").VoiceNote | null }>(`/api/voice-notes/${id}`, { method: "POST", json: audio, timeoutMs: 65000 }),
  deleteVoiceNote: (id: string) => apiFetch<{ ok: true }>(`/api/voice-notes/${id}`, { method: "DELETE" }),
  familyVoiceNotes: (elderId: string) =>
    apiFetch<{ voice: import("./family-voice").FamilyVoiceView }>(`/api/family/voice-notes/${elderId}`, { retries: 0 }),
  sendFamilyVoiceNote: (elderId: string, audio: { audioPath: string } | { audio: string }) =>
    apiFetch<{ voice: import("./family-voice").FamilyVoiceView }>(`/api/family/voice-notes/${elderId}`, { method: "POST", json: audio, timeoutMs: 65000 }),
  listBirthdays: (opts: { retries?: number } = {}) => apiFetch<{ birthdays: import("./birthdays").Birthday[] }>("/api/birthdays", opts),
  createBirthday: (input: import("./birthdays").BirthdayInput) =>
    apiFetch<{ birthday: import("./birthdays").Birthday }>("/api/birthdays", { method: "POST", json: input }),
  updateBirthday: (id: string, input: import("./birthdays").BirthdayInput) =>
    apiFetch<{ birthday: import("./birthdays").Birthday }>(`/api/birthdays/${id}`, { method: "PUT", json: input }),
  deleteBirthday: (id: string) => apiFetch<{ ok: true }>(`/api/birthdays/${id}`, { method: "DELETE" }),
  // 回診提醒
  listAppointments: () => apiFetch<{ appointments: import("./clinic-appointments").ClinicAppointment[] }>("/api/clinic/appointments"),
  createAppointment: (input: import("./clinic-appointments").AppointmentInput) =>
    apiFetch<{ appointment: import("./clinic-appointments").ClinicAppointment }>("/api/clinic/appointments", { method: "POST", json: input }),
  updateAppointment: (id: string, input: import("./clinic-appointments").AppointmentInput) =>
    apiFetch<{ appointment: import("./clinic-appointments").ClinicAppointment }>(`/api/clinic/appointments/${id}`, { method: "PUT", json: input }),
  deleteAppointment: (id: string) => apiFetch<{ ok: true }>(`/api/clinic/appointments/${id}`, { method: "DELETE" }),

  // 家人幫忙設定（長輩要對這位家人打開「幫我設定」）
  familySetup: (elderId: string) =>
    apiFetch<{ elder: FamilySetupElder; profile: ProfileData }>(`/api/family/setup/${elderId}`),
  updateFamilySetup: (elderId: string, patch: FamilySetupPatch) =>
    apiFetch<{ profile: ProfileData }>(`/api/family/setup/${elderId}`, { method: "PATCH", json: patch }),
  requestFamilySetup: (elderId: string) =>
    apiFetch<{ ok: true; sent: number; already?: boolean; recent?: boolean }>(`/api/family/setup/${elderId}/request`, { method: "POST" }),

  // 書本章節的 Podcast：拿簽名上傳網址，瀏覽器直接傳到 Supabase
  adminChapterAudioUpload: (input: { chapterId: string; fileName: string; size: number; type: string }) =>
    apiFetch<{ path: string; token: string; publicUrl: string; contentType: string }>("/api/admin/chapter-audio", {
      method: "POST",
      json: input,
    }),

  adminPlanSettings: () =>
    apiFetch<{
      settings: import("./plan-settings").PlanSettings;
      defaults: import("./plan-settings").PlanSettings;
      updatedAt: string | null;
      ready: boolean;
    }>("/api/admin/plan-settings"),
  adminSavePlanSettings: (settings: import("./plan-settings").PlanSettings) =>
    apiFetch<{ settings: import("./plan-settings").PlanSettings }>("/api/admin/plan-settings", { method: "PUT", json: { settings } }),
  adminPromoCampaigns: () => apiFetch<{ campaigns: AdminPromoCampaign[] }>("/api/admin/promo", { retries: 0 }),
  adminCreatePromoCampaign: (input: import("./promo-codes").CampaignInput) =>
    apiFetch<{ campaign: AdminPromoCampaign }>("/api/admin/promo", { method: "POST", json: input, timeoutMs: 60000 }),
  adminSetPromoCampaignDisabled: (id: string, disabled: boolean) =>
    apiFetch<{ ok: true }>("/api/admin/promo", { method: "PATCH", json: { id, disabled } }),
  adminFeatureGrants: () => apiFetch<{ grants: AdminFeatureGrant[]; ready: boolean }>("/api/admin/feature-grants"),
  adminGrantFeature: (input: { email: string; feature: string; tier: string; expiresAt?: string | null; note?: string }) =>
    apiFetch<{ grant: AdminFeatureGrant }>("/api/admin/feature-grants", { method: "POST", json: input }),
  adminRevokeFeature: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/feature-grants?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  adminListUsers: () =>
    apiFetch<{ users: AdminUserRow[]; pointNtd: number }>("/api/admin/users"),

  adminUpdateUser: (userId: string, patch: Partial<AdminUserRow>) =>
    apiFetch<{ user: AdminUserRow }>(`/api/admin/users/${userId}`, {
      method: "PATCH",
      json: patch,
    }),

  adminListApiConfigs: () =>
    apiFetch<{ configs: ApiConfigRow[] }>("/api/admin/api-configs"),

  // Admin: conversations
  adminListConversationSessions: (params?: { days?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.days) q.set("days", String(params.days));
    if (params?.limit) q.set("limit", String(params.limit));
    return apiFetch<{ sessions: AdminConversationSession[] }>(`/api/admin/conversations?${q}`);
  },

  adminGetConversationSession: (sessionId: string) =>
    apiFetch<{ messages: ConversationMessage[]; user_email: string | null; user_name: string | null }>(
      `/api/admin/conversations?session_id=${encodeURIComponent(sessionId)}`
    ),

  adminListPartnerCampaigns: () =>
    apiFetch<{ campaigns: AdminPartnerCampaign[] }>("/api/admin/partner-campaigns"),

  adminCreatePartnerCampaign: (input: Partial<AdminPartnerCampaign>) =>
    apiFetch<{ campaign: AdminPartnerCampaign }>("/api/admin/partner-campaigns", { method: "POST", json: input }),

  adminUpdatePartnerCampaign: (id: string, patch: Partial<AdminPartnerCampaign>) =>
    apiFetch<{ campaign: AdminPartnerCampaign }>(`/api/admin/partner-campaigns/${id}`, { method: "PATCH", json: patch }),

  adminDeletePartnerCampaign: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/partner-campaigns/${id}`, { method: "DELETE" }),

  adminListStudyTours: () =>
    apiFetch<{ tours: AdminStudyTour[] }>("/api/admin/study-tours"),

  adminCreateStudyTour: (input: Record<string, unknown>) =>
    apiFetch<{ tour: StudyTourRow }>("/api/admin/study-tours", { method: "POST", json: input }),

  adminGetStudyTour: (id: string) =>
    apiFetch<{
      tour: StudyTourRow;
      stops: AdminStudyTourStop[];
      registrations: AdminStudyTourRegistration[];
      broadcasts: (StudyTourBroadcast & { recipients: number })[];
    }>(`/api/admin/study-tours/${id}`),

  adminUpdateStudyTour: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ tour: StudyTourRow }>(`/api/admin/study-tours/${id}`, { method: "PATCH", json: patch }),

  adminDeleteStudyTour: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/study-tours/${id}`, { method: "DELETE" }),

  adminCreateStudyTourStop: (tourId: string, input: { name: string; description?: string; fun_fact?: string; stamp_emoji?: string }) =>
    apiFetch<{ stop: AdminStudyTourStop }>(`/api/admin/study-tours/${tourId}/stops`, { method: "POST", json: input }),

  adminUpdateStudyTourStop: (
    tourId: string,
    stopId: string,
    patch: { name?: string; description?: string; fun_fact?: string; stamp_emoji?: string; position?: number; regenerate_token?: boolean }
  ) =>
    apiFetch<{ stop: AdminStudyTourStop }>(`/api/admin/study-tours/${tourId}/stops/${stopId}`, { method: "PATCH", json: patch }),

  adminDeleteStudyTourStop: (tourId: string, stopId: string) =>
    apiFetch<{ ok: true }>(`/api/admin/study-tours/${tourId}/stops/${stopId}`, { method: "DELETE" }),

  adminCheckInStudyTourRegistration: (tourId: string, registrationId: string, checkedIn: boolean) =>
    apiFetch<{ ok: true; checked_in_at: string | null }>(`/api/admin/study-tours/${tourId}/registrations/${registrationId}`, {
      method: "PATCH",
      json: { checked_in: checkedIn },
    }),

  adminBroadcastStudyTour: (tourId: string, message: string) =>
    apiFetch<{ id: string; recipients: number; devices: number }>(`/api/admin/study-tours/${tourId}/broadcast`, {
      method: "POST",
      json: { message },
    }),

  adminCancelStudyTourRegistration: (tourId: string, registrationId: string) =>
    apiFetch<{ ok: true; promoted: number }>(`/api/admin/study-tours/${tourId}/registrations/${registrationId}`, {
      method: "PATCH",
      json: { status: "cancelled" },
    }),

  /** 管理員上傳圖片 → 回傳公開網址（folder 需在白名單內） */
  adminUploadImage: async (file: Blob, folder: import("@/lib/admin-media").UploadFolder): Promise<{ url: string }> => {
    const form = new FormData();
    form.append("file", file, file instanceof File ? file.name : "image");
    form.append("folder", folder);
    const res = await fetch(`${API_BASE}/api/admin/upload`, { method: "POST", body: form, credentials: "include" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data?.error || `上傳失敗（HTTP ${res.status}）`, { status: res.status, data });
    return data as { url: string };
  },

  listPartnerCampaigns: () =>
    apiFetch<{ campaigns: PartnerCampaign[] }>("/api/partner-campaigns"),

  trackPartnerCampaign: (id: string, event_type: "impression" | "click") =>
    apiFetch<{ ok: true }>(`/api/partner-campaigns/${id}/track`, { method: "POST", json: { event_type } }),

  // Favorite meals
  listFavoriteMeals: () =>
    apiFetch<{ favorites: FavoriteMeal[] }>("/api/favorite-meals"),

  createFavoriteMeal: (input: Partial<FavoriteMeal>) =>
    apiFetch<{ favorite: FavoriteMeal }>("/api/favorite-meals", { method: "POST", json: input }),

  deleteFavoriteMeal: (id: string) =>
    apiFetch<{ ok: true }>(`/api/favorite-meals/${id}`, { method: "DELETE" }),

  // Achievements
  getAchievements: () =>
    apiFetch<AchievementsResponse>("/api/achievements"),
};

// ─────── Types ───────
export interface AlertThresholdSettings {
  inactivityDays?: number;
  bpSystolicHigh?: number;
  bpDiastolicHigh?: number;
  bpSystolicLow?: number;
  bpDiastolicLow?: number;
  glucoseHigh?: number;
  glucoseFastingHigh?: number;
  glucoseLow?: number;
  weightChangeKg?: number;
  missedMedicationDays?: number;
}

export interface ProfileData {
  id: string;
  display_name: string | null;
  age: number | null;
  gender: "male" | "female" | "other" | null;
  height_cm: number | null;
  weight_kg: number | null;
  calorie_goal: number;
  voice_tone: "warm" | "strict" | "grandchild";
  font_scale: "base" | "lg";
  high_contrast: boolean;
  chronic_conditions: string[];
  medications: ProfileMedication[];
  notification_settings?: NotificationSettings;
  alert_thresholds?: AlertThresholdSettings;
  emergency_contact?: EmergencyContact | null;
  subscription_tier: "free" | "basic" | "pro";
  is_admin: boolean;
}

/** profiles.emergency_contact：第一位聯絡人（name／phone）＋緊急聯絡卡的其他資料，見 emergency-card.ts */
export type EmergencyContact = import("./emergency-card").StoredEmergency;

export interface ProfileMedication {
  name: string;
  dose?: string;
  time?: string;
  english_name?: string;
  purpose?: string;
  warnings?: string[];
  side_effects?: string[];
  added_at?: string;
  photo_url?: string;
  reminder_enabled?: boolean;
  reminder_times?: string[];
  taken_today?: boolean;
  last_taken_at?: string;
  /** 今天（台北日期）吃過哪幾個時間 */
  taken_times?: { day: string; times: string[] };
}

/** 給看圖 API 的照片：直傳 Supabase 後只帶路徑；直傳失敗才帶 base64（見 lib/direct-upload.ts） */
export type PhotoInput = { photoPath: string } | { imageBase64: string; mimeType?: string };

export interface NotificationSettings {
  meal_breakfast?: { on: boolean; time: string };
  meal_lunch?: { on: boolean; time: string };
  meal_dinner?: { on: boolean; time: string };
  water?: { on: boolean; interval_hours: number };
  walk?: { on: boolean; time: string };
  blood_pressure?: { on: boolean; times: string[] };
  family_alerts?: { on: boolean };
  /** 瀏覽器 Web Push（異常預警即時通知） */
  web_push?: { on: boolean };
  /** 每天早上 7 點的天氣＋健康提醒（推播）；選好縣市就開 */
  daily_weather?: { on: boolean; county: string | null };
  /** 每日平安打卡：到 deadline 點（台北時間）還沒按「我今天很好」→ 提醒自己，兩小時後通知家人 */
  daily_checkin?: { on: boolean; deadline: number; pause_until?: string };
  /** 使用 AI 功能前的同意（ai-consent.ts） */
  ai_consent?: import("./ai-consent").AiConsentSetting;
}

export interface AiSuggestion {
  headline: string;
  reason: string;
  recommendations: { name: string; emoji: string; cal: number; color: string }[];
}

export interface FamilyPermissions {
  calories?: boolean;
  alerts?: boolean;
  diary?: boolean;
  voice?: boolean;
  /** 研學團抵達通知（長輩同意才開，預設關） */
  trips?: boolean;
  /** 出遊影片：家人看得到、可以按讚留言（沒設定＝看得到） */
  videos?: boolean;
  /** 手錶記到跌倒、心跳太快／太慢、心律不規則時通知（長輩同意才開，預設關；健康警示也要開著） */
  watch?: boolean;
  /** 讓這位家人幫忙設定用藥、回診、緊急聯絡卡、報平安（沒設定＝不行，見 family-setup.ts） */
  setup?: boolean;
}

/** 後台每月成本（/api/admin/costs） */
export interface AdminCostsResponse {
  month: string;
  months: string[];
  settings: import("./admin-costs").CostSettings;
  summary: Omit<import("./admin-costs").CostSummary, "topUsers"> & { topUsers: { user_id: string; points: number; calls: number; email: string | null }[] };
  rates: Record<string, import("./admin-costs").TokenRate>;
  lk888: { balance: number | null; monthUsed: { used: number; since: string } | null; daysLeft: number | null };
  /** basic／pro = Stripe 付款的人；granted = 後台手動開通、不算收入 */
  revenue: { basic: number; pro: number; granted?: { basic: number; pro: number }; prices: { basic: number; pro: number } };
}

/** 動動腦的統計（/api/brain） */
export interface BrainStats {
  today: { day: string; played: boolean; correct: boolean | null };
  streak: number;
  longest: number;
  days: number;
  correctDays: number;
}

/** 子女儀表板：單一長輩狀態總覽 */
export interface ElderOverview {
  elder_id: string;
  name: string;
  relationship: string;
  permissions: Record<string, boolean>;
  overall: "normal" | "attention" | "alert";
  meals: { logged: number; lastAt: string | null } | null;
  meds: { total: number; taken: number } | null;
  bp: { systolic: number; diastolic: number; at: string } | null;
  glucose: { value: number; at: string } | null;
  alerts_unresolved: number;
  latest_alert: { title: string; severity: string; created_at: string } | null;
  iot: { lastActivityAt: string | null; temp: number | null; recentCritical: boolean } | null;
  shi: number | null;
  /** 每日平安打卡（長輩沒開就是 null） */
  checkin: { deadline: number; checked_at: string | null; state: "done" | "paused" | "waiting" | "late"; paused_until?: string | null } | null;
  /** 14 天內的下一次回診（長輩選了讓家人知道的才有） */
  next_appointment: import("./clinic-appointments").ClinicAppointment | null;
}

/** 書本練習內容（管理員） */
export interface AdminChapterListItem {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  overridden: boolean;
  /** 後台新增的章節 */
  custom: boolean;
  published: boolean;
  updated_at: string | null;
}
export interface AdminChapterDetail {
  id: string;
  title: string;
  custom: boolean;
  published: boolean;
  defaults: ChapterOverrides;
  overrides: ChapterOverrides;
  updated_at: string | null;
}

/** 白標品牌（管理員） */
export interface BrandRow {
  id: string;
  host: string;
  app_name: string;
  tagline: string | null;
  primary_color: string;
  primary_deep: string;
  primary_soft: string;
  logo_emoji: string | null;
  active: boolean;
  created_at: string;
}

/** 管理員遙測總覽 */
export interface AdminTelemetry {
  product?: ReturnType<typeof import("./product-metrics").productMetrics> | null;
  reports?: { id: string; kind: string; work_id: string; target_id: string; created_at: string }[] | null;
  lineLogins?: ReturnType<typeof import("./product-metrics").lineLoginMetrics> | null;
  stages?: number[] | null;
  health?: Awaited<ReturnType<typeof import("./ai/model-health").modelHealth>>;
  montage?: ReturnType<typeof import("./ai/model-health").montageHealth> | null;
  days: number;
  total_events: number;
  active_users: number;
  error_count: number;
  usage: { name: string; count: number; users: number }[];
  top_errors: { message: string; count: number }[];
  recent_errors: { name: string; message: string; path: string | null; at: string }[];
  /** 事件太多、只讀到最近的一部分 */
  truncated?: boolean;
  /** 首頁點擊（羅盤類別、打開功能、下面的分頁）；舊版 API 沒有 */
  clicks?: import("@/lib/admin-clicks").ClickStats;
}

/** IoT 居家感測裝置 */
export interface IotDevice {
  id: string;
  user_id: string;
  external_id: string | null;
  kind: "presence" | "bed" | "sos" | "env";
  name: string;
  room: string | null;
  source: "mock" | "lifesmart";
  last_state: Record<string, unknown>;
  last_event_at: string | null;
  created_at: string;
}

/** IoT 感測事件 */
export interface IotEvent {
  id: string;
  user_id: string;
  device_id: string | null;
  event_kind: "activity" | "fall" | "sos" | "leave_bed" | "in_bed" | "environment";
  severity: "info" | "warning" | "critical";
  data: Record<string, unknown>;
  occurred_at: string;
  source: string;
  created_at: string;
}

/** SMART RADAR / SHI 檢測記錄 */
export interface SmartAssessment {
  id: string;
  user_id: string;
  score_s: number;
  score_m: number;
  score_a: number;
  score_r: number;
  score_t: number;
  shi: number;
  answers: number[];
  created_at: string;
}

/** 後端 cron 偵測寫入的異常警報記錄（已通知家人） */
export interface PersistedAlert {
  id: string;
  elder_id: string;
  alert_type:
    | "inactivity"
    | "blood_pressure"
    | "blood_glucose"
    | "weight_change"
    | "missed_medication";
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  notified_family: { family_id: string; email: string; sent_at: string }[];
  resolved: boolean;
  resolved_at: string | null;
  created_at: string;
}

export interface PrescriptionResult {
  medications: {
    name: string;
    english_name?: string | null;
    dose?: string | null;
    frequency?: string | null;
    timing?: string | null;
    duration?: string | null;
    purpose?: string | null;
    warnings?: string[] | null;
    side_effects?: string[] | null;
  }[];
  summary?: string;
}

export interface HealthMetric {
  id: string;
  user_id: string;
  metric_type: "weight" | "blood_pressure" | "blood_glucose";
  measured_at: string;
  weight_kg: number | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  glucose_mg_dl: number | null;
  glucose_context: "fasting" | "before_meal" | "after_meal" | "bedtime" | null;
  notes: string | null;
  /** "apple_health" = 從 iPhone 的「健康」App 匯入；手動記的是 null（舊資料沒有這欄） */
  source?: string | null;
}

/** daily_steps 的一列（從 Apple 健康同步來的） */
export interface AppleDailyRow {
  day: string;
  steps: number | null;
  resting_hr?: number | null;
  sleep_minutes?: number | null;
  updated_at: string;
}

export interface WeeklyReport {
  range: { from: string; to: string };
  meals: {
    days_logged: number;
    meals_count: number;
    total_calories: number;
    avg_calories: number;
    protein_g: number;
    carb_g: number;
    fat_g: number;
  };
  exercise: {
    minutes: number;
    kcal_burned: number;
  };
  health: {
    weight: { latest: number | null; change: number | null } | null;
    blood_pressure: { systolic: number | null; diastolic: number | null; status: string } | null;
    blood_glucose: { value: number | null; status: string } | null;
  };
  tips: string[];
  family_summary?: string[];
}

export interface FamilySetupElder {
  id: string;
  name: string;
  /** 長輩的方案能不能用用藥提醒（不是家人的方案） */
  canMedicationReminders: boolean;
}

/** 家人幫忙設定能改的欄位 */
export interface FamilySetupPatch {
  chronic_conditions?: string[];
  medications?: ProfileMedication[];
  alert_thresholds?: AlertThresholdSettings;
  emergency_contact?: EmergencyContact | null;
  daily_checkin?: { on: boolean; deadline: number };
  /** familySetupBackend 自己帶：上次讀到的藥，伺服器拿來和長輩這段時間的改動合併 */
  medications_base?: { name: string; added_at?: string | null }[];
}

/**
 * 回診提醒、健康狀況、緊急聯絡卡這幾個畫面要讀寫的東西；
 * 長輩自己用 selfBackend，家人幫忙設定用 familySetupBackend(elderId)（畫面不用知道是誰在改）
 */
export interface ProfileBackend {
  getProfile(): Promise<{ profile: ProfileData }>;
  updateProfile(patch: FamilySetupPatch): Promise<{ profile: ProfileData }>;
  listAppointments(): Promise<{ appointments: import("./clinic-appointments").ClinicAppointment[] }>;
  createAppointment(input: import("./clinic-appointments").AppointmentInput): Promise<{ appointment: import("./clinic-appointments").ClinicAppointment }>;
  updateAppointment(id: string, input: import("./clinic-appointments").AppointmentInput): Promise<{ appointment: import("./clinic-appointments").ClinicAppointment }>;
  deleteAppointment(id: string): Promise<{ ok: true }>;
}

export const selfBackend: ProfileBackend = {
  getProfile: () => api.getProfile(),
  updateProfile: (patch) => api.updateProfile(patch as Partial<ProfileData>),
  listAppointments: () => api.listAppointments(),
  createAppointment: (input) => api.createAppointment(input),
  updateAppointment: (id, input) => api.updateAppointment(id, input),
  deleteAppointment: (id) => api.deleteAppointment(id),
};

export function familySetupBackend(elderId: string): ProfileBackend {
  const base = `/api/family/setup/${elderId}`;
  // 上次讀到的藥：存的時候一起送，長輩在這段時間自己加的藥才不會被家人的舊清單刪掉
  let loadedMeds: { name: string; added_at?: string | null }[] | null = null;
  const remember = <T extends { profile: ProfileData }>(r: T): T => {
    loadedMeds = (r.profile.medications ?? []).map((m) => ({ name: m.name, added_at: m.added_at ?? null }));
    return r;
  };
  return {
    getProfile: () => api.familySetup(elderId).then(remember),
    updateProfile: (patch) =>
      api.updateFamilySetup(elderId, patch.medications && loadedMeds ? { ...patch, medications_base: loadedMeds } : patch).then(remember),
    listAppointments: () => apiFetch(`${base}/appointments`),
    createAppointment: (input) => apiFetch(`${base}/appointments`, { method: "POST", json: input }),
    updateAppointment: (id, input) => apiFetch(`${base}/appointments/${id}`, { method: "PUT", json: input }),
    deleteAppointment: (id) => apiFetch(`${base}/appointments/${id}`, { method: "DELETE" }),
  };
}

export interface FamilyLink {
  id: string;
  owner_id: string;
  family_user_id: string | null;
  family_name: string;
  relationship: string;
  invite_code: string | null;
  invite_expires_at: string | null;
  permissions: FamilyPermissions;
  status: "pending" | "accepted" | "revoked";
  created_at: string;
}

export interface MealRecord {
  id: string;
  user_id: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  eaten_at: string;
  photo_url?: string | null;
  items: { name: string; amount?: string; cal: number; emoji?: string; color?: string }[];
  total_cal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  portion: number;
  notes: string | null;
}

export interface FavoriteMeal {
  id: string;
  user_id: string;
  name: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  items: { name: string; amount?: string; cal: number; emoji?: string; color?: string }[];
  total_cal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  created_at: string;
}

export interface ExerciseRecord {
  id: string;
  user_id: string;
  exercise_type: string;
  minutes: number;
  kcal_burned: number;
  performed_at: string;
}

/** points＝算力（算法同「每月成本」），pointNtd＝1 算力幾台幣 */
export interface AdminUsageSummary {
  totalPoints: number;
  pointNtd: number;
  users: number;
  byService: { service: string; count: number; points: number; tokens: number }[];
  daily: { date: string; points: number; count: number }[];
  topUsers: { user_id: string; email: string | null; points: number; count: number }[];
}

export interface AdminFeatureGrant {
  id: string;
  user_id: string;
  feature: string;
  tier: string;
  expires_at: string | null;
  note: string | null;
  created_at: string;
  email: string | null;
  display_name?: string | null;
  user_tier?: string;
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  subscription_tier: "free" | "basic" | "pro";
  subscription_expires_at: string | null;
  is_admin: boolean;
  created_at: string;
  meals_count?: number;
  /** 過去 30 天 AI 花了幾算力 */
  ai_points_30d?: number;
}

export interface AdminConversationSession {
  session_id: string | null;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  started_at: string;
  latest_at: string;
  message_count: number;
  user_message_count: number;
  preview: string;
}

export interface ApiConfigRow {
  id: string;
  provider: "gemini" | "openai" | "anthropic";
  model_default: string | null;
  enabled: boolean;
  monthly_budget_usd: number | null;
  notes: string | null;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  audio_url: string | null;
  ai_usage_id: string | null;
  session_id: string | null;
  created_at: string;
}

export interface AchievementsResponse {
  stats: import("./achievements").UserStats;
  achievements: import("./achievements").AchievementProgress[];
  unlocked_count: number;
  total_count: number;
}

export interface PartnerCampaign {
  id: string;
  title: string;
  description: string;
  partner_name: string;
  cta_label: string | null;
  cta_url: string | null;
  image_url: string | null;
  tags: string[];
  disclaimer: string | null;
}

export interface AdminPartnerCampaign extends PartnerCampaign {
  priority: number;
  starts_at: string;
  ends_at: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
  metrics?: { impressions: number; clicks: number };
}

/** 家人看板：一位長輩的出遊影片 */
export interface FamilyElderVideos {
  elder_id: string;
  name: string;
  videos: TravelVideo[];
}

/** 後台：兌換碼活動 */
export interface AdminPromoCampaign {
  id: string;
  name: string;
  tier: "basic" | "pro";
  days: number;
  redeem_until: string | null;
  note: string;
  disabled: boolean;
  created_at: string;
  issued: number;
  redeemed: number;
}
