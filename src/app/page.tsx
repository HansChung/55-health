"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { markTourSeen, tourSeen } from "@/lib/first-tour";
import { ensureAiConsent, syncAiConsent, useAiConsentState } from "@/lib/ai-consent-client";
import { AiConsentSheet } from "@/components/ai-consent-sheet";
import { trackEvent } from "@/lib/telemetry";
import { Tab, Modal, Subpage, Meal, FoodResult, MealType } from "@/lib/types";
import { MOCK_RESULT } from "@/lib/mock-data";
import { BottomNav } from "@/components/bottom-nav";
import { SosButton } from "@/components/sos-button";
import { AchievementToast } from "@/components/achievement-toast";
import { HomeScreen, type MenuSource } from "@/screens/home-screen";
import { dailyHighlight } from "@/lib/partner-deals";
import { DietScreen } from "@/screens/diet-screen";
import { CategoryScreen, type CategoryView } from "@/screens/category-screen";
import { ProfileScreen } from "@/screens/profile-screen";
import { lazyScreen } from "@/components/lazy-screen";
import { preloadInOrder } from "@/lib/lazy-loader";
import { LoginScreen } from "@/screens/login-screen";
import type { MenuActions, MenuId } from "@/lib/feature-menu";
import { saveGreetingSeed } from "@/lib/greeting-video";
import { hasPendingCardSave, savePendingCardSave } from "@/lib/card-holder";
import { clearPendingRedeem, peekPendingRedeem, savePendingRedeem } from "@/lib/promo-codes";
import { IOS_PLAN_LIMIT_MESSAGE, isIosApp, paymentsHidden, useIsIosApp } from "@/lib/native-app";
import { photoPayload } from "@/lib/direct-upload";
import { takeAskSeed, type AskSeed } from "@/lib/ask";
import { takePhotoAskSeed } from "@/lib/photo-ask";
import { lineErrorMessage } from "@/lib/line-login";
import { useAppleHealthAutoSync, useHasAppleHealth } from "@/lib/apple-health-client";
import { useDeviceLink } from "@/lib/device-link";
import { useNativeMedicationReminders } from "@/lib/native-reminders";
import { useWatchEventsSync } from "@/lib/watch-events-client";
import { StampResultSheet, type StampSheetState } from "@/components/stamp-result-sheet";
import { PhotoSourceSheet } from "@/components/photo-source-sheet";
import type { MealRecord, AiSuggestion, ProfileMedication, HealthMetric, FavoriteMeal, PartnerCampaign, AchievementsResponse } from "@/lib/api-client";
import type { AchievementProgress } from "@/lib/achievements";
import { useAuth, type AppProfile } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useDisplaySettings } from "@/hooks/use-display-settings";
import { api } from "@/lib/api-client";
import type { FoodAnalysisResult } from "@/lib/ai/gemini";
import { mergeMealsWithSlots, guessMealType } from "@/lib/meal-utils";
import { compressImage } from "@/lib/image-utils";
import { uploadMealPhoto } from "@/lib/upload-photo";
import type { FoodItem } from "@/lib/types";
import { getPendingMedicationReminders, isSameLocalDay } from "@/lib/medication-utils";
import { generateHealthAlerts } from "@/lib/health-alerts";
import { applyPlanSettings, featureEnabled, hasFeature, requiredTierLabel, type FeatureKey, type SubscriptionTier } from "@/lib/feature-gates";
import type { ChapterIntentHint } from "@/lib/chapter-opening";

// ── 點到才載入的畫面（首頁只抓首頁要用的；順序＝趁空檔預先抓的順序，常用的排前面） ──
const CameraScreen = lazyScreen(() => import("@/screens/camera-screen").then((m) => m.CameraScreen));
const AskScreen = lazyScreen(() => import("@/screens/ask-screen").then((m) => m.AskScreen));
const ResultScreen = lazyScreen(() => import("@/screens/result-screen").then((m) => m.ResultScreen));
const VoiceScreen = lazyScreen(() => import("@/screens/voice-screen").then((m) => m.VoiceScreen));
const MealDetailSheet = lazyScreen(() => import("@/screens/meal-detail-sheet").then((m) => m.MealDetailSheet));
const SuggestionSheet = lazyScreen(() => import("@/screens/suggestion-sheet").then((m) => m.SuggestionSheet));
const HealthMetricsScreen = lazyScreen(() => import("@/screens/health-metrics-screen").then((m) => m.HealthMetricsScreen));
const ChronicDiseaseScreen = lazyScreen(() => import("@/screens/chronic-disease-screen").then((m) => m.ChronicDiseaseScreen));
const CaregiverScreen = lazyScreen(() => import("@/screens/caregiver-screen").then((m) => m.CaregiverScreen));
const FamilyShareScreen = lazyScreen(() => import("@/screens/family-share-screen").then((m) => m.FamilyShareScreen));
const PhotoAskScreen = lazyScreen(() => import("@/screens/photo-ask-screen").then((m) => m.PhotoAskScreen));
const ScamCheckScreen = lazyScreen(() => import("@/screens/scam-check-screen").then((m) => m.ScamCheckScreen));
const ClinicScreen = lazyScreen(() => import("@/screens/clinic-screen").then((m) => m.ClinicScreen));
const StoriesScreen = lazyScreen(() => import("@/screens/stories-screen").then((m) => m.StoriesScreen));
const TravelVideoScreen = lazyScreen(() => import("@/screens/travel-video-screen").then((m) => m.TravelVideoScreen));
const WeatherScreen = lazyScreen(() => import("@/screens/weather-screen").then((m) => m.WeatherScreen));
const BrainGameScreen = lazyScreen(() => import("@/screens/brain-game-screen").then((m) => m.BrainGameScreen));
const VoiceNotesScreen = lazyScreen(() => import("@/screens/voice-notes-screen").then((m) => m.VoiceNotesScreen));
const BirthdaysScreen = lazyScreen(() => import("@/screens/birthdays-screen").then((m) => m.BirthdaysScreen));
const GreetingCardScreen = lazyScreen(() => import("@/screens/greeting-card-screen").then((m) => m.GreetingCardScreen));
const TravelMapScreen = lazyScreen(() => import("@/screens/travel-map-screen").then((m) => m.TravelMapScreen));
const DealsScreen = lazyScreen(() => import("@/screens/deals-screen").then((m) => m.DealsScreen));
const RedeemSheet = lazyScreen(() => import("@/components/redeem-sheet").then((m) => m.RedeemSheet));
const EmergencyCardScreen = lazyScreen(() => import("@/screens/emergency-card-screen").then((m) => m.EmergencyCardScreen));
const BusinessCardScreen = lazyScreen(() => import("@/screens/business-card-screen").then((m) => m.BusinessCardScreen));
const StudyToursScreen = lazyScreen(() => import("@/screens/study-tours-screen").then((m) => m.StudyToursScreen));
const ExerciseScreen = lazyScreen(() => import("@/screens/exercise-screen").then((m) => m.ExerciseScreen));
const WeeklyReportScreen = lazyScreen(() => import("@/screens/weekly-report-screen").then((m) => m.WeeklyReportScreen));
const NotificationScreen = lazyScreen(() => import("@/screens/notification-screen").then((m) => m.NotificationScreen));
const EditProfileScreen = lazyScreen(() => import("@/screens/edit-profile-screen").then((m) => m.EditProfileScreen));
const FontSizeScreen = lazyScreen(() => import("@/screens/font-size-screen").then((m) => m.FontSizeScreen));
const AlertsCenterScreen = lazyScreen(() => import("@/screens/alerts-center-screen").then((m) => m.AlertsCenterScreen));
const AchievementsScreen = lazyScreen(() => import("@/screens/achievements-screen").then((m) => m.AchievementsScreen));
const PrescriptionScanScreen = lazyScreen(() => import("@/screens/prescription-scan-screen").then((m) => m.PrescriptionScanScreen));
const SmartScreen = lazyScreen(() => import("@/screens/smart-screen").then((m) => m.SmartScreen));
const BlueprintScreen = lazyScreen(() => import("@/screens/blueprint-screen").then((m) => m.BlueprintScreen));
const IotScreen = lazyScreen(() => import("@/screens/iot-screen").then((m) => m.IotScreen));
const FirstTour = lazyScreen(() => import("@/components/first-tour").then((m) => m.FirstTour));
const LAZY_SCREENS = [
  CameraScreen, AskScreen, ResultScreen, VoiceScreen, MealDetailSheet, SuggestionSheet, HealthMetricsScreen, ChronicDiseaseScreen,
  CaregiverScreen, FamilyShareScreen, PhotoAskScreen, ScamCheckScreen, ClinicScreen, StoriesScreen, TravelVideoScreen, WeatherScreen,
  BrainGameScreen, VoiceNotesScreen, BirthdaysScreen, TravelMapScreen, DealsScreen, RedeemSheet, GreetingCardScreen, EmergencyCardScreen, BusinessCardScreen, StudyToursScreen, ExerciseScreen, WeeklyReportScreen, NotificationScreen,
  EditProfileScreen, FontSizeScreen, AlertsCenterScreen, AchievementsScreen, PrescriptionScanScreen, SmartScreen, BlueprintScreen, IotScreen,
];

const PENDING_STAMP_KEY = "nuannuan_pending_stamp";

/**
 * 從書本連進來（?from=chapterXXXX）時，語音／相機上面的提示。
 * 章節資料很大（整本書的內容），所以只有真的從書本來才載入，平常開首頁不抓。
 */
async function loadChapterHint(from: string | null, open: string | null): Promise<ChapterIntentHint | null> {
  if (!from?.startsWith("chapter")) return null;
  try {
    const m = await import("@/lib/chapter-opening");
    const hint = m.getChapterDeepLinkHint(from, open);
    if (hint) {
      try {
        sessionStorage.setItem(m.CHAPTER_INTENT_KEY, JSON.stringify(hint));
      } catch { /* ignore */ }
    }
    return hint;
  } catch (e) {
    console.warn("[chapter-hint] 沒載入:", e);
    return null;
  }
}

export default function Page() {
  const { user, profile, loading, refreshProfile, setProfileDirectly } = useAuth();
  // iPhone App 連接了 Apple 健康的帳號：打開 App、回到前景時自動匯入新的血壓血糖體重和步數
  useAppleHealthAutoSync(user?.id);
  // iPhone App：主畫面小工具、Siri 用的裝置權杖（登入就連、換人就換，見 device-link.ts）
  useDeviceLink(user?.id);
  // iPhone App：吃藥提醒由手機自己排（本機通知，附「已吃」按鈕）
  useNativeMedicationReminders(user?.id, profile?.medications);
  // iPhone App：手錶記到跌倒、心跳異常時通知長輩同意的家人（連了 Apple 健康、家人開關打開才讀）
  useWatchEventsSync(user?.id);
  const signedIn = Boolean(user);
  const toast = useToast();

  // 如果用戶被 OAuth provider 丟回 /?code=xxx，自動轉到 /auth/callback
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    if (code && window.location.pathname === "/") {
      window.location.replace(`/auth/callback?code=${code}`);
    }
  }, []);

  const { fontScale, setFontScale } = useDisplaySettings(profile);

  const [tab, setTab] = useState<Tab>("home");
  // 首頁羅盤點的那一類（null＝在羅盤那一頁；all＝全部功能）
  const [category, setCategory] = useState<CategoryView | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [subpage, setSubpage] = useState<Subpage>(null);

  // 預設空的 3 餐 slots（不要再用假資料）
  const [meals, setMeals] = useState<Meal[]>(() => mergeMealsWithSlots([]));
  const [todayDbMeals, setTodayDbMeals] = useState<MealRecord[]>([]); // 真實 DB 紀錄，給 detail 用
  const [recentDbMeals, setRecentDbMeals] = useState<MealRecord[]>([]);
  const [recentMetrics, setRecentMetrics] = useState<HealthMetric[]>([]);
  const [favoriteMeals, setFavoriteMeals] = useState<FavoriteMeal[]>([]);
  const [favoritePickerMealType, setFavoritePickerMealType] = useState<MealType | null>(null);
  const [partnerCampaigns, setPartnerCampaigns] = useState<PartnerCampaign[]>([]);
  const [achievements, setAchievements] = useState<AchievementsResponse | null>(null);
  const [celebration, setCelebration] = useState<AchievementProgress[]>([]);
  const [smartShi, setSmartShi] = useState<number | null>(null);
  const [careElderCount, setCareElderCount] = useState(0);
  const [careNeedsAttention, setCareNeedsAttention] = useState(false);
  const [alertsElder, setAlertsElder] = useState<{ elderId: string; elderName: string } | null>(null);
  const [pendingResult, setPendingResult] = useState<FoodResult | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [selectedMeal, setSelectedMeal] = useState<MealRecord | null>(null);
  const [suggestion, setSuggestion] = useState<AiSuggestion | null>(null);
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  /** 今天 AI 建議的次數用完了（伺服器回的是今天最後一則）：建議視窗不再讓人按「換個建議」 */
  const [suggestionLimited, setSuggestionLimited] = useState(false);
  const [showPhotoSource, setShowPhotoSource] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const pendingOpenRef = useRef<string | null>(null);
  const [chapterIntent, setChapterIntent] = useState<ChapterIntentHint | null>(null);
  const [studyTourId, setStudyTourId] = useState<string | null>(null);
  const [studyToursKey, setStudyToursKey] = useState(0);
  const [stampSheet, setStampSheet] = useState<StampSheetState | null>(null);
  // 拍照問暖暖：從研學團打開時帶活動名稱，返回時回研學團
  // 從書本練習打開：問題先帶好（question、chapter）
  const [photoAsk, setPhotoAsk] = useState<{
    place: string | null;
    returnTo: Subpage;
    tourId: string | null;
    question?: string | null;
    chapter?: { id: string; title: string } | null;
  }>({
    place: null,
    returnTo: null,
    tourId: null,
  });
  // 打字問暖暖：書本範例帶來的那一句（讀一次就用掉）
  const [askSeed, setAskSeed] = useState<AskSeed | null>(null);
  // 我的故事集：書本 1105「讓聲音留下來」帶 &audio=1，直接打開錄音
  const [storiesAudio, setStoriesAudio] = useState(false);

  // 章節開篇 QR 深連結：/?open=voice|camera|photo&from=chapter0100
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const open = url.searchParams.get("open");
    if (open && ["voice", "camera", "photo", "travel-video", "study-tours", "photo-ask", "caregiver", "ask", "stories", "scam-check", "clinic", "health-metrics", "brain", "business-card", "weather", "emergency-card", "birthdays", "travel-map", "greeting-card", "family-share", "voice-notes", "deals"].includes(open)) {
      pendingOpenRef.current = open;
    }
    // 研學團站點 QR：/?stamp=代碼 → 先記下來（還沒登入的話登入後再蓋），網址上的代碼馬上拿掉
    const stamp = url.searchParams.get("stamp");
    if (stamp) {
      try {
        sessionStorage.setItem(PENDING_STAMP_KEY, stamp);
      } catch { /* ignore */ }
      url.searchParams.delete("stamp");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
    }
    // 兌換連結（組織發的）：/?redeem=12345678 → 先記下來（可能要先登入），網址上的碼拿掉
    const redeem = url.searchParams.get("redeem");
    if (redeem) {
      savePendingRedeem(redeem);
      url.searchParams.delete("redeem");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
    }
    // 別人名片上的「收進我的名片夾」：/?open=business-card&save=代碼 → 先記下來（可能要先登入），網址上的代碼拿掉
    const save = url.searchParams.get("save");
    if (save) {
      savePendingCardSave(save);
      url.searchParams.delete("save");
      const qs = url.searchParams.toString();
      window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
    }
    const from = url.searchParams.get("from");
    void loadChapterHint(from, url.searchParams.get("open")).then((hint) => {
      if (hint) setChapterIntent(hint);
    });
  }, []);

  // 有一張等著收的名片（用 LINE 登入轉一圈回來，網址上的 open 已經不見了）→ 登入後打開名片，名片畫面會把它收下
  useEffect(() => {
    if (loading || !signedIn) return;
    if (hasPendingCardSave() && featureEnabled("business_card")) setSubpage("business-card");
  }, [loading, signedIn]);

  useEffect(() => {
    if (loading || !user || !pendingOpenRef.current) return;
    const open = pendingOpenRef.current;
    pendingOpenRef.current = null;

    const url = new URL(window.location.href);
    const from = url.searchParams.get("from");
    if (from) trackEvent("chapter_entry_open", { from, open });

    // 若首屏 effect 尚未寫入，再補一次意圖
    void loadChapterHint(from, open).then((hint) => {
      if (hint) setChapterIntent(hint);
    });

    if (open === "voice") setModal("voice");
    else if (open === "camera") setModal("camera");
    else if (open === "photo") setShowPhotoSource(true);
    // 出遊影片做好的推播點進來（不在這裡擋方案：profile 可能還沒載完；配額由伺服器把關）
    // &mode=yearly 直接打開「年度回憶」分頁
    else if (open === "travel-video") {
      const mode = url.searchParams.get("mode");
      setTravelVideoMode(mode === "yearly" || mode === "montage" || mode === "mv" || mode === "greeting" ? mode : null);
      setSubpage("travel-video");
    }
    // 研學團：分享連結／候補轉正推播（&tour=活動 id 直接打開那一團）
    else if (open === "study-tours") {
      setStudyTourId(url.searchParams.get("tour"));
      setStudyToursKey((k) => k + 1);
      setSubpage("study-tours");
    }
    // 家人收到「長輩已抵達」通知點進來 → 家人狀況
    else if (open === "caregiver") setSubpage("caregiver");
    // 家人請長輩讓他幫忙設定（推播帶 &setup=家人的 id）→ 家人共享，直接問要不要同意
    else if (open === "family-share") {
      setFamilySetupRequest(url.searchParams.get("setup"));
      setSubpage("family");
    }
    // 健康紀錄（血壓、血糖趨勢）
    else if (open === "health-metrics") setSubpage("health-metrics");
    // 動動腦（每日一題）：後台關掉就不開，方案不夠就說要升級
    else if (open === "brain") {
      if (featureEnabled("brain_game")) requireFeature("brain_game", () => setSubpage("brain"));
    }
    // 家人生日（生日提醒的推播點進來）
    else if (open === "travel-map") {
      if (featureEnabled("travel_map")) requireFeature("travel_map", () => setSubpage("travel-map"));
    }
    // 在地好康（新好康的分享連結、推播）
    else if (open === "deals") {
      if (featureEnabled("partner_offers")) requireFeature("partner_offers", () => setSubpage("deals"));
    }
    // 祝福卡片
    else if (open === "greeting-card") {
      if (featureEnabled("greeting_card")) requireFeature("greeting_card", () => setSubpage("greeting-card"));
    }
    // 家人每日語音留言（推播點進來）
    else if (open === "voice-notes") {
      if (featureEnabled("family_voice")) setSubpage("voice-notes");
    }
    else if (open === "birthdays") {
      if (featureEnabled("birthday_reminder")) requireFeature("birthday_reminder", () => setSubpage("birthdays"));
    }
    // 緊急聯絡卡
    else if (open === "emergency-card") {
      if (featureEnabled("emergency_card")) requireFeature("emergency_card", () => setSubpage("emergency-card"));
    }
    // 今天天氣（沒設氣象署金鑰的話畫面會說還在準備中）
    else if (open === "weather") {
      if (featureEnabled("weather")) requireFeature("weather", () => setSubpage("weather"));
    }
    // 數位名片（別人名片分享頁上的「我也想做一張」）
    else if (open === "business-card") {
      if (featureEnabled("business_card")) requireFeature("business_card", () => setSubpage("business-card"));
    }
    // 打字問暖暖（書本練習的「打字問暖暖」：範例放在 sessionStorage，登入畫面也帶得過去）
    // 我的故事集（家人留言、按讚的推播點進來）
    else if (open === "stories") {
      setStoriesAudio(url.searchParams.get("audio") === "1");
      setSubpage("stories");
    }
    // 這則訊息可疑嗎？（書本第五章、安心保鑣的按鈕）
    else if (open === "scam-check") setSubpage("scam-check");
    // 看診小幫手
    else if (open === "clinic") setSubpage("clinic");
    else if (open === "ask") {
      setAskSeed(takeAskSeed());
      setSubpage("ask");
    }
    else if (open === "photo-ask") {
      // 所有人都能用（免費會員每天幾次，由伺服器把關）；書本練習帶來的問題先放好
      const seed = takePhotoAskSeed();
      setPhotoAsk({
        place: null,
        returnTo: null,
        tourId: null,
        question: seed?.question ?? null,
        chapter: seed ? { id: seed.chapterId, title: seed.chapterTitle } : null,
      });
      setSubpage("photo-ask");
    }

    url.searchParams.delete("open");
    url.searchParams.delete("from");
    url.searchParams.delete("tour");
    url.searchParams.delete("audio");
    url.searchParams.delete("setup");
    const qs = url.searchParams.toString();
    window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
  }, [loading, user]);

  // 首頁出來 3 秒後，趁空檔把其他畫面一個一個先抓好，之後點了不用等（手機開「省流量」就不抓）
  useEffect(() => {
    if (loading || !signedIn) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void preloadInOrder(LAZY_SCREENS.map((s) => () => (cancelled ? Promise.resolve() : s.preload())), 150);
    }, 3000);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [loading, signedIn]);

  // 掃了研學團站點 QR（可能是登入前掃的）→ 登入後蓋章
  useEffect(() => {
    if (loading || !user) return;
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(PENDING_STAMP_KEY);
      sessionStorage.removeItem(PENDING_STAMP_KEY);
    } catch { /* ignore */ }
    if (!token) return;
    setStampSheet({ status: "loading" });
    api
      .stampStudyTour(token)
      .then(({ result }) => {
        setStampSheet({ status: "done", result });
        trackEvent("study_tour_stamp", { newly: result.newly_stamped, completed: result.just_completed });
        if (result.newly_stamped) reloadAchievements().catch(console.error);
      })
      .catch((e) => setStampSheet({ status: "error", message: e instanceof Error && e.message ? e.message : "蓋章沒成功，請再掃一次" }));
  }, [loading, user]);

  const totalCal = useMemo(() => meals.reduce((s, m) => s + (m.cal || 0), 0), [meals]);
  const calorieGoal = profile?.calorie_goal ?? 1800;
  // 後台「方案與次數」：登入後載入一次（功能開關、最低方案、自己的個別開通）；planTier 是 "admin" 時全部可用
  // planTier 已經含兌換碼換來的方案（伺服器算好）；tier＝畫面上用的方案（管理員照個人資料上的）
  const [planTier, setPlanTier] = useState<SubscriptionTier | "admin" | null>(null);
  const [promoUntil, setPromoUntil] = useState<string | null>(null);
  const profileTier = (profile?.subscription_tier ?? "free") as SubscriptionTier;
  const tier: SubscriptionTier = planTier && planTier !== "admin" ? planTier : profileTier;
  // 輸入兌換碼：null＝關著；字串＝打開（兌換連結帶來的碼先填好，空字串＝自己打）
  const [redeemCode, setRedeemCode] = useState<string | null>(null);
  const iosApp = useIsIosApp();
  const appleHealth = useHasAppleHealth();
  const [planReload, setPlanReload] = useState(0);
  const [planVersion, setPlanVersion] = useState(0);
  // 今天天氣要氣象署金鑰：伺服器說有設才顯示入口
  const [weatherReady, setWeatherReady] = useState(false);
  const [travelVideoMode, setTravelVideoMode] = useState<"montage" | "mv" | "yearly" | "greeting" | null>(null);
  // 家人共享：哪位家人（family_user_id）剛剛請你讓他幫忙設定
  const [familySetupRequest, setFamilySetupRequest] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    api.planSettings()
      .then((r) => {
        if (!alive) return;
        applyPlanSettings(r.settings, r.grants);
        setPlanTier(r.tier);
        setPromoUntil(r.promoUntil ?? null);
        setWeatherReady(Boolean(r.services?.weather));
        setPlanVersion((v) => v + 1);
      })
      .catch(() => undefined); // 載不到就用預設規則（伺服器仍會把關）
    return () => { alive = false; };
  }, [user, profile?.subscription_tier, planReload]);

  // 兌換連結帶來的碼：登入後打開兌換畫面（碼先填好，按「兌換」才兌換）。碼在兌換畫面關掉時才清掉：
  // 開發模式、登入狀態更新時畫面可能重新掛上，先清掉的話碼就不見了
  useEffect(() => {
    if (loading || !signedIn) return;
    const code = peekPendingRedeem();
    // iPhone App 裡不能用兌換碼開通功能（App Store 3.1.1）
    if (code && !isIosApp()) setRedeemCode(code);
  }, [loading, signedIn]);
  const gateTier = planTier ?? tier;
  const medicationReminders = useMemo(
    () =>
      hasFeature(gateTier, "medication_reminders")
        ? getPendingMedicationReminders(profile?.medications ?? []).slice(0, 3)
        : [],
    [gateTier, planVersion, profile?.medications]
  );
  const allHealthAlerts = useMemo(
    () =>
      generateHealthAlerts({
        meals: recentDbMeals,
        metrics: recentMetrics,
        medications: profile?.medications ?? [],
      }),
    [recentDbMeals, recentMetrics, profile?.medications]
  );
  const healthAlerts = useMemo(
    () => (hasFeature(gateTier, "health_alerts") ? allHealthAlerts.slice(0, 3) : []),
    [gateTier, planVersion, allHealthAlerts]
  );

  const requireFeature = (feature: FeatureKey, action: () => void) => {
    if (hasFeature(gateTier, feature)) {
      action();
      return;
    }
    if (!featureEnabled(feature)) {
      toast.info("這個功能暫時停用，請稍後再試。");
      return;
    }
    // 不收費（預設）或 iPhone App 裡（App Store 3.1.1）：不提升級、不帶去付款頁
    if (paymentsHidden()) {
      toast.info(IOS_PLAN_LIMIT_MESSAGE);
      return;
    }
    toast.info(`這是${requiredTierLabel(feature)}功能，升級後就可以使用。`);
    window.location.href = "/pricing";
  };

  const reloadMeals = async () => {
    try {
      const { meals: dbMeals } = await api.listMeals(7);
      const todayMeals = dbMeals.filter((m) => isSameLocalDay(new Date(m.eaten_at), new Date()));
      setRecentDbMeals(dbMeals);
      setTodayDbMeals(todayMeals);
      setMeals(mergeMealsWithSlots(dbMeals));
    } catch (e) {
      console.error("載入餐點失敗:", e);
    }
  };

  const reloadMetrics = async () => {
    try {
      const { metrics } = await api.listMetrics(undefined, 7);
      setRecentMetrics(metrics);
    } catch (e) {
      console.error("載入健康數值失敗:", e);
    }
  };

  const reloadFavoriteMeals = async () => {
    if (!hasFeature(gateTier, "favorite_meals")) {
      setFavoriteMeals([]);
      return;
    }
    try {
      const { favorites } = await api.listFavoriteMeals();
      setFavoriteMeals(favorites);
    } catch (e) {
      console.error("載入常吃餐點失敗:", e);
    }
  };

  const reloadPartnerCampaigns = async () => {
    if (!hasFeature(gateTier, "partner_offers")) {
      setPartnerCampaigns([]);
      return;
    }
    try {
      const { campaigns } = await api.listPartnerCampaigns();
      setPartnerCampaigns(campaigns);
      // 首頁只看得到今天推薦的那一則（標題）；其他的在好康頁捲到才記
      const highlight = dailyHighlight(campaigns);
      if (highlight) api.trackPartnerCampaign(highlight.id, "impression").catch(console.error);
    } catch (e) {
      console.error("載入合作活動失敗:", e);
    }
  };

  const ACHV_SEEN_KEY = "nuannuan_unlocked_v1";

  const reloadAchievements = async () => {
    if (!user) return;
    try {
      const data = await api.getAchievements();
      setAchievements(data);

      // 偵測「新解鎖」並跳慶祝（第一次載入只建立基準，不慶祝）
      const unlockedNow = data.achievements.filter((a) => a.unlocked);
      const unlockedIds = unlockedNow.map((a) => a.achievement.id);
      if (typeof window !== "undefined") {
        let seen: string[] | null = null;
        try {
          const raw = localStorage.getItem(ACHV_SEEN_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.userId === user.id && Array.isArray(parsed.ids)) seen = parsed.ids;
          }
        } catch {}

        if (seen) {
          const fresh = unlockedNow.filter((a) => !seen!.includes(a.achievement.id));
          if (fresh.length > 0) setCelebration(fresh);
        }
        localStorage.setItem(ACHV_SEEN_KEY, JSON.stringify({ userId: user.id, ids: unlockedIds }));
      }
    } catch (e) {
      console.error("載入成就失敗:", e);
    }
  };

  const reloadSmart = async () => {
    if (!user) return;
    try {
      const { assessments } = await api.listSmartAssessments();
      setSmartShi(assessments[0]?.shi ?? null);
    } catch (e) {
      console.error("載入幸福指數失敗:", e);
    }
  };

  const reloadCaregiver = async () => {
    if (!user) return;
    try {
      const { elders } = await api.familyOverview();
      setCareElderCount(elders.length);
      setCareNeedsAttention(elders.some((e) => e.overall !== "normal"));
    } catch (e) {
      console.error("載入家人狀況失敗:", e);
    }
  };

  const openMealDetail = (mealType: string) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const found = todayDbMeals.find(
      (m) => m.meal_type === mealType && new Date(m.eaten_at) >= todayStart
    );
    if (found) setSelectedMeal(found);
  };

  const yesterdayMealsByType = useMemo(
    () =>
      recentDbMeals.reduce((acc, meal) => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (isSameLocalDay(new Date(meal.eaten_at), yesterday)) {
          acc[meal.meal_type] = meal;
        }
        return acc;
      }, {} as Partial<Record<MealType, MealRecord>>),
    [recentDbMeals]
  );

  const handleRepeatYesterdayMeal = async (mealType: MealType) => {
    const source = yesterdayMealsByType[mealType];
    if (!source) return;

    const now = new Date();
    try {
      await api.createMeal({
        meal_type: mealType,
        items: source.items,
        total_cal: source.total_cal,
        protein_g: source.protein_g,
        carb_g: source.carb_g,
        fat_g: source.fat_g,
        portion: source.portion,
        notes: source.notes ?? undefined,
        photo_url: source.photo_url ?? undefined,
        eaten_at: now.toISOString(),
      });
      trackEvent("meal_reused", { source: "yesterday" });
      await reloadMeals();
      loadSuggestion(true).catch(console.error);
    } catch (e) {
      console.error("複製昨天餐點失敗:", e);
      toast.error("複製餐點沒成功，請再試一次。");
    }
  };

  const handleDeleteMeal = async () => {
    if (!selectedMeal) return;
    try {
      await api.deleteMeal(selectedMeal.id);
      setSelectedMeal(null);
      await reloadMeals();
      // 刪除後也重新生成建議（用戶今天吃的內容變了）
      loadSuggestion(true).catch(console.error);
    } catch (e) {
      console.error("刪除餐點失敗:", e);
      toast.error("刪除沒成功，請再試一次。");
    }
  };

  const handleTakeMedication = async (medication: ProfileMedication, time: string) => {
    if (!profile) return;
    try {
      // 只標記這一次（一天三次的藥，吃了早上那顆，中午、晚上的提醒還在）；伺服器拿最新清單改
      const { profile: updated } = await api.takeMedication(medication, time);
      setProfileDirectly(updated as AppProfile);
    } catch (e) {
      console.error("更新用藥狀態失敗:", e);
      toast.error("用藥記錄沒存成功，網路不穩時請稍後再點一次。");
    }
  };

  // 載入真實餐點（永遠覆蓋，空的就是空的）
  useEffect(() => {
    if (!user) return;
    reloadMeals();
    reloadMetrics();
    reloadFavoriteMeals();
    reloadPartnerCampaigns();
  }, [user, tier]);

  // 成就：初次載入、餐點/指標/用藥改變、或關閉子頁面（運動/拍藥袋）時重新計算並偵測新解鎖
  useEffect(() => {
    if (!user) return;
    reloadAchievements();
    reloadSmart(); // 從智慧幸福檢測返回時刷新首頁 SHI
    reloadCaregiver(); // 家人狀況（子女視角）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, recentDbMeals.length, recentMetrics.length, profile?.medications?.length, subpage]);

  const handleSaveFavoriteMeal = async (meal: MealRecord) => {
    if (!hasFeature(gateTier, "favorite_meals")) {
      requireFeature("favorite_meals", () => {});
      return;
    }
    const name = meal.items.map((it) => it.name).join("、").slice(0, 80) || "常吃餐點";
    try {
      await api.createFavoriteMeal({
        name,
        meal_type: meal.meal_type,
        items: meal.items,
        total_cal: meal.total_cal,
        protein_g: meal.protein_g,
        carb_g: meal.carb_g,
        fat_g: meal.fat_g,
      });
      await reloadFavoriteMeals();
      toast.success("已存成常吃餐點，下次一鍵就能加。");
    } catch (e) {
      console.error("儲存常吃餐點失敗:", e);
      toast.error("存常吃餐點沒成功，請再試一次。");
    }
  };

  const handleUseFavoriteMeal = async (favorite: FavoriteMeal) => {
    if (!hasFeature(gateTier, "favorite_meals")) {
      requireFeature("favorite_meals", () => {});
      return;
    }
    try {
      await api.createMeal({
        meal_type: favoritePickerMealType ?? favorite.meal_type,
        items: favorite.items,
        total_cal: favorite.total_cal,
        protein_g: favorite.protein_g,
        carb_g: favorite.carb_g,
        fat_g: favorite.fat_g,
        eaten_at: new Date().toISOString(),
      });
      trackEvent("meal_reused", { source: "favorite" });
      setFavoritePickerMealType(null);
      await reloadMeals();
      loadSuggestion(true).catch(console.error);
    } catch (e) {
      console.error("加入常吃餐點失敗:", e);
      toast.error("加入餐點沒成功，請再試一次。");
    }
  };

  // 載入 AI 建議（有 localStorage 快取，1 小時內不重複呼叫；伺服器另有快取：今天吃的沒變就不會重叫 AI）
  const SUGGEST_CACHE_KEY = "nuannuan_suggestion_v1";
  const SUGGEST_CACHE_MS = 60 * 60 * 1000; // 1 小時

  const loadSuggestion = async (force = false) => {
    if (!user) return;

    // 先看 localStorage 快取
    if (!force && typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(SUGGEST_CACHE_KEY);
        if (cached) {
          const { suggestion, ts, userId } = JSON.parse(cached);
          if (userId === user.id && Date.now() - ts < SUGGEST_CACHE_MS) {
            setSuggestion(suggestion);
            return; // 用快取，不打 API
          }
        }
      } catch {}
    }

    setSuggestionLoading(true);
    try {
      const { suggestion, limited } = await api.getSuggestion({ auto: true });
      setSuggestion(suggestion);
      setSuggestionLimited(Boolean(limited));
      if (typeof window !== "undefined") {
        localStorage.setItem(SUGGEST_CACHE_KEY, JSON.stringify({
          suggestion, ts: Date.now(), userId: user.id,
        }));
      }
    } catch (e) {
      console.warn("loadSuggestion failed (fallback to default):", (e as Error).message);
      // 不顯示錯誤給用戶，畫面會 fallback 到預設訊息
    }
    setSuggestionLoading(false);
  };

  // 使用 AI 功能前的同意：記在個人資料裡，載入後告訴 apiFetch（還沒載入時先用這台裝置記的）
  const aiAgreed = useAiConsentState().agreed;
  useEffect(() => {
    syncAiConsent(user?.id ?? null, profile ? profile.notification_settings?.ai_consent ?? null : undefined);
  }, [user?.id, profile]);

  // 還沒同意時不會去要 AI 建議；同意之後補載入
  useEffect(() => {
    if (!user) return;
    loadSuggestion();
  }, [user, aiAgreed]);

  // iPhone App：按了通知就打開通知裡的那一頁（網頁推播由 sw.js 處理）
  useEffect(() => {
    import("@/lib/push/native")
      .then((m) => m.listenForNotificationTaps())
      .catch((e) => console.warn("[push] tap listener:", e));
  }, []);

  // 這台裝置的推播訂閱綁到現在登入的人（同一支手機換人登入時，通知跟著人走）
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    import("@/lib/push/client")
      .then((m) => m.syncPushSubscription())
      .catch((e) => console.warn("[push] sync:", e));
  }, [userId]);

  // 第一次打開的帶路：每個帳號在這台裝置自動出現一次（在首頁、沒開別的畫面時才出來）
  const [replaying, setReplaying] = useState(false);
  const [tour, setTour] = useState(false);
  const homeIdle = tab === "home" && !category && !modal && !subpage && !showPhotoSource && !analyzing
    && !stampSheet && redeemCode === null && celebration.length === 0;
  useEffect(() => {
    // 方案讀不到也照樣帶（拍餐點那一步照個人資料上的方案判斷）
    if (!userId || loading || !profile || tour || !homeIdle || tourSeen(userId)) return;
    const t = window.setTimeout(() => {
      trackEvent("tour_start", { from: "auto" });
      setTour(true);
    }, 900);
    return () => window.clearTimeout(t);
  }, [userId, loading, profile, tour, homeIdle]);

  // 「我的」按連結 LINE 回來：成功或失敗都提示，切到「我的」（沒登入時由登入畫面顯示原因）
  useEffect(() => {
    if (loading || !user) return;
    const url = new URL(window.location.href);
    const linked = url.searchParams.get("line") === "linked";
    const err = lineErrorMessage(url.searchParams.get("line_error"));
    if (!linked && !err) return;
    if (linked) toast.success("已經連結 LINE，下次可以直接用 LINE 登入");
    else if (err) toast.error(err);
    setTab("profile");
    url.searchParams.delete("line");
    url.searchParams.delete("line_error");
    const qs = url.searchParams.toString();
    window.history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
  }, [loading, user]);

  // 強制登入
  useEffect(() => {
    if (!loading && !user && modal !== "login") {
      setModal("login");
    }
  }, [loading, user, modal]);

  // 登入成功後關閉登入 modal
  useEffect(() => {
    if (user && modal === "login") {
      setModal(null);
    }
  }, [user, modal]);

  // 從相簿選的檔案 → 直接呼叫 AI 分析（不開相機畫面）
  const handleFileUpload = async (file: File) => {
    setShowPhotoSource(false);
    trackEvent("meal_photo_selected", { source: "album" });
    setAnalyzing(true);
    try {
      // 壓縮成 1280px 邊長 + JPEG 85%（避免大圖造成 data URL 過大、無法顯示）
      const dataUrl = await compressImage(file, { maxSide: 1280, quality: 0.85 });
      console.log("[upload] compressed size:", Math.round(dataUrl.length / 1024), "KB");

      // 照片直傳 Supabase（不經過 Vercel），API 只帶路徑；直傳失敗才用舊方式
      const { result } = await api.analyzeFood(await photoPayload(dataUrl));
      // 先關掉 analyzing overlay 再開 result 視窗
      setAnalyzing(false);
      handleCapture(result, dataUrl);
    } catch (err: unknown) {
      setAnalyzing(false);
      console.error("[handleFileUpload] error:", err);
      const status = (err as { status?: number })?.status;
      trackEvent("meal_analysis_failed", { status: status ?? 0 });
      if (status === 429) toast.info(paymentsHidden() ? "這個月的拍照次數用完了。" : "這個月的拍照次數用完了，升級方案就能繼續用。");
      else if (status === 401) toast.error("請先登入再使用喔。");
      else toast.error("照片看不太清楚，換一張光線好一點的再試試。");
    }
  };

  const handleCapture = (result: FoodAnalysisResult, photoDataUrl: string) => {
    trackEvent("photo_analyze", { items: result.items.length });
    const foodResult: FoodResult = {
      cal: result.total.cal,
      protein: result.total.protein,
      carb: result.total.carb,
      fat: result.total.fat,
      items: result.items.map((it) => ({
        name: it.name,
        amount: it.amount,
        cal: it.cal,
        emoji: it.emoji,
        color: it.color,
      })),
      tip: result.tip,
    };
    setPendingResult(foodResult);
    setPendingPhoto(photoDataUrl);
    setModal("result");
  };

  const handleSaveMeal = async (adj: {
    cal: number; protein: number; carb: number; fat: number;
    items?: FoodItem[];
  }) => {
    if (!pendingResult) {
      setModal(null);
      return;
    }

    const now = new Date();
    const mealType = guessMealType(now);
    const items = adj.items ?? pendingResult.items;
    const photoToUpload = pendingPhoto; // 在 setPendingPhoto(null) 之前抓住

    // 1. 立刻關掉視窗 + 樂觀更新本地餐點（用戶不用等）
    const optimisticMeal: Meal = {
      name: ({ breakfast: "早餐", lunch: "午餐", dinner: "晚餐", snack: "點心" } as const)[mealType],
      time: now.toTimeString().substring(0, 5),
      items: items.map((it) => it.name).join("、"),
      cal: adj.cal,
      protein: adj.protein,
      carb: adj.carb,
      fat: adj.fat,
      color: items[0]?.color ?? "#E8845A",
      photo: items[0]?.emoji ?? "🍱",
      logged: true,
      mealType,
    };
    // 先保存送出前的快照，失敗時可真正還原（不是靠重抓）
    let mealsSnapshot: Meal[] = [];
    setMeals((prev) => {
      mealsSnapshot = prev;
      const next = [...prev];
      if (mealType === "snack") {
        // 點心：覆蓋既有點心卡，沒有就附加一張（不佔用晚餐格）
        const snackIdx = next.findIndex((m) => m.mealType === "snack");
        if (snackIdx >= 0) next[snackIdx] = optimisticMeal;
        else next.push(optimisticMeal);
      } else {
        const slotIdx = ({ breakfast: 0, lunch: 1, dinner: 2 } as const)[mealType];
        next[slotIdx] = optimisticMeal;
      }
      return next;
    });
    setPendingResult(null);
    setPendingPhoto(null);
    setModal(null);
    setCategory(null);
    setTab("diet");

    // 2. 背景：先上傳照片到 Storage → 再存餐點記錄
    try {
      let photoUrl: string | null = null;
      if (photoToUpload && user) {
        photoUrl = await uploadMealPhoto(user.id, photoToUpload);
      }
      await api.createMeal({
        meal_type: mealType,
        items,
        total_cal: adj.cal,
        protein_g: adj.protein,
        carb_g: adj.carb,
        fat_g: adj.fat,
        eaten_at: now.toISOString(),
        photo_url: photoUrl ?? undefined,
      });
      trackEvent("meal_saved", { meal_type: mealType });
      reloadMeals().catch(console.error);
      loadSuggestion(true).catch(console.error);
    } catch (e) {
      trackEvent("meal_save_failed");
      console.error("Save meal failed:", e);
      // 真 rollback：把樂觀更新的那張卡還原回送出前的狀態，
      // 避免長者以為已記錄成功（資料正確性）
      setMeals(mealsSnapshot);
      toast.error("餐點沒存成功，網路穩定後請再記錄一次。");
    }
  };

  const openMealCamera = () => {
    trackEvent("meal_camera_open");
    // 拍餐點會把照片交給 AI：還沒同意過就先問
    requireFeature("ai_photo", () => void ensureAiConsent().then((ok) => { if (ok) setShowPhotoSource(true); }));
  };

  if (loading) {
    return (
      <div className="app-root" style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)" }}>載入中…</div>
      </div>
    );
  }

  // ── 功能入口：首頁羅盤、類別頁、全部功能、找功能共用（沒給的＝後台關掉，不顯示；方案不夠的照樣顯示，按下去再說要升級） ──
  const openTravelVideo =
    featureEnabled("travel_video") || featureEnabled("travel_montage") || featureEnabled("travel_mv") || featureEnabled("travel_yearly") || featureEnabled("greeting_video")
      ? () =>
          // 單張影片、遊記、MV、年度回憶、祝福影片有一種能用就打開（各分頁自己看次數；年度回憶、祝福影片免費版也能用）
          hasFeature(gateTier, "travel_montage") || hasFeature(gateTier, "travel_mv") || hasFeature(gateTier, "travel_yearly") || hasFeature(gateTier, "greeting_video")
            ? setSubpage("travel-video")
            : requireFeature("travel_video", () => setSubpage("travel-video"))
      : undefined;
  const openClinic = featureEnabled("clinic") ? () => requireFeature("clinic", () => setSubpage("clinic")) : undefined;
  const menuActions: MenuActions = {
    clinic: openClinic,
    health_metrics: () => setSubpage("health-metrics"),
    // Apple 健康的卡片在血壓血糖頁最上面；只有 iPhone App（有外掛）才有這個入口
    apple_health: appleHealth ? () => setSubpage("health-metrics") : undefined,
    chronic: () => setSubpage("chronic"),
    exercise: () => setSubpage("exercise"),
    weekly_report: featureEnabled("weekly_report") ? () => requireFeature("weekly_report", () => setSubpage("weekly-report")) : undefined,
    ask: featureEnabled("ask") ? () => requireFeature("ask", () => { setAskSeed(null); setSubpage("ask"); }) : undefined,
    voice: featureEnabled("ai_voice") ? () => requireFeature("ai_voice", () => setModal("voice")) : undefined,
    photo_ask: featureEnabled("photo_ask") ? () => requireFeature("photo_ask", () => {
      setPhotoAsk({ place: null, returnTo: null, tourId: null });
      setSubpage("photo-ask");
    }) : undefined,
    travel_video: openTravelVideo,
    greeting_video: featureEnabled("greeting_video")
      ? () => requireFeature("greeting_video", () => { setTravelVideoMode("greeting"); setSubpage("travel-video"); })
      : undefined,
    stories: featureEnabled("life_stories") ? () => requireFeature("life_stories", () => { setStoriesAudio(false); setSubpage("stories"); }) : undefined,
    weather: weatherReady && featureEnabled("weather") ? () => requireFeature("weather", () => setSubpage("weather")) : undefined,
    study_tours: () => {
      setStudyTourId(null);
      setStudyToursKey((k) => k + 1);
      setSubpage("study-tours");
    },
    study_passport: () => setSubpage("study-passport"),
    blueprint: () => setSubpage("blueprint"),
    book: () => { window.location.href = "/smart/guide"; },
    // 只有真的在關心長輩的人才有「家人狀況」（長輩自己看是空的）
    // 一直顯示：還沒連上長輩的家人要從這裡輸入邀請碼
    caregiver: () => setSubpage("caregiver"),
    scam_check: featureEnabled("scam_check") ? () => requireFeature("scam_check", () => setSubpage("scam-check")) : undefined,
    emergency_card: featureEnabled("emergency_card") ? () => requireFeature("emergency_card", () => setSubpage("emergency-card")) : undefined,
    voice_notes: featureEnabled("family_voice") ? () => setSubpage("voice-notes") : undefined,
    birthdays: featureEnabled("birthday_reminder") ? () => requireFeature("birthday_reminder", () => setSubpage("birthdays")) : undefined,
    greeting_card: featureEnabled("greeting_card") ? () => requireFeature("greeting_card", () => setSubpage("greeting-card")) : undefined,
    travel_map: featureEnabled("travel_map") ? () => requireFeature("travel_map", () => setSubpage("travel-map")) : undefined,
    deals: featureEnabled("partner_offers") ? () => requireFeature("partner_offers", () => setSubpage("deals")) : undefined,
    iot: () => setSubpage("iot"),
    family: () => setSubpage("family"),
    business_card: featureEnabled("business_card") ? () => requireFeature("business_card", () => setSubpage("business-card")) : undefined,
    brain_game: featureEnabled("brain_game") ? () => requireFeature("brain_game", () => setSubpage("brain")) : undefined,
    achievements: () => setSubpage("achievements"),
    smart: () => setSubpage("smart"),
  };

  // 打開功能、選類別、換分頁都記一筆（只記點了哪一個，看大家找不找得到）
  const openMenu = (id: MenuId, from: MenuSource | "nav" | "home" | "tour") => {
    trackEvent("menu_open", { id, from, ...(from === "category" || from === "all" ? { category } : {}) });
    menuActions[id]?.();
  };
  const pickCategory = (next: CategoryView) => {
    trackEvent("home_category", { key: next });
    setCategory(next);
  };
  const changeTab = (next: Tab) => {
    if (next !== tab) trackEvent("nav_tab", { tab: next });
    setCategory(null);
    setTab(next);
  };
  /** 「我的 → 重新看教學」：回首頁再帶一次 */
  const replayTour = () => {
    changeTab("home");
    setReplaying(true);
    trackEvent("tour_start", { from: "profile" });
    setTour(true);
  };
  const closeTour = () => {
    setReplaying(false);
    setTour(false);
    if (userId) markTourSeen(userId);
    // 帶完停在羅盤：「現在按一個大按鈕試試看」
    document.querySelector('[data-tour="compass"]')?.scrollIntoView({ block: "center" });
  };

  return (
    <div className="app-root">
      <div className="safe-top" style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {tab === "home" && category && (
          <CategoryScreen
            key={category}
            category={category}
            actions={menuActions}
            onOpen={(id) => openMenu(id, category === "all" ? "all" : "category")}
            onHome={() => setCategory(null)}
          />
        )}
        {tab === "home" && (
          <HomeScreen
            hidden={category !== null}
            displayName={profile?.display_name}
            notificationSettings={profile?.notification_settings}
            onProfileUpdated={(updated) => setProfileDirectly(updated as AppProfile)}
            subscriptionTier={tier}
            menuActions={menuActions}
            onMealPhoto={hasFeature(gateTier, "ai_photo") ? openMealCamera : undefined}
            onReviewDay={() => changeTab("diet")}
            onOpen={openMenu}
            onCategory={pickCategory}
            medicationReminders={medicationReminders}
            onTakeMedication={handleTakeMedication}
            healthAlerts={healthAlerts}
            onAlertsCenter={() => {
              setAlertsElder(null);
              setSubpage("alerts-center");
            }}
            partnerCampaigns={partnerCampaigns}
            onDeals={menuActions.deals ? () => openMenu("deals", "home") : undefined}
            onClinic={openClinic}
            onBirthdays={menuActions.birthdays}
            onVoiceNotes={menuActions.voice_notes}
            voiceRefreshKey={`${userId ?? ""}|${subpage ?? ""}|${category ?? ""}|${tab}`}
            caregiver={careElderCount > 0 ? { count: careElderCount, needsAttention: careNeedsAttention } : null}
            onCaregiver={() => setSubpage("caregiver")}
          />
        )}
        {tab === "diet" && (
          <DietScreen
            meals={meals}
            calories={totalCal}
            calorieGoal={calorieGoal}
            suggestion={suggestion}
            suggestionLoading={suggestionLoading}
            subscriptionTier={tier}
            onCamera={openMealCamera}
            onMeal={(mealType) => openMealDetail(mealType)}
            onHistoryMeal={(meal) => setSelectedMeal(meal)}
            onSuggestion={() => setModal("suggestion")}
            onExercise={() => setSubpage("exercise")}
            onWeeklyReport={menuActions.weekly_report}
            repeatMeals={yesterdayMealsByType}
            onRepeatMeal={handleRepeatYesterdayMeal}
            favoriteMeals={favoriteMeals}
            onPickFavorite={(mealType) => setFavoritePickerMealType(mealType)}
          />
        )}
        {tab === "profile" && (
          <ProfileScreen
            tier={tier}
            promoUntil={promoUntil}
            onRedeem={iosApp ? undefined : () => setRedeemCode("")}
            onSubpage={(page) => {
              if (page === "weekly-report") return requireFeature("weekly_report", () => setSubpage(page));
              setSubpage(page);
            }}
            onOnboarding={replayTour}
          />
        )}
      </div>

      {tab === "home" && !category && !modal && !subpage && (
        <SosButton onOpenCard={menuActions.emergency_card} />
      )}

      {redeemCode !== null && (
        <RedeemSheet
          initialCode={redeemCode || null}
          onClose={() => { clearPendingRedeem(); setRedeemCode(null); }}
          onRedeemed={() => { clearPendingRedeem(); setPlanReload((n) => n + 1); }}
        />
      )}

      {stampSheet && (
        <StampResultSheet
          state={stampSheet}
          onClose={() => setStampSheet(null)}
          onOpenPassport={() => {
            setStampSheet(null);
            setModal(null);
            setStudyToursKey((k) => k + 1);
            setSubpage("study-passport");
          }}
        />
      )}

      {celebration.length > 0 && (
        <AchievementToast unlocked={celebration} onClose={() => setCelebration([])} />
      )}

      {!modal && !subpage && (
        <BottomNav
          tab={tab}
          setTab={changeTab}
          onCamera={openMealCamera}
          onAsk={menuActions.ask ? () => openMenu("ask", "nav") : undefined}
          onAllFeatures={() => { setTab("home"); pickCategory("all"); }}
        />
      )}

      {subpage === "edit-profile" && (
        <EditProfileScreen
          onBack={() => setSubpage(null)}
          profile={profile}
          onSaved={(updated) => {
            // 直接把 API 回傳的新 profile 塞進 state（不用等 refetch）
            if (updated) setProfileDirectly(updated as AppProfile);
            else refreshProfile();
          }}
        />
      )}
      {subpage === "health-metrics" && <HealthMetricsScreen onBack={() => setSubpage(null)} />}
      {subpage === "brain" && <BrainGameScreen onBack={() => setSubpage(null)} />}
      {subpage === "business-card" && <BusinessCardScreen onBack={() => setSubpage(null)} />}
      {subpage === "travel-map" && (
        <TravelMapScreen onBack={() => setSubpage(null)} onMakeVideo={menuActions.travel_video} name={profile?.display_name} />
      )}
      {subpage === "greeting-card" && <GreetingCardScreen onBack={() => setSubpage(null)} />}
      {subpage === "deals" && (
        <DealsScreen
          onBack={() => setSubpage(null)}
          onOpenDeal={(campaign) => {
            api.trackPartnerCampaign(campaign.id, "click").catch(console.error);
            if (campaign.cta_url) window.open(campaign.cta_url, "_blank", "noopener,noreferrer");
          }}
        />
      )}
      {subpage === "voice-notes" && (
        <VoiceNotesScreen onBack={() => setSubpage(null)} onFamilyShare={() => setSubpage("family")} />
      )}
      {subpage === "birthdays" && (
        <BirthdaysScreen
          onBack={() => setSubpage(null)}
          onMakeGreeting={menuActions.greeting_video ? (name) => { saveGreetingSeed(name); menuActions.greeting_video?.(); } : undefined}
          onMakeCard={menuActions.greeting_card ? (name) => { saveGreetingSeed(name); menuActions.greeting_card?.(); } : undefined}
        />
      )}
      {subpage === "emergency-card" && (
        <EmergencyCardScreen
          onBack={() => setSubpage(null)}
          profile={profile}
          onProfileUpdated={(updated) => setProfileDirectly(updated as AppProfile)}
          onEditHealth={() => setSubpage("chronic")}
        />
      )}
      {subpage === "weather" && (
        <WeatherScreen
          onBack={() => setSubpage(null)}
          settings={profile?.notification_settings}
          onProfileUpdated={(updated) => setProfileDirectly(updated as AppProfile)}
        />
      )}
      {subpage === "weekly-report" && <WeeklyReportScreen tier={tier} onBack={() => setSubpage(null)} />}
      {subpage === "alerts-center" && (
        <AlertsCenterScreen
          alerts={alertsElder ? [] : allHealthAlerts}
          tier={tier}
          elderId={alertsElder?.elderId}
          elderName={alertsElder?.elderName}
          onBack={() => {
            const backToCaregiver = Boolean(alertsElder);
            setAlertsElder(null);
            setSubpage(backToCaregiver ? "caregiver" : null);
          }}
        />
      )}
      {subpage === "achievements" && <AchievementsScreen onBack={() => setSubpage(null)} />}
      {subpage === "smart" && (
        <SmartScreen
          onBack={() => setSubpage(null)}
          onBlueprint={() => setSubpage("blueprint")}
        />
      )}
      {subpage === "blueprint" && <BlueprintScreen onBack={() => setSubpage(null)} />}
      {subpage === "iot" && <IotScreen onBack={() => setSubpage(null)} />}
      {subpage === "travel-video" && (
        <TravelVideoScreen initialMode={travelVideoMode} onBack={() => { setTravelVideoMode(null); setSubpage(null); }} />
      )}
      {(subpage === "study-tours" || subpage === "study-passport") && (
        <StudyToursScreen
          key={`${subpage}-${studyToursKey}`}
          onBack={() => setSubpage(null)}
          initialTourId={subpage === "study-tours" ? studyTourId : null}
          initialView={subpage === "study-passport" ? "passport" : "list"}
          displayName={profile?.display_name}
          onPhotoAsk={(place, tourId) => {
            setPhotoAsk({ place: place ?? null, returnTo: subpage, tourId: tourId ?? null });
            setSubpage("photo-ask");
          }}
          onOpenVideos={() => setSubpage("travel-video")}
        />
      )}
      {subpage === "photo-ask" && (
        <PhotoAskScreen
          initialPlace={photoAsk.place}
          initialQuestion={photoAsk.question}
          chapter={photoAsk.chapter}
          onBack={() => {
            if (photoAsk.returnTo) {
              // 從某一團的介紹頁打開 → 回到那一團（不是回到列表）
              setStudyTourId(photoAsk.tourId);
              setStudyToursKey((k) => k + 1);
            }
            setSubpage(photoAsk.returnTo === "study-passport" && photoAsk.tourId ? "study-tours" : photoAsk.returnTo);
          }}
        />
      )}
      {subpage === "ask" && (
        <AskScreen seed={askSeed} onBack={() => setSubpage(null)} actions={menuActions} onOpenFeature={(id) => openMenu(id, "ask")} />
      )}
      {subpage === "stories" && (
        <StoriesScreen key={storiesAudio ? "audio" : "list"} initialAudio={storiesAudio} onBack={() => setSubpage(null)} />
      )}
      {subpage === "scam-check" && <ScamCheckScreen onBack={() => setSubpage(null)} />}
      {subpage === "clinic" && <ClinicScreen onBack={() => setSubpage(null)} />}
      {subpage === "caregiver" && (
        <CaregiverScreen
          onBack={() => setSubpage(null)}
          onOpenAlerts={(elder) => {
            setAlertsElder(elder);
            setSubpage("alerts-center");
          }}
        />
      )}
      {subpage === "prescription" && <PrescriptionScanScreen onBack={() => setSubpage("chronic")} />}
      {subpage === "chronic" && (
        <ChronicDiseaseScreen
          onBack={() => setSubpage(null)}
          onScanPrescription={() => setSubpage("prescription")}
          tier={tier}
        />
      )}
      {subpage === "family" && (
        <FamilyShareScreen
          setupRequestFrom={familySetupRequest}
          onBack={() => { setFamilySetupRequest(null); setSubpage(null); }}
        />
      )}
      {/* 這裡會改報平安、天氣的設定：回首頁時重讀個人資料，首頁的卡片才會跟著變 */}
      {subpage === "notif" && <NotificationScreen onBack={() => { setSubpage(null); void refreshProfile(); }} />}
      {subpage === "exercise" && <ExerciseScreen onBack={() => setSubpage(null)} />}
      {subpage === "font" && (
        <FontSizeScreen onBack={() => setSubpage(null)} fontScale={fontScale} setFontScale={setFontScale} />
      )}

      {modal === "login" && <LoginScreen onDone={() => setModal(null)} />}
      {/* 其他視窗（兌換、集章、成就…）跳出來時先收起來，關掉後從頭再帶 */}
      {/* 第一次用 AI 功能前的同意畫面（apiFetch 會叫它出來） */}
      <AiConsentSheet />
      {tour && homeIdle && (
        <FirstTour hide={hasFeature(gateTier, "ai_photo") ? [] : ["camera"]} onClose={closeTour}
          tasks={replaying ? [] : [
            ...(menuActions.ask && hasFeature(gateTier, "ask") ? [{ label: "💬 問暖暖一句", start: () => openMenu("ask", "tour") }] : []),
            ...(menuActions.travel_video && hasFeature(gateTier, "travel_montage") ? [{ label: "📷 用照片做遊記", start: () => {
              setTravelVideoMode("montage");
              openMenu("travel_video", "tour");
            } }] : []),
            ...(menuActions.brain_game && hasFeature(gateTier, "brain_game") ? [{ label: "🧩 玩每日一題", start: () => openMenu("brain_game", "tour") }] : []),
          ]}
        />
      )}
      {modal === "camera" && (
        <CameraScreen
          onClose={() => setModal(null)}
          onCapture={handleCapture}
          chapterIntent={chapterIntent}
        />
      )}
      {modal === "result" && pendingResult && (
        <ResultScreen
          result={pendingResult}
          photoDataUrl={pendingPhoto}
          onClose={() => { setModal(null); setPendingResult(null); setPendingPhoto(null); }}
          onSave={handleSaveMeal}
        />
      )}
      {modal === "voice" && (
        <VoiceScreen
          onClose={() => setModal(null)}
          voiceTone={profile?.voice_tone ?? "warm"}
          chapterIntent={chapterIntent}
          onTypeInstead={() => {
            setModal(null);
            setAskSeed(null);
            setSubpage("ask");
          }}
        />
      )}
      {modal === "suggestion" && (
        <SuggestionSheet
          onClose={() => setModal(null)}
          initial={suggestion}
          initialLimited={suggestionLimited}
          onLimited={setSuggestionLimited}
        />
      )}

      {selectedMeal && (
        <MealDetailSheet
          meal={selectedMeal}
          onClose={() => setSelectedMeal(null)}
          onDelete={handleDeleteMeal}
          onSaveFavorite={handleSaveFavoriteMeal}
        />
      )}

      {favoritePickerMealType && (
        <FavoriteMealPicker
          mealType={favoritePickerMealType}
          favorites={favoriteMeals}
          onClose={() => setFavoritePickerMealType(null)}
          onSelect={handleUseFavoriteMeal}
        />
      )}

      {showPhotoSource && (
        <PhotoSourceSheet
          onClose={() => setShowPhotoSource(false)}
          onCamera={() => setModal("camera")}
          onFile={handleFileUpload}
        />
      )}

      {/* 只在 result modal 還沒開時才顯示 analyzing overlay */}
      {analyzing && modal !== "result" && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 80,
          background: "rgba(14,9,5,0.7)", backdropFilter: "blur(4px)",
          display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 24,
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: "50%",
            border: "4px solid rgba(255,255,255,0.3)",
            borderTopColor: "#fff",
            animation: "spin 0.8s linear infinite",
          }} />
          <div style={{ color: "#fff", fontSize: "var(--fs-base)", fontWeight: 600 }}>
            AI 正在看您吃了什麼…
          </div>
        </div>
      )}
    </div>
  );
}

function FavoriteMealPicker({ mealType, favorites, onClose, onSelect }: {
  mealType: MealType;
  favorites: FavoriteMeal[];
  onClose: () => void;
  onSelect: (favorite: FavoriteMeal) => void;
}) {
  const filtered = favorites.filter((favorite) => favorite.meal_type === mealType);
  return (
    <div
      onClick={onClose}
      style={{
        position: "absolute", inset: 0, zIndex: 55,
        background: "rgba(45, 28, 14, 0.5)",
        display: "flex", alignItems: "flex-end",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fade-up"
        style={{
          width: "100%", background: "var(--bg)",
          borderRadius: "28px 28px 0 0",
          padding: "20px 24px 32px",
          maxHeight: "75%", overflowY: "auto",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontSize: "var(--fs-xl)", margin: 0 }}>選常吃餐點</h2>
          <button onClick={onClose} aria-label="關閉" style={{ padding: 8 }}>
            <span style={{ fontSize: 24 }} aria-hidden="true">×</span>
          </button>
        </div>
        {filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--ink-2)" }}>
            這個餐別還沒有常吃餐點，可以先從餐點詳情存一筆。
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((favorite) => (
              <button
                key={favorite.id}
                onClick={() => onSelect(favorite)}
                style={{
                  padding: 16, borderRadius: 16,
                  background: "var(--surface)", border: "1px solid var(--line)",
                  textAlign: "left", display: "flex", justifyContent: "space-between", gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: "var(--fs-base)", fontWeight: 800 }}>{favorite.name}</div>
                  <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2 }}>
                    {favorite.items.map((it) => it.name).join("、")}
                  </div>
                </div>
                <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--primary-deep)" }}>
                  {favorite.total_cal} 卡
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

