/** 章節開篇 QR 深連結（例：0100 → /smart/chapter/0100） */
import { CHAPTER_2_OPENINGS } from "./chapter-opening-ch2";
import { CHAPTER_3_OPENINGS } from "./chapter-opening-ch3";
import { CHAPTER_4_OPENINGS } from "./chapter-opening-ch4";
import { CHAPTER_5_OPENINGS } from "./chapter-opening-ch5";
import { CHAPTER_6_OPENINGS } from "./chapter-opening-ch6";
import { CHAPTER_7_OPENINGS } from "./chapter-opening-ch7";
import { CHAPTER_8_OPENINGS } from "./chapter-opening-ch8";
import { CHAPTER_9_OPENINGS } from "./chapter-opening-ch9";
import { CHAPTER_10_OPENINGS } from "./chapter-opening-ch10";
import { CHAPTER_11_OPENINGS } from "./chapter-opening-ch11";
import { CHAPTER_12_OPENINGS } from "./chapter-opening-ch12";
import { BOOK_PART_PALETTES, bookPaletteForChapterId, bookPartForChapter } from "./book-palette";
import { LAUNCH_GUIDE } from "./launch-sentence";

export type ChapterLayout =
  | "routes"
  | "launch-sentence"
  | "ai-entry"
  | "question-rewrite"
  | "organize-decide"
  | "vision-identify"
  | "photo-search"
  | "note-capture"
  | "smart-flow"
  | "menu-translate"
  | "product-compare"
  | "curiosity-ask"
  | "recipe-card"
  | "photo-edit-safe"
  | "photo-curate"
  | "sensory-habit"
  | "decision-start"
  | "decision-seat"
  | "source-ladder"
  | "clause-translate"
  | "life-baselines"
  | "six-hats"
  | "same-scale"
  | "stress-test"
  | "third-path"
  | "pro-confirm"
  | "decision-memo"
  | "health-start"
  | "judgment-rewrite"
  | "seven-day-clues"
  | "timeline-nodes"
  | "cross-observe"
  | "four-signals"
  | "source-review"
  | "gentle-tweak"
  | "noncausal-summary"
  | "health-questions"
  | "health-whitepaper"
  | "travel-start"
  | "travel-meaning"
  | "ground-baseline"
  | "source-map"
  | "feeling-table"
  | "value-cost"
  | "seven-rhythm"
  | "travel-plan-b"
  | "place-reading"
  | "coauthor-pen"
  | "travel-portfolio"
  | "part4-start"
  | "story-start"
  | "theme-boundary"
  | "three-clues"
  | "three-color-check"
  | "story-core"
  | "voice-draft"
  | "form-blueprint"
  | "coedit-truth"
  | "shared-memory"
  | "heirloom-kit"
  | "share-passport"
  | "stage-start"
  | "life-assets"
  | "story-gallery"
  | "work-enter"
  | "smart-before-after"
  | "smart-curve"
  | "growth-story"
  | "five-distance"
  | "invite-peer"
  | "omo-waltz"
  | "lighthouse"
  | "elevator-wish"
  | "life-match"
  | "five-reflect"
  | "three-steps"
  | "meaning-seed"
  | "share-intent"
  | "embark-card"
  | "boundary-choose"
  | "plan-b"
  | "dual-track"
  | "taste-journal"
  | "ar-light"
  | "verify-first"
  | "pause-reflex"
  | "rock-check"
  | "muscle-record"
  | "trust-lists"
  | "list-entry"
  | "family-weekly"
  | "tr-light"
  | "mindset-shift"
  | "dual-signal"
  | "ground-snap"
  | "week-rhythm"
  | "kinetic-guide"
  | "atr-light"
  | "city-radius"
  | "day-rehearsal"
  | "moment-place"
  | "pass-prep"
  | "safe-corner"
  | "activity-guide"
  | "elegant-replan"
  | "three-sight"
  | "city-lights"
  /** 0408 Plan B 除錯卡：原問題、原回答、不合用處、停／補／查／換、新一輪做法（書本第二部優化 2026-12） */
  | "plan-b-debug";

export type VisionTrustLevel = "enjoy" | "verify";

export type ChapterEntryId = string;

export type SparkSource = "spark_card" | "chapter3" | `chapter${string}`;

export interface ChapterEntry {
  id: ChapterEntryId;
  label: string;
  hint: string;
  emoji: string;
  open?: "voice" | "camera" | "photo";
  href?: string;
}

/** 各品牌手機找 AI 入口的文字路徑（0102 等章節用） */
export interface PhoneEntryPath {
  id: string;
  label: string;
  emoji: string;
  steps: string[];
}

/** 關鍵字 → 自然提問示範（0103 等章節用） */
export interface QuestionRewriteDemo {
  id: string;
  label: string;
  keywords: [string, string, string];
  naturalQuestion: string;
}

/** 補背景選項（0103 回望用） */
export interface QuestionBackgroundOption {
  id: string;
  label: string;
  hint: string;
}

/** 影像辨識：可直接欣賞 vs 需要查證（0105 用） */
export interface VisionIdentifyDemo {
  id: string;
  label: string;
  itemLabel: string;
  askPrompt: string;
  aiAnswerSummary: string;
  trustLevel: VisionTrustLevel;
  verifyNote: string;
}

/** 拍照安全提醒（0105 用） */
export interface VisionSafetyTip {
  id: string;
  label: string;
  items: string[];
}

/** 相簿搜尋示範（0106 用） */
export interface PhotoSearchDemo {
  id: string;
  label: string;
  searchKeyword: string;
  memoryNote: string;
  reflectNote: string;
}

/** 數位便條標籤（0107 用） */
export interface NoteTagOption {
  id: string;
  label: string;
}

/** 數位便條示範（0107 用） */
export interface NoteCaptureDemo {
  id: string;
  label: string;
  noteTitle: string;
  noteContent: string;
  tagId: string;
  reflectNote: string;
}

/** 一拍二問三記下示範（0108 用） */
export interface SmartFlowDemo {
  id: string;
  label: string;
  snapNote: string;
  askQuestion: string;
  askAnswer: string;
  savedLine: string;
  reflectNote: string;
}

/** 外文菜單翻譯示範（0203 用） */
export interface MenuTranslateDemo {
  id: string;
  label: string;
  menuSnippet: string;
  dietaryNeed: string;
  translationSummary: string;
  confirmWithStaff: string;
}

/** 商品比較示範（0204 用） */
export interface ProductCompareDemo {
  id: string;
  label: string;
  productA: string;
  productB: string;
  threeDiffs: [string, string, string];
  verifyItem: string;
  decisionFactor: string;
}

/** 好奇心提問示範（0205 用） */
export interface CuriosityAskDemo {
  id: string;
  label: string;
  question: string;
  aiAnswer: string;
  insight: string;
}

/** 料理卡示範（0207 用） */
export interface RecipeCardDemo {
  id: string;
  label: string;
  dishName: string;
  colors: string;
  fiberSource: string;
  feeling: string;
}

/** 安全修圖示範（0209 用） */
export interface PhotoEditSafeDemo {
  id: string;
  label: string;
  backupNote: string;
  editAction: string;
  compareNote: string;
}

/** 照片策展示範（0210 用） */
export interface PhotoCurateDemo {
  id: string;
  label: string;
  theme: string;
  captions: [string, string, string];
  reflectNote: string;
}

/** 感官習慣場景（0211 用） */
export interface HabitSceneOption {
  id: string;
  label: string;
  hint: string;
  /** 回到對應 KU 練習 */
  href?: string;
}

/** vision-identify 版型的欄位文字（0202 植物、0206 餐點各自的用語；未設則用 0105 原本的） */
export interface VisionFieldText {
  itemLabel?: string;
  itemPlaceholder?: string;
  answerLabel?: string;
  answerPlaceholder?: string;
  /** 回答後多一欄：0202 對得上的特徵、0206 照片看不出的事 */
  extraLabel?: string;
  extraPlaceholder?: string;
  /** 0206 不用「欣賞／查證」二選一 */
  hideTrust?: boolean;
}

/** routes 版型選好場景後可略過的短提示（0200） */
export interface RouteFollowPrompt {
  /** 0200 knowWant／hopeWorry；第二部各章首自訂（例如 why、wish） */
  id: string;
  label: string;
  placeholder: string;
}

/**
 * 書本第二部優化（2026-12）：任何版型都能在原本的欄位下面多幾格，不必為每頁改草稿格式。
 * 值存在 localStorage `${draftKey}_extra`（chapterExtraKey），列印卡與「看看我的卡片」也會帶出來。
 */
export interface ChapterExtraField {
  id: string;
  label: string;
  placeholder?: string;
  /** choice＝幾個按鈕選一個（可改選）；沒寫就是一格文字 */
  kind?: "text" | "choice";
  options?: string[];
  /** 一打開就先填好（例如「這一週」的日期） */
  defaultValue?: "thisWeek";
  /** 標成選填 */
  optional?: boolean;
  /** 「帶入我在某頁寫的」：把那一頁草稿的幾個欄位接成一句帶進來（0608 帶入 0603） */
  importFrom?: { chapterId: string; label: string; keys: string[] };
}

/** 用幾格自己的話組成一句可以重複用的提問句（0407 雙軌、0604 數據解讀、0607 AI Coach、0707 一日生活圈） */
export interface ChapterPromptBuilder {
  title: string;
  fields: { id: string; label: string; placeholder: string; required?: boolean }[];
  /** {欄位 id} 會換成讀者寫的字；沒寫的換成＿＿ */
  template: string;
  /** 必填欄位還空著時的提示（例如先補指南） */
  missingHint?: string;
  /** 「帶入我在某頁寫的」：把那一頁的草稿欄位帶進來（只讀這台手機的草稿） */
  importFrom?: { chapterId: string; label: string; map: Record<string, string[]> };
}

/** 0408 Plan B 的四步 */
export interface PlanBDebugStep {
  id: string;
  label: string;
  hint: string;
}

export interface PlanBDebugDemo {
  id: string;
  label: string;
  question: string;
  answer: string;
  problem: string;
  stepId: string;
  next: string;
  reflectNote: string;
}

export interface SensoryHabitDemo {
  id: string;
  label: string;
  pickedScenes: string[];
  planNote: string;
  reflectNote: string;
}

/** Chapter 8：真實問題起點（0800） */
export interface DecisionStartDemo {
  id: string;
  label: string;
  choice: string;
  lifeImpact: string;
  wantClear: string;
  reflectNote: string;
}

/** Chapter 8：決策主位改寫（0801） */
export interface DecisionSeatDemo {
  id: string;
  label: string;
  surfaceQ: string;
  knownUnknown: string;
  expectWorry: string;
  realQ: string;
  mustKeep: string;
  reflectNote: string;
}

/** Chapter 8：來源階梯（0802） */
export interface SourceLadderDemo {
  id: string;
  label: string;
  sourceMeta: string;
  layer: string;
  confirms: string;
  cannotProve: string;
  toCheck: string;
  reflectNote: string;
}

/** Chapter 8：條款白話（0803） */
export interface ClauseTranslateDemo {
  id: string;
  label: string;
  clauseSummary: string;
  payLimit: string;
  lifeUnknown: string;
  reflectNote: string;
}

/** Chapter 8：三項生活底線（0804） */
export interface LifeBaselinesDemo {
  id: string;
  label: string;
  safety: string;
  life: string;
  relationship: string;
  reflectNote: string;
}

/** Chapter 8：一人董事會（0805） */
export interface SixHatsDemo {
  id: string;
  label: string;
  toCheck: string;
  nextStep: string;
  reviewDate: string;
  reflectNote: string;
}

/** Chapter 8：同尺比較（0806） */
export interface SameScaleDemo {
  id: string;
  label: string;
  optionsNote: string;
  scalesNote: string;
  ignoredCost: string;
  reflectNote: string;
}

/** Chapter 8：壓力測試（0807） */
export interface StressTestDemo {
  id: string;
  label: string;
  worstCase: string;
  stopSignal: string;
  proCheck: string;
  reflectNote: string;
}

/** Chapter 8：第三條路（0808） */
export interface ThirdPathDemo {
  id: string;
  label: string;
  stalemate: string;
  knob: string;
  newPlan: string;
  reflectNote: string;
}

/** Chapter 8：專業確認（0809） */
export interface ProConfirmDemo {
  id: string;
  label: string;
  q1: string;
  q2: string;
  q3: string;
  reflectNote: string;
}

/** Chapter 8：決策備忘錄（0810） */
export interface DecisionMemoDemo {
  id: string;
  label: string;
  status: string;
  reasonBaseline: string;
  pendingReview: string;
  reflectNote: string;
}

/** Chapter 9：生活訊號起點（0900） */
export interface HealthStartDemo {
  id: string;
  label: string;
  signal: string;
  lifeArea: string;
  wantClear: string;
  reflectNote: string;
}

/** Chapter 9：判決句改寫（0901） */
export interface JudgmentRewriteDemo {
  id: string;
  label: string;
  feel: string;
  knownUnknown: string;
  observeQ: string;
  reflectNote: string;
}

/** Chapter 9：七日線索（0902） */
export interface SevenDayCluesDemo {
  id: string;
  label: string;
  weekNote: string;
  exceptionNote: string;
  unknownNote: string;
  pendingQs: string;
  reflectNote: string;
}

/** Chapter 9：時間軸（0903） */
export interface TimelineNodesDemo {
  id: string;
  label: string;
  nodesNote: string;
  blankNote: string;
  openQ: string;
  reflectNote: string;
}

/** Chapter 9：交叉觀察（0904） */
export interface CrossObserveDemo {
  id: string;
  label: string;
  fourClues: string;
  syncNote: string;
  exceptionNote: string;
  gapNote: string;
  cannotProve: string;
  reflectNote: string;
}

/** Chapter 9：四種訊息（0905） */
export interface FourSignalsDemo {
  id: string;
  label: string;
  fact: string;
  feeling: string;
  guess: string;
  pending: string;
  reflectNote: string;
}

/** Chapter 9：來源跨期回看（0906） */
export interface SourceReviewDemo {
  id: string;
  label: string;
  sources: string;
  compareNote: string;
  checkNote: string;
  reflectNote: string;
}

/** Chapter 9：可承受微調（0907） */
export interface GentleTweakDemo {
  id: string;
  label: string;
  value: string;
  burdenStop: string;
  thirdPath: string;
  choiceReview: string;
  reflectNote: string;
}

/** Chapter 9：非因果摘要（0908） */
export interface NoncausalSummaryDemo {
  id: string;
  label: string;
  syncNote: string;
  exceptionNote: string;
  limitNote: string;
  summaryText: string;
  reflectNote: string;
}

/** Chapter 9：健康對話問題（0909） */
export interface HealthQuestionsDemo {
  id: string;
  label: string;
  opening: string;
  mustAsk: string;
  laterAsk: string;
  shareScope: string;
  reflectNote: string;
}

/** Chapter 9：全人健康白皮書（0910） */
export interface HealthWhitepaperDemo {
  id: string;
  label: string;
  lifeQ: string;
  cluesAntiEx: string;
  safety: string;
  actionReview: string;
  reflectNote: string;
}

/** Chapter 10：旅遊研學起點（1000） */
export interface TravelStartDemo {
  id: string;
  label: string;
  whyGo: string;
  mustKeep: string;
  bringBack: string;
  reflectNote: string;
}

/** Chapter 10：意義種子（1001） */
export interface TravelMeaningDemo {
  id: string;
  label: string;
  wantDone: string;
  shareLive: string;
  bringBack: string;
  reflectNote: string;
}

/** Chapter 10：現況基線（1002） */
export interface GroundBaselineDemo {
  id: string;
  label: string;
  fixed: string;
  flexible: string;
  unknown: string;
  reflectNote: string;
}

/** Chapter 10：來源地圖（1003） */
export interface SourceMapDemo {
  id: string;
  label: string;
  official: string;
  culture: string;
  experience: string;
  reflectNote: string;
}

/** Chapter 10：感受策展桌（1004） */
export interface FeelingTableDemo {
  id: string;
  label: string;
  expect: string;
  worry: string;
  keepValue: string;
  blankBound: string;
  reflectNote: string;
}

/** Chapter 10：價值代價（1005） */
export interface ValueCostDemo {
  id: string;
  label: string;
  value: string;
  costStop: string;
  continueHow: string;
  reflectNote: string;
}

/** Chapter 10：七段節奏（1006） */
export interface SevenRhythmDemo {
  id: string;
  label: string;
  rhythmNote: string;
  peakRest: string;
  cancelable: string;
  reflectNote: string;
}

/** Chapter 10：備援方案（1007） */
export interface TravelPlanBDemo {
  id: string;
  label: string;
  trigger: string;
  keepValue: string;
  recheck: string;
  reflectNote: string;
}

/** Chapter 10：地方閱讀線（1008） */
export interface PlaceReadingDemo {
  id: string;
  label: string;
  placeQ: string;
  stations: string;
  lookBack: string;
  reflectNote: string;
}

/** Chapter 10：同行共編（1009） */
export interface CoauthorPenDemo {
  id: string;
  label: string;
  expectEdit: string;
  privateBound: string;
  statusNote: string;
  reflectNote: string;
}

/** Chapter 10：旅遊研學策展書（1010） */
export interface TravelPortfolioDemo {
  id: string;
  label: string;
  meaningBase: string;
  sourceRhythm: string;
  planBShare: string;
  reflectNote: string;
}

/** Part 4：圓夢起點（p4-open） */
export interface Part4StartDemo {
  id: string;
  label: string;
  wantComplete: string;
  lifeMeaning: string;
  shareWho: string;
  shareDistance: string;
  reflectNote: string;
}

/** Chapter 11：作品意向（1100） */
export interface StoryStartDemo {
  id: string;
  label: string;
  leaveWhat: string;
  hopeFeel: string;
  saveStatus: string;
  reflectNote: string;
}

/** Chapter 11：主題界線（1101） */
export interface ThemeBoundaryDemo {
  id: string;
  label: string;
  wantKeep: string;
  privateOnly: string;
  notTouch: string;
  startToday: string;
  reflectNote: string;
}

/** Chapter 11：三件線索（1102） */
export interface ThreeCluesDemo {
  id: string;
  label: string;
  clue1: string;
  clue2: string;
  clue3: string;
  reflectNote: string;
}

/** Chapter 11：三色核可（1103） */
export interface ThreeColorCheckDemo {
  id: string;
  label: string;
  redMark: string;
  yellowMark: string;
  greenMark: string;
  reflectNote: string;
}

/** Chapter 11：故事核心（1104） */
export interface StoryCoreDemo {
  id: string;
  label: string;
  faced: string;
  chose: string;
  leaveToday: string;
  reflectNote: string;
}

/** Chapter 11：原聲口述（1105） */
export interface VoiceDraftDemo {
  id: string;
  label: string;
  startHow: string;
  changeMoment: string;
  voiceWords: string;
  reflectNote: string;
}

/** Chapter 11：作品形式藍圖（1106） */
export interface FormBlueprintDemo {
  id: string;
  label: string;
  formAudience: string;
  materials: string;
  minDone: string;
  reflectNote: string;
}

/** Chapter 11：共編不失真（1107） */
export interface CoeditTruthDemo {
  id: string;
  label: string;
  checkRed: string;
  askYellow: string;
  keepGreen: string;
  reflectNote: string;
}

/** Chapter 11：共同記憶（1108） */
export interface SharedMemoryDemo {
  id: string;
  label: string;
  whoSee: string;
  presentHow: string;
  adjustHow: string;
  reflectNote: string;
}

/** Chapter 11：數位傳家寶（1109） */
export interface HeirloomKitDemo {
  id: string;
  label: string;
  kitCheck: string;
  openTest: string;
  cheer: string;
  reflectNote: string;
}

/** Chapter 11：作品分享護照（1110） */
export interface SharePassportDemo {
  id: string;
  label: string;
  status: string;
  intent: string;
  withdraw: string;
  reflectNote: string;
}

/** Chapter 12：世界舞台起點（1200） */
export interface StageStartDemo {
  id: string;
  label: string;
  lightWork: string;
  whyKeep: string;
  distance: string;
  reflectNote: string;
}

/** Chapter 12：生命資產（1201） */
export interface LifeAssetsDemo {
  id: string;
  label: string;
  candidates: string;
  whyWho: string;
  enterPick: string;
  reflectNote: string;
}

/** Chapter 12：數位故事館（1202） */
export interface StoryGalleryDemo {
  id: string;
  label: string;
  galleryName: string;
  guideLine: string;
  zones: string;
  reflectNote: string;
}

/** Chapter 12：作品進館（1203） */
export interface WorkEnterDemo {
  id: string;
  label: string;
  worksZones: string;
  guideLines: string;
  copyTest: string;
  reflectNote: string;
}

/** Chapter 12：SMART 前後證據（1204） */
export interface SmartBeforeAfterDemo {
  id: string;
  label: string;
  smartFace: string;
  beforeNow: string;
  evidence: string;
  reflectNote: string;
}

/** Chapter 12：SMART 成長曲線（1205） */
export interface SmartCurveDemo {
  id: string;
  label: string;
  oneDim: string;
  fiveOutline: string;
  seeMyself: string;
  reflectNote: string;
}

/** Chapter 12：成長故事導覽（1206） */
export interface GrowthStoryDemo {
  id: string;
  label: string;
  fourNodes: string;
  guideDraft: string;
  trimNote: string;
  reflectNote: string;
}

/** Chapter 12：五種距離（1207） */
export interface FiveDistanceDemo {
  id: string;
  label: string;
  distance: string;
  whoOpenStop: string;
  withdraw: string;
  reflectNote: string;
}

/** Chapter 12：邀請同行（1208） */
export interface InvitePeerDemo {
  id: string;
  label: string;
  whoWhy: string;
  inviteNote: string;
  sendChoice: string;
  reflectNote: string;
}

/** Chapter 12：OMO 華爾滋（1209） */
export interface OmoWaltzDemo {
  id: string;
  label: string;
  formPrep: string;
  arrivedNote: string;
  nextFix: string;
  reflectNote: string;
}

/** Chapter 12：數位燈塔（1210） */
export interface LighthouseDemo {
  id: string;
  label: string;
  manifesto: string;
  ninetyStep: string;
  datesPlanB: string;
  reflectNote: string;
}

/** Chapter 3：SMART 五方向 */
export interface SmartDirectionOption {
  id: string;
  letter: string;
  label: string;
  hint: string;
}

/** Chapter 3：AI 電梯願望（0301） */
export interface ElevatorWishDemo {
  id: string;
  label: string;
  want: string;
  stuck: string;
  aiHelp: string;
  reflectNote: string;
}

/** Chapter 3：生活角色（0302 等） */
export interface LifeRoleOption {
  id: string;
  label: string;
  hint: string;
}

export interface LifeMatchDemo {
  id: string;
  label: string;
  painPoint: string;
  roleId: string;
  reflectNote: string;
}

/** Chapter 3：五向回望（0305–0306） */
export interface FiveReflectDemo {
  id: string;
  label: string;
  focusId: string;
  statuses: Record<string, string>;
  nextStep: string;
  reflectNote: string;
}

/** Chapter 3：三步驟（0307） */
export interface ThreeStepsDemo {
  id: string;
  label: string;
  task: string;
  steps: [string, string, string] | string[];
  reflectNote: string;
}

/** Chapter 3：意義種子（0308） */
export interface MeaningSeedDemo {
  id: string;
  label: string;
  material: string;
  formHint: string;
  because: string;
  reflectNote: string;
}

/** Chapter 3：分享意圖（0309） */
export interface ShareIntentDemo {
  id: string;
  label: string;
  shareWhat: string;
  forWhom: string;
  privacyNote: string;
  reflectNote: string;
}

/** Chapter 3：從容出發（0310） */
export interface EmbarkDemo {
  id: string;
  label: string;
  direction: string;
  firstStep: string;
  aiHelp: string;
  reflectNote: string;
}

/** Chapter 4：邊界選擇（0401） */
export interface BoundaryChooseDemo {
  id: string;
  label: string;
  cannotLine: string;
  canChooseLine: string;
  reflectNote: string;
}

/** Chapter 4：Plan B（0408） */
export interface PlanBDemo {
  id: string;
  label: string;
  scene: string;
  boundary: string;
  returnAction: string;
  reflectNote: string;
}

/** Chapter 4：雙軌（0406–0407） */
export interface DualTrackDemo {
  id: string;
  label: string;
  bodyTrack: string;
  soulTrack: string;
  reflectNote: string;
}

/** Chapter 4：品味週記（0409） */
export interface TasteJournalDemo {
  id: string;
  label: string;
  lines: [string, string, string, string];
  keepPractice: string;
  reflectNote: string;
}

/** Chapter 4：自主與韌性光點（0410） */
export interface ArLightDemo {
  id: string;
  label: string;
  agencyAction: string;
  resilienceAction: string;
  reflectNote: string;
}

/** Chapter 5：先查證（0501） */
export interface VerifyFirstDemo {
  id: string;
  label: string;
  firstAction: string;
  thenAction: string;
  reflectNote: string;
}

/** Chapter 5：暫停反射（0502） */
export interface PauseReflexOption {
  id: string;
  label: string;
  hint: string;
}

export interface PauseReflexDemo {
  id: string;
  label: string;
  focusId: string;
  reflectNote: string;
}

/** Chapter 5：石頭查證（0503–0504） */
export interface RockCheckDemo {
  id: string;
  label: string;
  scenario: string;
  flags: [string, string, string] | string[];
  safeAction: string;
  reflectNote: string;
}

/** Chapter 5：防詐肌肉（0505） */
export interface MuscleRecordDemo {
  id: string;
  label: string;
  scamPattern: string;
  safeAction: string;
  reflectNote: string;
}

/** Chapter 5：信任名單總覽（0506） */
export interface TrustListsDemo {
  id: string;
  label: string;
  blackSummary: string;
  whiteSummary: string;
  reflectNote: string;
}

/** Chapter 5：黑／白名單條目（0507–0508） */
export interface ListEntryDemo {
  id: string;
  label: string;
  entryType: string;
  features: string;
  safeAction: string;
  reflectNote: string;
}

/** Chapter 5：家族資安週報（0509） */
export interface FamilyWeeklyDemo {
  id: string;
  label: string;
  lines: [string, string, string];
  reflectNote: string;
}

/** Chapter 5：信賴與韌性光點（0510） */
export interface TrLightDemo {
  id: string;
  label: string;
  trustAction: string;
  resilienceAction: string;
  reflectNote: string;
}

/** Chapter 6：心態轉換（0601） */
export interface MindsetShiftDemo {
  id: string;
  label: string;
  pressurePhrase: string;
  carePhrase: string;
  reflectNote: string;
}

/** Chapter 6：雙訊號（0602） */
export interface DualSignalDemo {
  id: string;
  label: string;
  feelingSignal: string;
  dataSignal: string;
  reflectNote: string;
}

/** Chapter 6：一拍 Ground Truth（0603） */
export interface GroundSnapDemo {
  id: string;
  label: string;
  snapSource: string;
  softReminder: string;
  reflectNote: string;
}

/** Chapter 6：週節奏（0605／0608–0609） */
export interface WeekRhythmDemo {
  id: string;
  label: string;
  lines: [string, string, string];
  reflectNote: string;
}

/** Chapter 6：動能指南（0606） */
export interface KineticGuideDemo {
  id: string;
  label: string;
  goal: string;
  prefer: string;
  avoid: string;
  boundary: string;
  reflectNote: string;
}

/** Chapter 6：動能黃金三角（0610） */
export interface AtrLightDemo {
  id: string;
  label: string;
  autonomyAction: string;
  trustAction: string;
  resilienceAction: string;
  reflectNote: string;
}

/** Chapter 7：城市半徑（0701） */
export interface CityRadiusDemo {
  id: string;
  label: string;
  place: string;
  meaning: string;
  reflectNote: string;
}

/** Chapter 7：一日彩排（0702） */
export interface DayRehearsalDemo {
  id: string;
  label: string;
  fromPlace: string;
  toPlace: string;
  restPoint: string;
  backup: string;
  officialCheck: string;
  reflectNote: string;
}

/** Chapter 7：時刻安放（0703） */
export interface MomentPlaceDemo {
  id: string;
  label: string;
  activity: string;
  departAt: string;
  arriveAt: string;
  restAt: string;
  returnAt: string;
  reflectNote: string;
}

/** Chapter 7：票券／通行（0704） */
export interface PassPrepDemo {
  id: string;
  label: string;
  ticketWhere: string;
  openHow: string;
  officialSource: string;
  backup: string;
  reflectNote: string;
}

/** Chapter 7：安心角落（0705） */
export interface SafeCornerDemo {
  id: string;
  label: string;
  destination: string;
  routeNote: string;
  restSpot: string;
  backup: string;
  reflectNote: string;
}

/** Chapter 7：活動參與指南（0706） */
export interface ActivityGuideDemo {
  id: string;
  label: string;
  activityType: string;
  duration: string;
  restStyle: string;
  transitPref: string;
  companion: string;
  reflectNote: string;
}

/** Chapter 7：優雅重排（0708） */
export interface ElegantReplanDemo {
  id: string;
  label: string;
  trigger: string;
  planA: string;
  planB: string;
  softReminder: string;
  reflectNote: string;
}

/** Chapter 7：三見聞（0709） */
export interface ThreeSightDemo {
  id: string;
  label: string;
  saw: string;
  felt: string;
  bringHome: string;
  reflectNote: string;
}

/** Chapter 7：城市通行光點（0710） */
export interface CityLightsDemo {
  id: string;
  label: string;
  arrange: string;
  verify: string;
  replan: string;
  keep: string;
  reflectNote: string;
}

export interface ChapterAppDeepLink {
  href: string;
  label: string;
}

/** 「整理三點，不替我決定」生活案例（0104 用） */
export interface OrganizeDecideDemo {
  id: string;
  label: string;
  messyTask: string;
  askPrompt: string;
  threePoints: [string, string, string];
  nextStep: string;
  userDecision: string;
}

export interface ChapterOpening {
  id: string;
  qrCode: string;
  /** 後台可設定：章首圖片網址（選填） */
  heroImageUrl?: string;
  /** 後台可設定：YouTube 影片網址（選填，畫面內嵌播放） */
  videoUrl?: string;
  /** 後台可新增：自訂內容區塊（文字／圖片／影片／練習範例／連結） */
  blocks?: import("./chapter-content").ChapterBlock[];
  /** 後台可設定：「想多了解這一節」的內容要收起來還是全部顯示（沒設＝跟著全部章節的設定） */
  moreContent?: import("./chapter-content").MoreContentMode;
  /** 後台可設定：影片跟著進階內容，或一直顯示（沒設＝跟著全部章節的設定） */
  videoDisplay?: import("./chapter-content").VideoDisplayMode;
  /** 書本第三部 V1.1（2026-12）：這一頁的主任務卡（練習區最上面；原本的欄位變成「想多寫再寫」） */
  mainTask?: import("./chapter-part3").Part3Task;
  title: string;
  subtitle: string;
  layout?: ChapterLayout;
  headerEmoji?: string;
  /** 選填；無則不顯示「先帶走這一句」 */
  quote?: string;
  atAGlance?: string;
  tryPrompt: string;
  /** ai-entry：可複製的試用語句 */
  samplePrompt?: string;
  reflectPrompt: string;
  reflectPlaceholder?: string;
  continueTitle: string;
  continueBody: string;
  /**
   * 這章練習主要在哪裡完成（避免讀者以為 App 已有專屬功能）
   * - nuannuan：暖暖可直接做
   * - phone：請用手機系統功能（相簿／備忘錄／修圖）
   * - paper：本頁填寫或列印即可
   * - mixed：暖暖可陪練一部分（語音／相機），其餘在手機或紙本
   */
  practiceWhere?: "nuannuan" | "phone" | "paper" | "mixed";
  /** 能力說明短句，顯示在「暖暖陪您繼續」上方 */
  capabilityNote?: string;
  printCardTitle: string;
  printCardDescription?: string;
  printButtonLabel?: string;
  guideTitle: string;
  guideDuration?: string;
  guideParagraphs: string[];
  guideFooterNote?: string;
  footerGuideLabel?: string;
  /** routes 版型：四入口啟航路線 */
  entries?: ChapterEntry[];
  /** ai-entry 版型：常見手機入口路徑 */
  phonePaths?: PhoneEntryPath[];
  /** question-rewrite 版型：三組示範 + 背景選項 */
  rewriteDemos?: QuestionRewriteDemo[];
  backgroundOptions?: QuestionBackgroundOption[];
  /** organize-decide 版型：生活案例示範 */
  organizeDemos?: OrganizeDecideDemo[];
  /** vision-identify 版型：影像辨識示範 + 安全提醒 */
  visionDemos?: VisionIdentifyDemo[];
  visionSafetyTips?: VisionSafetyTip[];
  visionFieldText?: VisionFieldText;
  /** routes 版型：選好後可略過的兩組提示（0200） */
  routeFollowPrompts?: RouteFollowPrompt[];
  /** 練習區最上面的一行說明（例如「不想填的可以略過」「只在這台手機預覽，不會傳出去」） */
  practiceNote?: string;
  /** 原本欄位下面多幾格（見 ChapterExtraField） */
  extraFields?: ChapterExtraField[];
  /** 用自己的話組成一句提問句 */
  promptBuilder?: ChapterPromptBuilder;
  /** meaning-seed：作品形式的快選（0304） */
  seedFormOptions?: string[];
  /** meaning-seed：作品形式是選填（0308） */
  seedFormOptional?: boolean;
  /** three-steps：先寫想過順的小事，才出現三步（0307） */
  stepsAfterTask?: boolean;
  /** embark-card：方向用 SMART 五個按鈕選（0310） */
  embarkDirectionChips?: boolean;
  /** pause-reflex：選項前面先走的步驟（0502 先停、遮蔽） */
  pauseSteps?: string[];
  /** rock-check：最後一格的標題與提示（0503 吸引我的字眼、0504 原有管道） */
  rockSafeLabel?: string;
  rockSafePlaceholder?: string;
  /** family-weekly：三句的標題（0509） */
  familyWeeklyLabels?: [string, string, string];
  /** 寫進電話、網址、帳號、金額時提醒（0507、0509） */
  sensitiveCheck?: boolean;
  /** 敏感字提醒的後半句（沒寫就用 0509 的「給家人看的提醒…」） */
  sensitiveMessage?: string;
  /** 第二部 V1.1：練習區直接放一則模擬例（0502 模擬簡訊、0603 遮好個資的活動畫面、0704 模擬票券） */
  simulatedSample?: { label: string; lines: string[]; note?: string };
  /** curiosity-ask＋promptBuilder：不顯示通用「今天想問的問題」，改成貼回暖暖回答的一格（0407、0604、0607、0707） */
  builderAnswer?: { label: string; placeholder: string };
  /** plan-b-debug（0408） */
  planBDebugSteps?: PlanBDebugStep[];
  planBDebugDemos?: PlanBDebugDemo[];
  /** photo-search 版型：搜尋後核對時間／地點／人物（0208） */
  photoSearchVerify?: boolean;
  /** photo-search 版型：有溫度的搜尋詞建議 */
  warmKeywordSuggestions?: string[];
  photoSearchDemos?: PhotoSearchDemo[];
  /** note-capture 版型：便條標籤與示範 */
  defaultNoteTitle?: string;
  noteTagOptions?: NoteTagOption[];
  noteCaptureDemos?: NoteCaptureDemo[];
  /** smart-flow 版型：三拍示範 */
  smartFlowDemos?: SmartFlowDemo[];
  /** menu-translate 版型 */
  menuDemos?: MenuTranslateDemo[];
  /** product-compare 版型 */
  productCompareDemos?: ProductCompareDemo[];
  /** curiosity-ask 版型 */
  curiosityDemos?: CuriosityAskDemo[];
  /** recipe-card 版型 */
  recipeCardDemos?: RecipeCardDemo[];
  /** photo-edit-safe 版型 */
  photoEditDemos?: PhotoEditSafeDemo[];
  /** photo-curate 版型 */
  photoCurateDemos?: PhotoCurateDemo[];
  /** sensory-habit 版型：生活場景選項 */
  habitSceneOptions?: HabitSceneOption[];
  habitDemos?: SensoryHabitDemo[];
  /** Chapter 8 版型資料 */
  decisionStartDemos?: DecisionStartDemo[];
  decisionSeatDemos?: DecisionSeatDemo[];
  sourceLadderDemos?: SourceLadderDemo[];
  clauseTranslateDemos?: ClauseTranslateDemo[];
  lifeBaselinesDemos?: LifeBaselinesDemo[];
  sixHatsDemos?: SixHatsDemo[];
  sameScaleDemos?: SameScaleDemo[];
  stressTestDemos?: StressTestDemo[];
  thirdPathDemos?: ThirdPathDemo[];
  proConfirmDemos?: ProConfirmDemo[];
  decisionMemoDemos?: DecisionMemoDemo[];
  /** Chapter 9 版型資料 */
  healthStartDemos?: HealthStartDemo[];
  judgmentRewriteDemos?: JudgmentRewriteDemo[];
  sevenDayCluesDemos?: SevenDayCluesDemo[];
  timelineNodesDemos?: TimelineNodesDemo[];
  crossObserveDemos?: CrossObserveDemo[];
  fourSignalsDemos?: FourSignalsDemo[];
  sourceReviewDemos?: SourceReviewDemo[];
  gentleTweakDemos?: GentleTweakDemo[];
  noncausalSummaryDemos?: NoncausalSummaryDemo[];
  healthQuestionsDemos?: HealthQuestionsDemo[];
  healthWhitepaperDemos?: HealthWhitepaperDemo[];
  /** Chapter 10 版型資料 */
  travelStartDemos?: TravelStartDemo[];
  travelMeaningDemos?: TravelMeaningDemo[];
  groundBaselineDemos?: GroundBaselineDemo[];
  sourceMapDemos?: SourceMapDemo[];
  feelingTableDemos?: FeelingTableDemo[];
  valueCostDemos?: ValueCostDemo[];
  sevenRhythmDemos?: SevenRhythmDemo[];
  travelPlanBDemos?: TravelPlanBDemo[];
  placeReadingDemos?: PlaceReadingDemo[];
  coauthorPenDemos?: CoauthorPenDemo[];
  travelPortfolioDemos?: TravelPortfolioDemo[];
  /** Chapter 11／第四部版型資料 */
  part4StartDemos?: Part4StartDemo[];
  storyStartDemos?: StoryStartDemo[];
  themeBoundaryDemos?: ThemeBoundaryDemo[];
  threeCluesDemos?: ThreeCluesDemo[];
  threeColorCheckDemos?: ThreeColorCheckDemo[];
  storyCoreDemos?: StoryCoreDemo[];
  voiceDraftDemos?: VoiceDraftDemo[];
  formBlueprintDemos?: FormBlueprintDemo[];
  coeditTruthDemos?: CoeditTruthDemo[];
  sharedMemoryDemos?: SharedMemoryDemo[];
  heirloomKitDemos?: HeirloomKitDemo[];
  sharePassportDemos?: SharePassportDemo[];
  /** Chapter 12 版型資料 */
  stageStartDemos?: StageStartDemo[];
  lifeAssetsDemos?: LifeAssetsDemo[];
  storyGalleryDemos?: StoryGalleryDemo[];
  workEnterDemos?: WorkEnterDemo[];
  smartBeforeAfterDemos?: SmartBeforeAfterDemo[];
  smartCurveDemos?: SmartCurveDemo[];
  growthStoryDemos?: GrowthStoryDemo[];
  fiveDistanceDemos?: FiveDistanceDemo[];
  invitePeerDemos?: InvitePeerDemo[];
  omoWaltzDemos?: OmoWaltzDemo[];
  lighthouseDemos?: LighthouseDemo[];
  /** Chapter 3 */
  elevatorDemos?: ElevatorWishDemo[];
  lifeRoleOptions?: LifeRoleOption[];
  lifeMatchDemos?: LifeMatchDemo[];
  smartDirections?: SmartDirectionOption[];
  fiveReflectMode?: "pick" | "status" | "weekly";
  statusChoices?: string[];
  fiveReflectDemos?: FiveReflectDemo[];
  threeStepsDemos?: ThreeStepsDemo[];
  meaningSeedDemos?: MeaningSeedDemo[];
  shareIntentDemos?: ShareIntentDemo[];
  embarkDemos?: EmbarkDemo[];
  /** Chapter 4 */
  boundaryChooseDemos?: BoundaryChooseDemo[];
  planBDemos?: PlanBDemo[];
  dualTrackDemos?: DualTrackDemo[];
  tasteJournalDemos?: TasteJournalDemo[];
  arLightDemos?: ArLightDemo[];
  /** Chapter 5 */
  verifyFirstDemos?: VerifyFirstDemo[];
  pauseReflexOptions?: PauseReflexOption[];
  pauseReflexDemos?: PauseReflexDemo[];
  rockCheckDemos?: RockCheckDemo[];
  muscleRecordDemos?: MuscleRecordDemo[];
  trustListsDemos?: TrustListsDemo[];
  listEntryMode?: "blacklist" | "whitelist";
  listEntryDemos?: ListEntryDemo[];
  familyWeeklyDemos?: FamilyWeeklyDemo[];
  trLightDemos?: TrLightDemo[];
  /** Chapter 6 */
  mindsetShiftDemos?: MindsetShiftDemo[];
  dualSignalDemos?: DualSignalDemo[];
  groundSnapDemos?: GroundSnapDemo[];
  weekRhythmLabels?: [string, string, string];
  weekRhythmPlaceholders?: [string, string, string];
  weekRhythmDemos?: WeekRhythmDemo[];
  kineticGuideDemos?: KineticGuideDemo[];
  atrLightDemos?: AtrLightDemo[];
  /** Chapter 7 */
  cityRadiusDemos?: CityRadiusDemo[];
  dayRehearsalDemos?: DayRehearsalDemo[];
  momentPlaceDemos?: MomentPlaceDemo[];
  passPrepDemos?: PassPrepDemo[];
  safeCornerDemos?: SafeCornerDemo[];
  activityGuideDemos?: ActivityGuideDemo[];
  elegantReplanDemos?: ElegantReplanDemo[];
  threeSightDemos?: ThreeSightDemo[];
  cityLightsDemos?: CityLightsDemo[];
  appDeepLink?: ChapterAppDeepLink;
}

export const CHAPTER_0100: ChapterOpening = {
  id: "0100",
  qrCode: "0100",
  title: "風起了，調整風帆",
  subtitle: "章節開篇",
  layout: "routes",
  headerEmoji: "⛵",
  quote: "AI 時代不必從焦慮開始，可以從自己的節奏開始。",
  atAGlance:
    "這一章不問您會不會用 AI，只問：今天想從哪一個小入口開始——問一句、拍一下、找照片，或記下一句話。選一條路，暖暖陪您慢慢走。",
  tryPrompt:
    "今天想從哪一件事開始？問一句、拍一下、找一張照片，或記下一句話。選好後，暖暖陪您做第一步；想換一個，隨時可以改選。",
  reflectPrompt: "哪一個入口，最接近我現在的生活？",
  reflectPlaceholder: "例如：我比較想先試「問一句」，因為最近有很多想問的事…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可先讀章首導讀文字，再選一條啟航路線：問一句、拍一下、找照片，或記下一句話。",
  practiceWhere: "nuannuan",
  capabilityNote:
    "四個入口都可在暖暖嘗試；章首導讀目前為文字版。",
  printCardTitle: "智慧啟航路線卡",
  printCardDescription: "沒有手機掃碼時，可列印下方路線卡，勾選今天想試的入口。",
  printButtonLabel: "列印啟航路線卡",
  guideTitle: "章首導讀",
  guideDuration: "約 2 分鐘",
  guideParagraphs: [
    "親愛的領航者，歡迎來到這一章。",
    "風起了，不必急著把帆拉滿。人生下半場，重要的不是跟上所有人的步調，而是找到屬於自己的節奏。",
    "暖暖不是來考您會多少科技，而是陪您用「問一句、拍一下、找照片、記下一句話」這四種日常方式，慢慢熟悉 AI 時代的生活。",
    "請先選一個最想試的入口。沒有標準答案，只有最適合您現在狀態的那一條路。",
  ],
  guideFooterNote: "章首導讀請先閱讀以上文字（約 2 分鐘）；讀完即可選路線開始。",
  footerGuideLabel: "聽／讀 2 分鐘章首導讀",
  entries: [
    {
      id: "ask",
      label: "問一句",
      hint: "跟暖暖語音聊一下，不用打字",
      emoji: "🎙",
      open: "voice",
    },
    {
      id: "snap",
      label: "拍一下",
      hint: "打開相機，拍餐點或生活瞬間",
      emoji: "📸",
      open: "camera",
    },
    {
      id: "photo",
      label: "找照片",
      hint: "從相簿選一張已有的照片",
      emoji: "🖼",
      open: "photo",
    },
    {
      id: "note",
      label: "記下一句話",
      hint: "寫下一件小事，點亮 SMART 光點",
      emoji: "✨",
      href: "/smart/spark?source=chapter0100",
    },
  ],
};

/** QR 0101：紙本 p.32–33〈風起時，讓風成為前進力〉（2026-12 補上：原 QR 一直指向這裡，但頁面沒有建，掃了是 404） */
export const CHAPTER_0101: ChapterOpening = {
  id: "0101",
  qrCode: "0101",
  title: "風起時，讓風成為前進力",
  subtitle: "章節開篇",
  layout: "launch-sentence",
  headerEmoji: "⛵",
  quote: "風帆可以調整，願意開始就是前進。",
  atAGlance:
    "想起一項您曾經不熟、現在已經會用的科技，把它寫成一句自己的啟航句。寫完可以回去改。",
  tryPrompt: "想一項您曾經學會的科技，寫進下面這一句：「我曾經學會＿＿＿，AI 也可以從一步開始。」",
  reflectPrompt: "過去的哪一次學習，最能提醒我：我仍然有能力開始？",
  reflectPlaceholder: "例如：第一次跟孫子視訊，按錯好幾次，後來就會了…",
  continueTitle: "暖暖陪您繼續",
  continueBody: "啟航句寫好了，下一頁〈喚醒沉睡的巨人〉帶您在手機裡找到暖暖，問出第一句。",
  practiceWhere: "nuannuan",
  capabilityNote: "啟航句只存在這支手機，不會上傳；隨時可以回來改。",
  printCardTitle: "我的啟航句",
  printCardDescription: "可列印：我曾經學會的科技、我的啟航句、回望。",
  printButtonLabel: "列印我的啟航句",
  guideTitle: "暖暖導讀：想起您學會過的一項科技",
  guideDuration: "約 30 秒",
  guideParagraphs: LAUNCH_GUIDE,
  guideFooterNote: "聽完或讀完，在下面寫下您的啟航句。",
  footerGuideLabel: "聽／讀暖暖導讀（約 30 秒）",
};

export const CHAPTER_0102: ChapterOpening = {
  id: "0102",
  qrCode: "0102",
  title: "喚醒沉睡的巨人",
  subtitle: "章節開篇",
  layout: "ai-entry",
  headerEmoji: "📱",
  atAGlance:
    "先找得到，再慢慢用：這一章只做一件事——在手機裡找到暖暖，問出第一句。打字或用說的都可以，下面有文字版指引。",
  tryPrompt:
    "打開暖暖，用打字或用說的，問下面這句話（可以複製，也可以按「打字問暖暖」直接帶過去）：",
  samplePrompt: "請用簡單中文告訴我，你可以怎麼幫助我的生活。",
  reflectPrompt: "我最希望暖暖先協助生活中的哪一件小事？",
  reflectPlaceholder: "例如：幫我記得吃藥、幫我辨識食物熱量、陪我聊天解悶…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可以打字或用說的試同一句話。下方有文字版的打開方法。",
  practiceWhere: "mixed",
  capabilityNote:
    "暖暖可以打字問，也可以用說的問。問完第一句、看到回答後，想下次更快打開，再把暖暖加到手機桌面。",
  printCardTitle: "暖暖入口卡",
  printCardDescription:
    "沒有手機掃碼時，可列印這張卡，照著步驟打開暖暖。",
  printButtonLabel: "列印暖暖入口卡",
  guideTitle: "找到暖暖",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "先確認手機已連上網路，並把音量打開。",
    "照下方步驟打開暖暖：底部的「問暖暖」可以打字問；首頁中間的「問暖暖」裡有「跟暖暖聊聊」，可以用說的問。",
    "問完第一句、看到暖暖的回答之後，想下次一點就打開，再把暖暖加到手機桌面（這一步可以之後再做）。",
  ],
  guideFooterNote: "請先閱讀文字版入口路徑（約 30 秒），再打開暖暖練習。",
  footerGuideLabel: "觀看／閱讀 30 秒入口示範",
  phonePaths: [
    {
      id: "nuannuan-open",
      label: "打開暖暖",
      emoji: "🧡",
      steps: [
        "掃書上的 QR Code，或在手機瀏覽器輸入 nuan55.com",
        "第一次使用：輸入 Email，收信拿 6 位數驗證碼登入",
        "登入後就會看到暖暖的首頁",
      ],
    },
    {
      id: "nuannuan-type",
      label: "打字問暖暖",
      emoji: "✍️",
      steps: [
        "點畫面底部的「問暖暖」",
        "貼上或輸入試用語句；不想打字可以按「用說的」",
        "按「送出」，暖暖就會回答，還可以接著追問",
      ],
    },
    {
      id: "nuannuan-voice",
      label: "用說的問暖暖",
      emoji: "🎙",
      steps: [
        "在首頁點羅盤中間的「問暖暖」，再點「跟暖暖聊聊」",
        "按麥克風，等畫面顯示在聽",
        "說出試用語句，暖暖會用聲音回答",
      ],
    },
    {
      id: "nuannuan-home",
      label: "把暖暖放到手機桌面",
      emoji: "📲",
      steps: [
        "iPhone：用 Safari 打開暖暖，按「分享」→「加入主畫面」",
        "Android：用 Chrome 打開暖暖，按右上角「⋮」→「加到主畫面」",
        "之後在桌面點暖暖的圖示，就像 App 一樣打開",
      ],
    },
  ],
};

export const CHAPTER_0103: ChapterOpening = {
  id: "0103",
  qrCode: "0103",
  title: "把關鍵字丟掉：用人話對話",
  subtitle: "章節開篇",
  layout: "question-rewrite",
  headerEmoji: "💬",
  quote: "好問題不必像口令；把真實需要說清楚，AI 才能真正幫上忙。",
  atAGlance:
    "很多人習慣只丟三個關鍵字給 AI，像在下口令。這一章練習把關鍵字改寫成完整的生活提問，並補上一點背景，讓回答更貼近您真正需要。",
  tryPrompt:
    "挑一個最近想查的問題，先寫三個關鍵字，再把它改成一段完整的生活提問。",
  reflectPrompt: "補上哪一項背景後，AI 的回應最接近我的需要？",
  reflectPlaceholder: "例如：補上「健康背景」和「想達成的目的」後，回答就具體多了…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可用語音試您改寫後的自然提問；本頁也可先完成改寫與列印。",
  practiceWhere: "nuannuan",
  capabilityNote: "改寫練習可在本頁完成；想再問一次，可進暖暖語音。",
  printCardTitle: "自然提問四格卡",
  printCardDescription:
    "可列印四格卡：關鍵字、補背景、自然提問、回望。填完可帶在身邊練習。",
  printButtonLabel: "列印四格卡",
  guideTitle: "關鍵字變自然提問",
  guideDuration: "三組示範",
  guideParagraphs: [
    "口令式問法：「血壓 高 吃藥」— AI 往往只能猜您要什麼。",
    "自然提問：說清楚誰、什麼狀況、想達成什麼，回答才會貼近生活。",
    "下面三組示範可以對照著改寫您自己的問題；改完可在暖暖語音試問。",
  ],
  guideFooterNote: "請先閱讀三組文字示範，再改寫自己的問題；也可進暖暖語音試問。",
  footerGuideLabel: "看三組「關鍵字→自然提問」示範",
  // 2026-12 第一部優化（工程稿 V1.7 KU0103）：家人視訊當主例、紙本的旅遊例第二；
  // 原本的血壓飲食、膝蓋痛需要專業判斷，容易把焦點帶到健康問題，拿掉
  rewriteDemos: [
    {
      id: "video",
      label: "示範 1｜跟家人視訊（補上：下週要用、想一步步學）",
      keywords: ["孫子", "視訊", "教"],
      naturalQuestion:
        "孫子下週要跟我視訊，我想學怎麼接視訊電話，可以一步一步慢慢教嗎？",
    },
    {
      id: "travel",
      label: "示範 2｜出門旅遊（補上：同行有人走路容易累）",
      keywords: ["東京", "三天", "旅遊"],
      naturalQuestion:
        "我想去東京玩三天，同行有人走路容易累，可以幫我排一個不用走太多路的行程嗎？",
    },
    {
      id: "dinner",
      label: "示範 3｜今晚煮什麼（補上：冰箱有什麼、幾個人吃）",
      keywords: ["晚餐", "簡單", "煮"],
      naturalQuestion:
        "冰箱裡有高麗菜、雞蛋和豆腐，今晚兩個人吃，可以教我做一道 20 分鐘內做得完的菜嗎？",
    },
  ],
  backgroundOptions: [
    { id: "when", label: "時間、頻率或情境", hint: "例如下週要用、早上起床" },
    { id: "who", label: "跟誰有關", hint: "例如孫子、同行的朋友" },
    { id: "goal", label: "想達成的目的", hint: "例如想一步一步學會" },
    { id: "limit", label: "我的限制", hint: "例如走路容易累、不太會打字" },
    { id: "health", label: "健康或慢性病背景", hint: "例如高血壓（要怎麼做，仍請問醫師）" },
  ],
};

export const CHAPTER_0104: ChapterOpening = {
  id: "0104",
  qrCode: "0104",
  title: "第二個大腦：把繁雜交給 AI",
  subtitle: "章節開篇",
  layout: "organize-decide",
  headerEmoji: "🧠",
  quote: "AI 可以整理資訊；方向、價值與最後決定，仍然由您掌握。",
  atAGlance:
    "這一章練習把「覺得繁雜」的事交給 AI 整理成三個重點與一個小步驟——但決定權留在您手上。請選不含敏感資料的生活小事來試。",
  tryPrompt:
    "拿一件最近覺得繁雜、但不含敏感資料的事，請 AI 整理成三個重點與一個可先做的下一步。",
  reflectPrompt: "整理之後，我真正需要決定的是什麼？",
  reflectPlaceholder: "例如：要不要改變作息可以我自己想，但調藥必須問醫生…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可用語音試「請 AI 整理」；決定權仍留在您手上。本頁也可先填完再列印。",
  practiceWhere: "mixed",
  capabilityNote: "暖暖可陪您試問整理；「真正要決定什麼」請自己填寫，不交給 AI。",
  printCardTitle: "三點一決定整理卡",
  printCardDescription:
    "可列印：繁雜的事、三個重點、可先做的下一步、我真正要決定的。",
  printButtonLabel: "列印整理卡",
  guideTitle: "整理三點，不替我決定",
  guideDuration: "一則生活案例",
  guideParagraphs: [
    "請 AI 整理，不是請 AI 替您選。整理完，您仍要問：這件事最後誰來決定？",
    "對照下方案例，看 AI 怎麼幫忙「變清楚」，而決定權如何留在您手上。",
    "改完可在暖暖語音用同樣方式試一件您自己的小事。",
  ],
  guideFooterNote: "請先閱讀文字案例，再完成本頁整理練習。",
  footerGuideLabel: "看生活案例：整理三點，不替我決定",
  organizeDemos: [
    {
      id: "trip",
      label: "案例 1｜出門要帶什麼",
      messyTask: "下週要跟朋友出遊，要帶的東西越想越亂，怕漏帶藥又怕冷。",
      askPrompt:
        "請幫我把下面這件事整理成三個重點，和一個今天可以先做的小步驟。請用簡單中文，不要替我決定，只要整理資訊：下週出遊要帶什麼，怕漏帶藥又怕冷。",
      threePoints: [
        "必帶：日常藥物、健保卡、一件外套",
        "可選：雨具、備用鞋襪（看天氣再決定）",
        "出發前夜再檢查一次清單即可",
      ],
      nextStep: "今天先寫一張「必帶三樣」小卡放錢包。",
      userDecision: "要不要多帶一件厚外套——看我自己對冷暖的感覺。",
    },
    {
      id: "handout",
      label: "案例 2｜回診衛教單太多（用藥時間要問醫師）",
      messyTask: "回診拿回家一疊衛教單和用藥說明，紙張多、字又小，不知道先看什麼。",
      askPrompt:
        "請幫我把下面這件事整理成三個重點，和一個今天可以先做的小步驟。請用簡單中文，不要替我決定，只要整理資訊：回診拿回家一疊衛教單和用藥說明，不知道先看什麼。",
      threePoints: [
        "先找出跟「今天就要做」有關的部分（例如用藥時間）",
        "其次看飲食或運動建議，可以週末再細讀",
        "其餘資料先收好，下次回診可問醫師",
      ],
      nextStep: "今晚先把用藥時間抄在一張大卡上，貼在藥盒旁。",
      userDecision: "今晚要先讀哪一張、讀到哪裡就好——由我自己決定。（用藥時間要不要調整，需向醫師確認，不由我或 AI 決定）",
    },
  ],
};

export const CHAPTER_0105: ChapterOpening = {
  id: "0105",
  qrCode: "0105",
  title: "為手機裝上眼睛：萬物皆可問",
  subtitle: "章節開篇",
  layout: "vision-identify",
  headerEmoji: "👁",
  quote: "手機多一雙眼睛，生活就多一個理解世界的入口。",
  atAGlance:
    "這一章練習用手機拍照，請 AI 用簡單中文說明「看得見、但叫不出名字」的低風險物品——並學會分辨：哪些回答可以直接欣賞，哪些還需要查證。",
  tryPrompt:
    "選一樣看得見、但叫不出名字的低風險物品，拍下來請 AI 用簡單中文說明。",
  reflectPrompt: "AI 的回答中，哪一點值得我再查證？",
  reflectPlaceholder: "例如：AI 說這是某種草藥，但能不能吃還要問藥師…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可拍一下或從相簿選照片，用通用 AI 說明。請選低風險物品；結果僅供參考。",
  practiceWhere: "mixed",
  capabilityNote:
    "暖暖相機目前以通用影像說明為主（非專用識物 App）。牽涉食用、安全請再查證。",
  printCardTitle: "影像辨識安全卡",
  printCardDescription:
    "可列印：拍的物品、AI 說了什麼、可直接欣賞或需查證、值得再查證的一點。",
  printButtonLabel: "列印安全卡",
  guideTitle: "影像辨識：欣賞 vs 查證",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "拍照問 AI 很方便，但不是每個答案都能直接相信。先問：這件事「聽聽就好」，還是「會影響健康或安全」？",
    "可直接欣賞：認識路邊花草、看包裝上的外文說明——錯了頂多有趣，傷害不大。",
    "需要查證：跟吃、用藥、過敏、投資、詐騙有關——請再問專業人士或官方來源。",
  ],
  guideFooterNote: "請先用本頁案例與安全提醒練習；也可進暖暖拍照試問。",
  footerGuideLabel: "閱讀欣賞 vs 查證示範",
  visionSafetyTips: [
    {
      id: "ok",
      label: "適合試拍（低風險）",
      items: ["路邊花草、公園樹木", "包裝上的外文或圖示", "不認識的日用品外觀"],
    },
    {
      id: "avoid",
      label: "請勿拍攝（含敏感資料）",
      items: ["身分證、健保卡、信用卡", "完整處方或病歷", "他人臉部特寫未經同意"],
    },
  ],
  visionDemos: [
    {
      id: "flower",
      label: "案例｜路邊不知名小花",
      itemLabel: "公園長椅旁的小白花",
      askPrompt:
        "請用簡單中文告訴我，照片裡這是什麼花、大概什麼季節開、能不能隨便摘。如果不確定，請說明不確定的部分。",
      aiAnswerSummary:
        "可能是某種菊科或十字花科的野花，春天常見；觀賞即可，不建議隨意採摘。",
      trustLevel: "enjoy",
      verifyNote: "認識花草純屬欣賞，錯了也無妨；不必為此特別查證。",
    },
    {
      id: "label",
      label: "案例｜食品包裝英文成分",
      itemLabel: "點心包裝背面的英文成分表",
      askPrompt:
        "請用簡單中文告訴我，照片裡這段英文成分大概寫什麼、有沒有常見過敏原。如果不確定，請說明不確定的部分。",
      aiAnswerSummary:
        "可能含有小麥、牛奶、堅果等字樣；但過敏與否必須對照完整標示。",
      trustLevel: "verify",
      verifyNote: "跟過敏、能不能吃有關——要對照包裝原文或問藥師，不能只信 AI。",
    },
  ],
};

export const CHAPTER_0106: ChapterOpening = {
  id: "0106",
  qrCode: "0106",
  title: "為手機裝上相簿：照片可以搜尋",
  subtitle: "章節開篇",
  layout: "photo-search",
  headerEmoji: "🖼",
  quote: "照片不只是檔案；一個有溫度的詞，可以喚回一段記憶。",
  atAGlance:
    "這一章練習用「有溫度的詞」在相簿裡搜尋——海邊、生日、台南、咖啡、朋友——讓被淹沒的回憶重新浮上來。搜尋結果可能受備份設定與辨識準確度影響，私人照片請先確認雲端同步與分享權限。",
  tryPrompt:
    "用「咖啡」或「台南」這樣有溫度的詞，在手機「照片／相簿」App 搜尋，選出最觸動的一張，回到本頁只寫一句它讓您想起的事。找不到時，換一個地點或時間的詞再試（例如「海邊」「2019」）。",
  reflectPrompt: "這張照片讓我想起了誰、哪裡，或哪一段人生？",
  reflectPlaceholder: "例如：想起在台南和老朋友一起喝咖啡的那個下午…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "搜尋請在您的手機相簿完成（暖暖尚無相簿搜尋）。回來後可在本頁寫回憶、列印卡片，或點成光點。",
  practiceWhere: "phone",
  capabilityNote:
    "請用手機系統相簿搜尋；暖暖幫您留下回憶與光點，不取代相簿功能。",
  printCardTitle: "相簿搜尋關鍵字卡",
  printCardDescription: "可列印：搜尋詞、觸動的一張、一句回憶、這張照片讓我想起…",
  printButtonLabel: "列印關鍵字卡",
  guideTitle: "一個詞找回照片",
  guideDuration: "微短劇",
  guideParagraphs: [
    "以前照片不多，每一張都伴著說得出來的故事；現在手機裡照片越來越多，回憶反而越難找。",
    "具有搜尋功能的數位相簿，可以依日期、地點或影像內容提出候選，再由您找出真正想念的那一張。",
    "一個有溫度的詞，便可能讓一段回憶重新走回來。",
  ],
  guideFooterNote: "請先在手機相簿試搜尋，再回本頁寫下回憶。",
  footerGuideLabel: "閱讀「一個詞找回照片」示範",
  warmKeywordSuggestions: ["海邊", "生日", "台南", "咖啡", "朋友"],
  photoSearchDemos: [
    {
      id: "coffee",
      label: "案例｜搜尋「咖啡」",
      searchKeyword: "咖啡",
      memoryNote: "和老朋友在巷口小店，第一次用新手機拍的那杯 latte。",
      reflectNote: "想起那位多年未見、仍記得我口味的朋友。",
    },
    {
      id: "tainan",
      label: "案例｜搜尋「台南」",
      searchKeyword: "台南",
      memoryNote: "赤崁樓前，孫子第一次自己按下快門。",
      reflectNote: "那一段三代同遊的旅程，以及他興奮的表情。",
    },
  ],
};

export const CHAPTER_0107: ChapterOpening = {
  id: "0107",
  qrCode: "0107",
  title: "為它準備便條紙：靈感被收藏",
  subtitle: "章節開篇",
  layout: "note-capture",
  headerEmoji: "📝",
  quote: "靈感不必靠硬記；留下一句、加一個標籤，日後就找得到。",
  atAGlance:
    "這一章練習把稍縱即逝的靈感，用最小單位存進數位便條：一個標題、一句話、一個簡單標籤。請避免把密碼、驗證碼或完整敏感資料放進一般筆記。",
  tryPrompt:
    "寫一則便條：標題「今天的小發現」、一句真正想留下的話、一個下次想得到的標籤。按「複製」貼到手機備忘錄，關掉再打開，用同一個標籤搜尋找回來。",
  reflectPrompt: "這句話為什麼值得送給未來的自己？",
  reflectPlaceholder: "例如：下次看到類似的花，我就能叫出名字了…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "請在本頁寫好便條並複製到手機備忘錄或筆記 App。暖暖尚無獨立便條庫；也可把這句話點成光點。",
  practiceWhere: "phone",
  capabilityNote:
    "便條請存進您的手機備忘錄；暖暖可幫您複製內容或點成光點，不取代筆記 App。",
  printCardTitle: "一句話便條模板",
  printCardDescription: "可列印：標題、一句話、標籤、送給未來的自己。",
  printButtonLabel: "列印便條模板",
  guideTitle: "第一張數位便條",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "散步時知道一朵花的名字、翻相簿找到老照片、讀到想提醒自己的話——這些片刻很珍貴，也很容易消失。",
    "不必一次建立複雜分類；最小的保存單位，可以只是一個標題、一句話與一個簡單標籤。",
    "先留下，再慢慢整理，比期待自己永遠記得更可靠。",
  ],
  guideFooterNote: "請先在本頁寫好，再複製到手機備忘錄。",
  footerGuideLabel: "閱讀數位便條示範",
  defaultNoteTitle: "今天的小發現",
  noteTagOptions: [
    { id: "discovery", label: "今天的小發現" },
    { id: "try", label: "想試試看" },
    { id: "share", label: "和家人分享" },
  ],
  noteCaptureDemos: [
    {
      id: "quote",
      label: "案例 1｜想記住的一句話（標籤：和家人分享）",
      noteTitle: "今天的小發現",
      noteContent: "「慢下來，不是落後，是留給自己聽見生活的空隙。」",
      tagId: "share",
      reflectNote: "下次心裡急躁時，在備忘錄搜尋「和家人分享」就找得到這句話。",
    },
    {
      id: "flower",
      label: "案例 2｜花的名字（標籤：今天的小發現）",
      noteTitle: "今天的小發現",
      noteContent: "路邊那朵小白花，暖暖說可能是「阿拉伯婆婆納」，花名改天再確認。",
      tagId: "discovery",
      reflectNote: "下次散步看到，在備忘錄搜尋「今天的小發現」，找回來跟孫子分享。",
    },
  ],
};

export const CHAPTER_0108: ChapterOpening = {
  id: "0108",
  qrCode: "0108",
  title: "預備起飛：一拍、二問、三記下",
  subtitle: "章節開篇",
  layout: "smart-flow",
  headerEmoji: "🚀",
  quote: "一拍、二問、三記下：看見、理解、保存，完成第一個 AI 生活流程。",
  atAGlance:
    "這一章把「一拍、二問、三記下」串成第一條可重複的生活流線：先拍下低風險事物，用自然的話問 AI，再把最有用的一句存進便條。「二問」是第二步的名稱，不是規定一定要問兩次。",
  tryPrompt:
    "完整做一次：拍下一樣低風險事物，問 AI 一個簡單問題，再把最有用的一句存進筆記。",
  reflectPrompt: "這一次，我真正帶走了什麼？",
  reflectPlaceholder: "例如：不只認識了那朵花，還留下一句可以跟家人分享的話…",
  continueTitle: "暖暖陪您繼續",
  continueBody:
    "掃碼進入暖暖，可依序「拍一下→問一句」；「三記下」請寫在本頁或手機備忘錄，也可點成光點。",
  practiceWhere: "mixed",
  capabilityNote:
    "一拍、二問可在暖暖完成；三記下可用本頁欄位、手機備忘錄，或點成光點。",
  printCardTitle: "數位華爾滋隨身卡",
  printCardDescription: "可列印：一拍、二問、三記下，以及這一次我帶走了什麼。",
  printButtonLabel: "列印隨身卡",
  guideTitle: "一拍、二問、三記下",
  guideDuration: "約 30 秒",
  guideParagraphs: [
    "真正重要的，不是記住全部工具名稱，而是把幾個簡單動作串成一條自己用得上的生活流線。",
    "一拍：看到想了解的，先拍下來。二問：用自然的話問一句。三記下：從回答裡選出最有用的一句，存進便條。",
    "當您完成一次「看見、理解、保存」，就親手完成了一個可重複的生活流程。",
  ],
  guideFooterNote: "請先跟著本頁三步驟做一次；完成後可進暖暖再練。",
  footerGuideLabel: "閱讀三拍示範",
  smartFlowDemos: [
    {
      id: "flower",
      label: "案例｜路邊小花完整流程",
      snapNote: "公園長椅旁不知名小白花",
      askQuestion: "這是什麼？請用簡單中文說明。",
      askAnswer: "可能是十字花科的野花，春天常見，觀賞即可。",
      savedLine: "這朵小白花可能是十字花科的野花，春天常見；花名可以改天再確認。",
      reflectNote: "這句是從暖暖的回答挑的，我只加了「花名改天再確認」。我完成了第一次「看見→理解→保存」。",
    },
  ],
};

const CHAPTERS: Record<string, ChapterOpening> = {
  "0100": CHAPTER_0100,
  "0101": CHAPTER_0101,
  "0102": CHAPTER_0102,
  "0103": CHAPTER_0103,
  "0104": CHAPTER_0104,
  "0105": CHAPTER_0105,
  "0106": CHAPTER_0106,
  "0107": CHAPTER_0107,
  "0108": CHAPTER_0108,
  ...CHAPTER_2_OPENINGS,
  ...CHAPTER_3_OPENINGS,
  ...CHAPTER_4_OPENINGS,
  ...CHAPTER_5_OPENINGS,
  ...CHAPTER_6_OPENINGS,
  ...CHAPTER_7_OPENINGS,
  ...CHAPTER_8_OPENINGS,
  ...CHAPTER_9_OPENINGS,
  ...CHAPTER_10_OPENINGS,
  ...CHAPTER_11_OPENINGS,
  ...CHAPTER_12_OPENINGS,
};

export function getChapterOpening(id: string): ChapterOpening | null {
  return CHAPTERS[id] ?? null;
}

/** 書本首頁／目錄用的章節分組 */
export type BookGuideSectionId = "ch1" | "ch2" | "ch3" | "ch4" | "ch5" | "ch6" | "ch7" | "ch8" | "ch9" | "ch10" | "ch11" | "ch12";

export interface BookGuideChapterLink {
  id: string;
  qrCode: string;
  label: string;
  color: string;
  href: string;
  /** 額外搜尋詞（標題同義、場景關鍵字） */
  aliases: string[];
}

export interface BookGuideSection {
  id: BookGuideSectionId;
  title: string;
  intro: string;
  /** 這一部的顏色（照書：一部一色） */
  accent: string;
  /** 淺色底（目錄的部別標籤用） */
  accentSoft: string;
  /** 「第一部」… */
  partLabel: string;
  chapters: BookGuideChapterLink[];
}

function bookGuidePartStyle(chapter: number): Pick<BookGuideSection, "accent" | "accentSoft" | "partLabel"> {
  const p = BOOK_PART_PALETTES[bookPartForChapter(chapter)];
  return { accent: p.deep, accentSoft: p.soft, partLabel: p.partLabel };
}

const BOOK_GUIDE_ALIASES: Record<string, string[]> = {
  "0100": ["智慧啟航", "開篇", "風帆"],
  "0101": ["啟航句", "風", "前進力", "學會"],
  "0102": ["入口", "找 AI", "暖暖", "打字問", "主畫面"],
  "0103": ["關鍵字", "自然提問", "用人話"],
  "0104": ["第二個大腦", "整理", "繁雜"],
  "0105": ["拍照", "辨識", "眼睛"],
  "0106": ["相簿", "照片搜尋", "回憶"],
  "0107": ["便條", "靈感", "記下"],
  "0108": ["數位華爾滋", "一拍", "二問", "三記下"],
  "0200": ["感官覺醒", "第二章"],
  "0201": ["數位華爾滋", "一拍二問三記下"],
  "0202": ["自然", "小花", "識花"],
  "0203": ["旅行", "點菜", "菜單", "翻譯"],
  "0204": ["消費", "比較", "商品"],
  "0205": ["知識", "好奇心"],
  "0206": ["美食", "料理", "舌尖"],
  "0207": ["食譜", "五色", "高纖"],
  "0208": ["照片搜尋", "相簿"],
  "0209": ["橡皮擦", "修圖"],
  "0210": ["策展", "人生"],
  "0211": ["感官全開", "習慣"],
  "0300": ["優雅導航", "第三章", "羅盤"],
  "0301": ["AI 電梯", "電梯", "爬樓梯"],
  "0302": ["SMART", "核心定義", "五方向"],
  "0303": ["12 金童", "生活安頓", "Google"],
  "0304": ["12 金釵", "智慧創作"],
  "0305": ["SMART RADAR", "圓夢藍圖", "雷達"],
  "0306": ["SHI", "每週回顧", "週記"],
  "0307": ["日子過順", "三步驟"],
  "0308": ["靈魂點亮", "意義", "種子"],
  "0309": ["共好羅盤", "分享", "隱私"],
  "0310": ["從容出發", "定標", "啟航"],
  "0400": ["飲食文化", "第四章", "自主", "韌性"],
  "0401": ["餐桌", "主人", "邊界"],
  "0402": ["日常", "修煉場"],
  "0403": ["茶", "數位風土", "風味"],
  "0404": ["菜市場", "Ground Truth", "食材"],
  "0405": ["放縱", "韌性管理"],
  "0406": ["飲食指南", "55+", "雙軌"],
  "0407": ["55+ 日常", "雙軌輸出"],
  "0408": ["Plan B", "備案", "除錯"],
  "0409": ["品味週記", "週記"],
  "0410": ["自主", "韌性", "光點"],
  "0500": ["理財防詐", "第五章", "防詐", "安心保鑣"],
  "0501": ["優雅過濾", "查證"],
  "0502": ["暫停", "查證", "反射"],
  "0503": ["貪婪", "投資邀約", "查證"],
  "0504": ["恐懼", "訊息", "查證"],
  "0505": ["防詐肌肉", "免疫"],
  "0506": ["信任資料庫", "黑名單", "白名單"],
  "0507": ["防詐黑名單", "黑名單"],
  "0508": ["信任白名單", "白名單"],
  "0509": ["家族資安", "週報"],
  "0510": ["信賴", "韌性", "光點"],
  "0600": ["運動健身", "第六章", "動能"],
  "0601": ["精準保養", "心態"],
  "0602": ["感覺", "數據", "雙訊號"],
  "0603": ["Ground Truth", "一拍", "捕捉"],
  "0604": ["二問", "身體語言", "解讀"],
  "0605": ["長期追蹤", "週節奏"],
  "0606": ["動能指南", "指南"],
  "0607": ["AI Coach", "喚醒"],
  "0608": ["動能週報", "週報"],
  "0609": ["身體會議", "週日"],
  "0610": ["黃金三角", "動能光點"],
  "0700": ["城市漫遊", "第七章", "城市", "一日生活圈"],
  "0701": ["生活圈", "半徑", "城市"],
  "0702": ["彩排", "一日", "餘裕"],
  "0703": ["Calendar", "時刻", "安放"],
  "0704": ["Wallet", "票券", "通行"],
  "0705": ["Maps", "安心角落", "地圖"],
  "0706": ["活動參與指南", "指南"],
  "0707": ["一日生活圈", "生成"],
  "0708": ["優雅重排", "備案", "變數"],
  "0709": ["見聞錄", "三見聞"],
  "0710": ["城市通行", "光點", "Part 2"],
  "0800": ["財富智囊", "決策桌", "第八章"],
  "0801": ["決策主位", "問題改寫"],
  "0802": ["來源", "階梯", "查證"],
  "0803": ["條款", "白話"],
  "0804": ["底線", "生活底線"],
  "0805": ["六帽", "一人董事會"],
  "0806": ["同尺", "比較"],
  "0807": ["壓力測試", "最壞"],
  "0808": ["第三條路", "替代"],
  "0809": ["專業確認"],
  "0810": ["決策備忘錄", "備忘錄"],
  "0900": ["全人健康", "第九章", "健康對話"],
  "0901": ["判決句", "可觀察問題"],
  "0902": ["七日", "線索", "不急著歸因"],
  "0903": ["時間軸"],
  "0904": ["交叉觀察", "重複", "例外"],
  "0905": ["四種訊息", "事實感受猜測"],
  "0906": ["來源筆記", "跨期", "筆記"],
  "0907": ["微調", "可承受"],
  "0908": ["非因果", "趨勢摘要"],
  "0909": ["好問題", "健康對話"],
  "0910": ["白皮書", "全人健康戰略"],
  "1000": ["旅遊研學", "第十章", "Meaningful Travel"],
  "1001": ["意義種子", "生活策展"],
  "1002": ["現況基線", "Ground Truth"],
  "1003": ["來源地圖", "可回查"],
  "1004": ["感受", "策展桌", "同行"],
  "1005": ["價值", "代價", "取捨"],
  "1006": ["七段節奏", "留白"],
  "1007": ["備援", "Plan B", "轉向"],
  "1008": ["地方閱讀線", "閱讀線"],
  "1009": ["第二支筆", "共編"],
  "1010": ["策展書", "旅遊研學策展書"],
  "p4-open": ["第四部", "圓夢", "部開篇"],
  "1100": ["故事傳承", "第十一章", "作品意向"],
  "1101": ["主題界線", "想留下", "珍藏"],
  "1102": ["三件線索", "故事地圖"],
  "1103": ["三色核可", "查紅", "問黃", "留綠"],
  "1104": ["故事核心", "核心句"],
  "1105": ["原聲", "口述", "聲音"],
  "1106": ["作品形式", "故事卡", "創藝工坊"],
  "1107": ["共編", "不失真"],
  "1108": ["共同記憶", "彼此尊重"],
  "1109": ["數位傳家寶", "五件套"],
  "1110": ["分享護照", "珍藏", "分享距離"],
  "1200": ["世界舞台", "第十二章", "意向卡"],
  "1201": ["生命資產", "資產地圖"],
  "1202": ["故事館", "展館首頁", "私人入口"],
  "1203": ["作品進館", "展示副本"],
  "1204": ["前後證據", "SMART 回望"],
  "1205": ["成長曲線", "成長卡", "RADAR"],
  "1206": ["成長故事", "導覽詞"],
  "1207": ["五種距離", "分享距離", "D1", "D2", "D3", "D4", "D5"],
  "1208": ["邀請同行", "同行邀請"],
  "1209": ["OMO", "華爾滋", "發表"],
  "1210": ["數位燈塔", "九十日", "續航"],
};

function bookGuideSectionForId(id: string): BookGuideSectionId | null {
  if (id.startsWith("01")) return "ch1";
  if (id.startsWith("02")) return "ch2";
  if (id.startsWith("03")) return "ch3";
  if (id.startsWith("04")) return "ch4";
  if (id.startsWith("05")) return "ch5";
  if (id.startsWith("06")) return "ch6";
  if (id.startsWith("07")) return "ch7";
  if (id.startsWith("08")) return "ch8";
  if (/^09\d{2}$/.test(id)) return "ch9";
  if (/^10\d{2}$/.test(id)) return "ch10";
  if (id === "p4-open" || /^11\d{2}$/.test(id)) return "ch11";
  if (/^12\d{2}$/.test(id)) return "ch12";
  return null;
}

/** 所有已上線章節（依 QR 排序） */
export function listChapterOpenings(): ChapterOpening[] {
  return Object.values(CHAPTERS).sort((a, b) => a.id.localeCompare(b.id));
}

/** 後台補充的目錄資料：已發布的新章節＋改過的標題 */
export interface BookGuideExtras {
  custom?: { id: string; title: string }[];
  titles?: Record<string, string>;
}

/** 書本首頁分章目錄（含連結與搜尋別名）；extras 來自後台（選填） */
export function getBookGuideSections(extras: BookGuideExtras = {}): BookGuideSection[] {
  const buckets: Record<BookGuideSectionId, BookGuideChapterLink[]> = {
    ch1: [],
    ch2: [],
    ch3: [],
    ch4: [],
    ch5: [],
    ch6: [],
    ch7: [],
    ch8: [],
    ch9: [],
    ch10: [],
    ch11: [],
    ch12: [],
  };

  const builtinIds = new Set(Object.keys(CHAPTERS));
  const all = [
    ...listChapterOpenings().map((ch) => ({ id: ch.id, qrCode: ch.qrCode, title: ch.title })),
    ...(extras.custom ?? [])
      .filter((c) => !builtinIds.has(c.id))
      .map((c) => ({ id: c.id, qrCode: c.id, title: c.title })),
  ].sort((a, b) => a.id.localeCompare(b.id));

  for (const ch of all) {
    const sectionId = bookGuideSectionForId(ch.id);
    if (!sectionId) continue;
    // 照書：同一部的章節同一個顏色
    const color = bookPaletteForChapterId(ch.id)?.deep ?? "var(--primary-deep)";
    buckets[sectionId].push({
      id: ch.id,
      qrCode: ch.qrCode,
      label: extras.titles?.[ch.id] || ch.title,
      color,
      href: `/smart/chapter/${ch.id}`,
      aliases: BOOK_GUIDE_ALIASES[ch.id] ?? [],
    });
  }

  const sections: BookGuideSection[] = [
    {
      id: "ch1",
      title: "第一章｜智慧啟航",
      intro: "先找得到 AI，再慢慢練提問、整理、拍照與記下。",
      ...bookGuidePartStyle(1),
      chapters: buckets.ch1,
    },
    {
      id: "ch2",
      title: "第二章｜感官覺醒",
      intro: "書教節奏，暖暖留下痕跡。共同節奏：一拍、二問、三記下。",
      ...bookGuidePartStyle(2),
      chapters: buckets.ch2,
    },
    {
      id: "ch3",
      title: "第三章｜優雅導航",
      intro: "用 AI 電梯與 SMART 五方向，找到屬於自己的生活羅盤。",
      ...bookGuidePartStyle(3),
      chapters: buckets.ch3,
    },
    {
      id: "ch4",
      title: "第四章｜飲食文化",
      intro: "餐桌自主與日常韌性：邊界、雙軌，與 Plan B。",
      ...bookGuidePartStyle(4),
      chapters: buckets.ch4,
    },
    {
      id: "ch5",
      title: "第五章｜理財防詐",
      intro: "先暫停、後查證；練出防詐肌肉與信任名單。",
      ...bookGuidePartStyle(5),
      chapters: buckets.ch5,
    },
    {
      id: "ch6",
      title: "第六章｜運動健身",
      intro: "動能維修：用溫和數據提醒，建立可持續的身體節奏。",
      ...bookGuidePartStyle(6),
      chapters: buckets.ch6,
    },
    {
      id: "ch7",
      title: "第七章｜城市漫遊",
      intro: "一日生活圈的數位優雅：彩排、通行、休息與備案。",
      ...bookGuidePartStyle(7),
      chapters: buckets.ch7,
    },
    {
      id: "ch8",
      title: "第八章｜財富智囊",
      intro: "資訊可由 AI 整理；生活的答案，不能外包。不推薦商品、不預測報酬。",
      ...bookGuidePartStyle(8),
      chapters: buckets.ch8,
    },
    {
      id: "ch9",
      title: "第九章｜全人健康",
      intro: "資料是線索，不是判決；先理解一段生活，再準備一場健康對話。不診斷、不建議改藥。",
      ...bookGuidePartStyle(9),
      chapters: buckets.ch9,
    },
    {
      id: "ch10",
      title: "第十章｜旅遊研學",
      intro: "先決定為何值得，再安排去哪裡；動態資訊出發前重查官方來源。",
      ...bookGuidePartStyle(10),
      chapters: buckets.ch10,
    },
    {
      id: "ch11",
      title: "第十一章｜故事傳承",
      intro: "把生命經驗完成為可珍藏的作品；先珍藏，再由自己決定分享距離。",
      ...bookGuidePartStyle(11),
      chapters: buckets.ch11,
    },
    {
      id: "ch12",
      title: "第十二章｜世界舞台",
      intro: "讓作品在合適的距離被看見；先點亮私人故事館，再由自己決定分享距離。",
      ...bookGuidePartStyle(12),
      chapters: buckets.ch12,
    },
  ];
  return sections.filter((s) => s.chapters.length > 0);
}

/** 依 QR／標題／關鍵字過濾書本章節（空白＝全部） */
export function filterBookGuideSections(
  query: string,
  sections: BookGuideSection[] = getBookGuideSections()
): BookGuideSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return sections;

  const compact = q.replace(/\s+/g, "");
  return sections
    .map((section) => ({
      ...section,
      chapters: section.chapters.filter((ch) => {
        const haystack = [
          ch.id,
          ch.qrCode,
          ch.label,
          section.title,
          ...ch.aliases,
        ]
          .join(" ")
          .toLowerCase();
        return (
          haystack.includes(q) ||
          haystack.replace(/\s+/g, "").includes(compact) ||
          ch.id.includes(compact) ||
          ch.qrCode.includes(compact)
        );
      }),
    }))
    .filter((section) => section.chapters.length > 0);
}

export function chapterPickKey(chapterId: string): string {
  return `nuannuan_chapter${chapterId}_pick`;
}

export function chapterDraftKey(chapterId: string): string {
  return `nuannuan_chapter${chapterId}_draft`;
}

/** 書本第二部優化：extraFields／promptBuilder／plan-b-debug 的值 */
export function chapterExtraKey(chapterId: string): string {
  return `nuannuan_chapter${chapterId}_extra`;
}

/** 「這一週」的週別，例如「12/1–12/7 這一週」（台北時間，週一開始） */
export function thisWeekLabel(now: Date = new Date()): string {
  const taipei = new Date(now.getTime() + 8 * 3600_000);
  const dow = (taipei.getUTCDay() + 6) % 7;
  const start = new Date(taipei.getTime() - dow * 86400_000);
  const end = new Date(start.getTime() + 6 * 86400_000);
  const md = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  return `${md(start)}–${md(end)} 這一週`;
}

/** 把 {欄位} 換成讀者寫的字；沒寫的換成＿＿ */
export function fillPromptTemplate(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, id: string) => (values[id] ?? "").trim() || "＿＿");
}

/** 低敏感檢查：電話、網址、長串數字（帳號）、金額。回傳要提醒的項目 */
export function sensitiveHits(text: string): string[] {
  const hits: string[] = [];
  if (/(https?:\/\/|www\.|\.com\b|\.tw\b|line\.me|bit\.ly)/i.test(text)) hits.push("網址");
  if (/(\d[\d\s-]{7,}\d)/.test(text)) hits.push("電話或帳號");
  if (/(\$|NT|元|萬|塊)\s*\d|\d+\s*(元|萬|塊)/.test(text)) hits.push("金額");
  if (/[A-Z][12]\d{8}/.test(text)) hits.push("身分證字號");
  return hits;
}

export interface ChapterRewriteDraft {
  keywords: [string, string, string];
  naturalQuestion: string;
  reflectNote: string;
  backgrounds: string[];
}

export interface ChapterOrganizeDraft {
  messyTask: string;
  threePoints: [string, string, string];
  nextStep: string;
  userDecision: string;
  reflectNote: string;
}

export interface ChapterVisionDraft {
  itemLabel: string;
  aiAnswerNote: string;
  trustLevel: VisionTrustLevel | "";
  reflectNote: string;
  extraNote?: string;
}

export type PhotoVerifyMark = "ok" | "todo";

export interface ChapterPhotoSearchDraft {
  searchKeyword: string;
  memoryNote: string;
  reflectNote: string;
  /** 0208：時間／地點／人物 哪些確認了 */
  verifyMarks?: Partial<Record<"time" | "place" | "people", PhotoVerifyMark>>;
}

export interface ChapterNoteCaptureDraft {
  noteTitle: string;
  noteContent: string;
  tagId: string;
  reflectNote: string;
}

export interface ChapterSmartFlowDraft {
  snapNote: string;
  askQuestion: string;
  askAnswer: string;
  savedLine: string;
  reflectNote: string;
}

export interface ChapterMenuDraft {
  menuSnippet: string;
  dietaryNeed: string;
  translationSummary: string;
  confirmWithStaff: string;
  reflectNote: string;
}

export interface ChapterProductCompareDraft {
  productA: string;
  productB: string;
  threeDiffs: [string, string, string];
  verifyItem: string;
  reflectNote: string;
  /** 需要／適合／值得 各一句 */
  valueAnswers?: [string, string, string];
  buyChoice?: "" | "buy" | "later" | "skip";
}

export interface ChapterCuriosityDraft {
  question: string;
  aiAnswer: string;
  insight: string;
  reflectNote: string;
}

export interface ChapterRecipeDraft {
  dishName: string;
  colors: string;
  fiberSource: string;
  feeling: string;
  reflectNote: string;
}

export interface ChapterPhotoEditDraft {
  backupDone: boolean;
  editAction: string;
  compareNote: string;
  reflectNote: string;
  copyDone?: boolean;
  zoomDone?: boolean;
  keepChoice?: "" | "edited" | "both" | "original";
}

export interface ChapterPhotoCurateDraft {
  theme: string;
  captions: [string, string, string];
  reflectNote: string;
}

export interface ChapterSensoryHabitDraft {
  pickedScenes: string[];
  planNote: string;
  reflectNote: string;
  /** 七天裡選的三天（1–7） */
  habitDays?: number[];
  /** 做過的那天留下的一句 */
  dayLine?: string;
}

export interface ChapterDecisionStartDraft {
  choice: string;
  lifeImpact: string;
  wantClear: string;
  reflectNote: string;
}

export interface ChapterDecisionSeatDraft {
  surfaceQ: string;
  knownUnknown: string;
  expectWorry: string;
  realQ: string;
  mustKeep: string;
  reflectNote: string;
}

export interface ChapterSourceLadderDraft {
  sourceMeta: string;
  layer: string;
  confirms: string;
  cannotProve: string;
  toCheck: string;
  reflectNote: string;
}

export interface ChapterClauseTranslateDraft {
  clauseSummary: string;
  payLimit: string;
  lifeUnknown: string;
  reflectNote: string;
}

export interface ChapterLifeBaselinesDraft {
  safety: string;
  life: string;
  relationship: string;
  reflectNote: string;
}

export interface ChapterSixHatsDraft {
  toCheck: string;
  nextStep: string;
  reviewDate: string;
  reflectNote: string;
}

export interface ChapterSameScaleDraft {
  optionsNote: string;
  scalesNote: string;
  ignoredCost: string;
  reflectNote: string;
}

export interface ChapterStressTestDraft {
  worstCase: string;
  stopSignal: string;
  proCheck: string;
  reflectNote: string;
}

export interface ChapterThirdPathDraft {
  stalemate: string;
  knob: string;
  newPlan: string;
  reflectNote: string;
}

export interface ChapterProConfirmDraft {
  q1: string;
  q2: string;
  q3: string;
  reflectNote: string;
}

export interface ChapterDecisionMemoDraft {
  status: string;
  reasonBaseline: string;
  pendingReview: string;
  reflectNote: string;
}

export interface ChapterHealthStartDraft {
  signal: string;
  lifeArea: string;
  wantClear: string;
  reflectNote: string;
}

export interface ChapterJudgmentRewriteDraft {
  feel: string;
  knownUnknown: string;
  observeQ: string;
  reflectNote: string;
}

export interface ChapterSevenDayCluesDraft {
  weekNote: string;
  exceptionNote: string;
  unknownNote: string;
  pendingQs: string;
  reflectNote: string;
}

export interface ChapterTimelineNodesDraft {
  nodesNote: string;
  blankNote: string;
  openQ: string;
  reflectNote: string;
}

export interface ChapterCrossObserveDraft {
  fourClues: string;
  syncNote: string;
  exceptionNote: string;
  gapNote: string;
  cannotProve: string;
  reflectNote: string;
}

export interface ChapterFourSignalsDraft {
  fact: string;
  feeling: string;
  guess: string;
  pending: string;
  reflectNote: string;
}

export interface ChapterSourceReviewDraft {
  sources: string;
  compareNote: string;
  checkNote: string;
  reflectNote: string;
}

export interface ChapterGentleTweakDraft {
  value: string;
  burdenStop: string;
  thirdPath: string;
  choiceReview: string;
  reflectNote: string;
}

export interface ChapterNoncausalSummaryDraft {
  syncNote: string;
  exceptionNote: string;
  limitNote: string;
  summaryText: string;
  reflectNote: string;
}

export interface ChapterHealthQuestionsDraft {
  opening: string;
  mustAsk: string;
  laterAsk: string;
  shareScope: string;
  reflectNote: string;
}

export interface ChapterHealthWhitepaperDraft {
  lifeQ: string;
  cluesAntiEx: string;
  safety: string;
  actionReview: string;
  reflectNote: string;
}

export interface ChapterTravelStartDraft {
  whyGo: string;
  mustKeep: string;
  bringBack: string;
  reflectNote: string;
}

export interface ChapterTravelMeaningDraft {
  wantDone: string;
  shareLive: string;
  bringBack: string;
  reflectNote: string;
}

export interface ChapterGroundBaselineDraft {
  fixed: string;
  flexible: string;
  unknown: string;
  reflectNote: string;
}

export interface ChapterSourceMapDraft {
  official: string;
  culture: string;
  experience: string;
  reflectNote: string;
}

export interface ChapterFeelingTableDraft {
  expect: string;
  worry: string;
  keepValue: string;
  blankBound: string;
  reflectNote: string;
}

export interface ChapterValueCostDraft {
  value: string;
  costStop: string;
  continueHow: string;
  reflectNote: string;
}

export interface ChapterSevenRhythmDraft {
  rhythmNote: string;
  peakRest: string;
  cancelable: string;
  reflectNote: string;
}

export interface ChapterTravelPlanBDraft {
  trigger: string;
  keepValue: string;
  recheck: string;
  reflectNote: string;
}

export interface ChapterPlaceReadingDraft {
  placeQ: string;
  stations: string;
  lookBack: string;
  reflectNote: string;
}

export interface ChapterCoauthorPenDraft {
  expectEdit: string;
  privateBound: string;
  statusNote: string;
  reflectNote: string;
}

export interface ChapterTravelPortfolioDraft {
  meaningBase: string;
  sourceRhythm: string;
  planBShare: string;
  reflectNote: string;
}

export interface ChapterPart4StartDraft {
  wantComplete: string;
  lifeMeaning: string;
  shareWho: string;
  shareDistance: string;
  reflectNote: string;
}

export interface ChapterStoryStartDraft {
  leaveWhat: string;
  hopeFeel: string;
  saveStatus: string;
  reflectNote: string;
}

export interface ChapterThemeBoundaryDraft {
  wantKeep: string;
  privateOnly: string;
  notTouch: string;
  startToday: string;
  reflectNote: string;
}

export interface ChapterThreeCluesDraft {
  clue1: string;
  clue2: string;
  clue3: string;
  reflectNote: string;
}

export interface ChapterThreeColorCheckDraft {
  redMark: string;
  yellowMark: string;
  greenMark: string;
  reflectNote: string;
}

export interface ChapterStoryCoreDraft {
  faced: string;
  chose: string;
  leaveToday: string;
  reflectNote: string;
}

export interface ChapterVoiceDraftDraft {
  startHow: string;
  changeMoment: string;
  voiceWords: string;
  reflectNote: string;
}

export interface ChapterFormBlueprintDraft {
  formAudience: string;
  materials: string;
  minDone: string;
  reflectNote: string;
}

export interface ChapterCoeditTruthDraft {
  checkRed: string;
  askYellow: string;
  keepGreen: string;
  reflectNote: string;
}

export interface ChapterSharedMemoryDraft {
  whoSee: string;
  presentHow: string;
  adjustHow: string;
  reflectNote: string;
}

export interface ChapterHeirloomKitDraft {
  kitCheck: string;
  openTest: string;
  cheer: string;
  reflectNote: string;
}

export interface ChapterSharePassportDraft {
  status: string;
  intent: string;
  withdraw: string;
  reflectNote: string;
}

export interface ChapterStageStartDraft {
  lightWork: string;
  whyKeep: string;
  distance: string;
  reflectNote: string;
}

export interface ChapterLifeAssetsDraft {
  candidates: string;
  whyWho: string;
  enterPick: string;
  reflectNote: string;
}

export interface ChapterStoryGalleryDraft {
  galleryName: string;
  guideLine: string;
  zones: string;
  reflectNote: string;
}

export interface ChapterWorkEnterDraft {
  worksZones: string;
  guideLines: string;
  copyTest: string;
  reflectNote: string;
}

export interface ChapterSmartBeforeAfterDraft {
  smartFace: string;
  beforeNow: string;
  evidence: string;
  reflectNote: string;
}

export interface ChapterSmartCurveDraft {
  oneDim: string;
  fiveOutline: string;
  seeMyself: string;
  reflectNote: string;
}

export interface ChapterGrowthStoryDraft {
  fourNodes: string;
  guideDraft: string;
  trimNote: string;
  reflectNote: string;
}

export interface ChapterFiveDistanceDraft {
  distance: string;
  whoOpenStop: string;
  withdraw: string;
  reflectNote: string;
}

export interface ChapterInvitePeerDraft {
  whoWhy: string;
  inviteNote: string;
  sendChoice: string;
  reflectNote: string;
}

export interface ChapterOmoWaltzDraft {
  formPrep: string;
  arrivedNote: string;
  nextFix: string;
  reflectNote: string;
}

export interface ChapterLighthouseDraft {
  manifesto: string;
  ninetyStep: string;
  datesPlanB: string;
  reflectNote: string;
}

export interface ChapterElevatorWishDraft {
  want: string;
  stuck: string;
  aiHelp: string;
  reflectNote: string;
}

export interface ChapterLifeMatchDraft {
  painPoint: string;
  roleId: string;
  reflectNote: string;
}

export interface ChapterFiveReflectDraft {
  focusId: string;
  statuses: Record<string, string>;
  nextStep: string;
  reflectNote: string;
}

export interface ChapterThreeStepsDraft {
  task: string;
  steps: [string, string, string];
  reflectNote: string;
}

export interface ChapterMeaningSeedDraft {
  material: string;
  formHint: string;
  because: string;
  reflectNote: string;
}

export interface ChapterShareIntentDraft {
  shareWhat: string;
  forWhom: string;
  privacyNote: string;
  reflectNote: string;
}

export interface ChapterEmbarkDraft {
  direction: string;
  firstStep: string;
  aiHelp: string;
  reflectNote: string;
}

export interface ChapterBoundaryChooseDraft {
  cannotLine: string;
  canChooseLine: string;
  reflectNote: string;
}

export interface ChapterPlanBDraft {
  scene: string;
  boundary: string;
  returnAction: string;
  reflectNote: string;
}

export interface ChapterDualTrackDraft {
  bodyTrack: string;
  soulTrack: string;
  reflectNote: string;
}

export interface ChapterTasteJournalDraft {
  lines: [string, string, string, string];
  keepPractice: string;
  reflectNote: string;
}

export interface ChapterArLightDraft {
  agencyAction: string;
  resilienceAction: string;
  reflectNote: string;
}

export interface ChapterVerifyFirstDraft {
  firstAction: string;
  thenAction: string;
  reflectNote: string;
}

export interface ChapterPauseReflexDraft {
  focusId: string;
  reflectNote: string;
}

export interface ChapterRockCheckDraft {
  scenario: string;
  flags: [string, string, string];
  safeAction: string;
  reflectNote: string;
}

export interface ChapterMuscleRecordDraft {
  scamPattern: string;
  safeAction: string;
  reflectNote: string;
}

export interface ChapterTrustListsDraft {
  blackSummary: string;
  whiteSummary: string;
  reflectNote: string;
}

export interface ChapterListEntryDraft {
  entryType: string;
  features: string;
  safeAction: string;
  reflectNote: string;
}

export interface ChapterFamilyWeeklyDraft {
  lines: [string, string, string];
  reflectNote: string;
}

export interface ChapterTrLightDraft {
  trustAction: string;
  resilienceAction: string;
  reflectNote: string;
}

export interface ChapterMindsetShiftDraft {
  pressurePhrase: string;
  carePhrase: string;
  reflectNote: string;
}

export interface ChapterDualSignalDraft {
  feelingSignal: string;
  dataSignal: string;
  reflectNote: string;
}

export interface ChapterGroundSnapDraft {
  snapSource: string;
  softReminder: string;
  reflectNote: string;
}

export interface ChapterWeekRhythmDraft {
  lines: [string, string, string];
  reflectNote: string;
}

export interface ChapterKineticGuideDraft {
  goal: string;
  prefer: string;
  avoid: string;
  boundary: string;
  reflectNote: string;
}

export interface ChapterAtrLightDraft {
  autonomyAction: string;
  trustAction: string;
  resilienceAction: string;
  reflectNote: string;
}

export interface ChapterCityRadiusDraft {
  place: string;
  meaning: string;
  reflectNote: string;
}

export interface ChapterDayRehearsalDraft {
  fromPlace: string;
  toPlace: string;
  restPoint: string;
  backup: string;
  officialCheck: string;
  reflectNote: string;
}

export interface ChapterMomentPlaceDraft {
  activity: string;
  departAt: string;
  arriveAt: string;
  restAt: string;
  returnAt: string;
  reflectNote: string;
}

export interface ChapterPassPrepDraft {
  ticketWhere: string;
  openHow: string;
  officialSource: string;
  backup: string;
  reflectNote: string;
}

export interface ChapterSafeCornerDraft {
  destination: string;
  routeNote: string;
  restSpot: string;
  backup: string;
  reflectNote: string;
}

export interface ChapterActivityGuideDraft {
  activityType: string;
  duration: string;
  restStyle: string;
  transitPref: string;
  companion: string;
  reflectNote: string;
}

export interface ChapterElegantReplanDraft {
  trigger: string;
  planA: string;
  planB: string;
  softReminder: string;
  reflectNote: string;
}

export interface ChapterThreeSightDraft {
  saw: string;
  felt: string;
  bringHome: string;
  reflectNote: string;
}

export interface ChapterCityLightsDraft {
  arrange: string;
  verify: string;
  replan: string;
  keep: string;
  reflectNote: string;
}

/** 0202：植物辨識提問句 */
export function buildPlantAskPrompt(): string {
  return "照片裡是同一株植物的花和葉。這可能是什麼植物？請從花和葉各說一個照片裡看得到的特徵，讓我自己對照。如果不確定，請說明不確定的部分。";
}

/** 0203：把飲食需要寫成一句可以給店員看、或念給店員聽的確認句 */
export function buildStaffConfirmLine(dietaryNeed?: string, dish?: string): string {
  const need = dietaryNeed?.trim().replace(/[。.!！?？]+$/, "");
  const d = dish?.trim();
  const subject = d ? `「${d}」` : "這道菜";
  if (!need) return `請問${subject}裡面有哪些食材？`;
  return `請問${subject}可以${need}嗎？`;
}

/** 0203：菜單翻譯提問句 */
export function buildMenuTranslatePrompt(dietaryNeed?: string): string {
  const base =
    "請翻譯照片裡這段菜單的菜名與主要食材，用簡單中文。如果不確定，請說明不確定的部分。";
  const need = dietaryNeed?.trim();
  if (!need) return base;
  return `${base} 我的飲食需要：${need}`;
}

/** 0204：商品比較提問句 */
export function buildProductComparePrompt(productA?: string, productB?: string): string {
  const a = productA?.trim() || "商品 A";
  const b = productB?.trim() || "商品 B";
  return `請整理「${a}」與「${b}」的三項差異（每項寫出兩邊各是什麼），以及一項我需要再向標示或店員確認的資訊。請用簡單中文，不要替我決定買哪一個。`;
}

/** 0205：好奇心提問句 */
export function buildCuriosityPrompt(question?: string): string {
  const q = question?.trim();
  if (!q) return "請用簡單中文解釋，並舉一個日常生活例子。";
  return `${q} 請用簡單中文解釋，並舉一個日常生活例子。`;
}

/** 0801：決策主位問題改寫 */
export function buildDecisionSeatPrompt(): string {
  return "請一次只問一題，幫我把決策問題說清楚。請依序問：我表面上在問什麼？目前已知與仍未知是什麼？我真正期待與最擔心的是什麼？最後請用我的語言整理：我真正想解決的是什麼，以及最不能犧牲的是什麼。請不要替我下結論，也不要推薦商品。";
}

/** 0805：一人董事會六帽會議 */
export function buildSixHatsPrompt(): string {
  return "請主持一次可暫停的一人董事會。先確認我的問題與三項生活底線，再依序只問一題：白帽（事實與未知）、紅帽（期待與擔心）、黃帽（可能價值）、黑帽（風險與底線）、綠帽（替代方案）、藍帽（下一步與重看時間）。完成後只整理摘要，不投票、不打分，也不替我決定。請勿要求帳號、證件或不必要的完整資產資料。";
}

/** 1104：故事核心句 */
export function buildStoryCorePrompt(): string {
  return "請一次只問一題，幫我寫出故事核心句。請依序問：那時我面對什麼？我做了什麼選擇？今天我想留下的是什麼？請用我的語言整理成一句可朗讀的話，不要替我升華或總結人生。";
}

/** 1204：SMART 前後證據 */
export function buildSmartBeforeAfterPrompt(): string {
  return "請一次只問一題，幫我整理 SMART 前後證據。請依序問：我想先看哪個面向（S／M／A／R／T）？以前常怎麼做？現在多了什麼選擇？哪件作品或經驗能證明？請不要評分、排名或替我判定成長。";
}

/** 1206：展館導覽詞／成長故事 */
export function buildGrowthStoryPrompt(): string {
  return "請一次只問一題，幫我整理展館導覽詞。請依序問：代表作是什麼？我從哪裡開始？途中學會什麼？現在更能什麼？接下來想什麼？請用我的語言整理成九十至一百五十字，保留原聲用語，不要寫成宣傳文案，也不要發布。";
}

/** 0901：判決句改寫 */
export function buildJudgmentRewritePrompt(): string {
  return "請一次只問一題，幫我把判決句改成可觀察問題。請依序問：看到這個數字，我真實的感受是什麼？目前確定知道什麼、仍不知道什麼？最後請用我的語言整理成一個有時間範圍、可以繼續觀察的問題。請不要診斷，也不要建議改藥。";
}

/** 0907：可承受微調 */
export function buildGentleTweakPrompt(): string {
  return "請依黃、黑、綠、藍帽順序，一次只問一題，幫我設計一個可承受的生活微調。請確認它是非治療、負擔低、可停止的；若不適合就改問「是否先詢問專業」。請不要診斷、不要建議改藥，也不替我決定。";
}

/** 0909：健康對話問題 */
export function buildHealthQuestionsPrompt(): string {
  return "請幫我把觀察整理成三十秒開場，再提出三至五個可帶進健康對話的問題。請標出必問／有時間再問／可帶回觀察，並包含一個資訊缺口與一個求助或重看時機問題。請不要診斷，也不要把猜測寫成結論。";
}

/** 1001：旅遊研學意義種子 */
export function buildTravelMeaningPrompt(): string {
  return "請一次只問一題，幫我寫出旅遊研學的意義種子句。請依序問：這次真正想完成什麼？希望共同經歷或重新理解什麼？希望帶回哪一項可留下成果？什麼不能犧牲？請不要替我決定去哪裡，也不要推薦必須去的景點。";
}

/** 1004：感受與價值 */
export function buildFeelingTablePrompt(): string {
  return "請一次只問一題，幫我整理旅遊同行的期待與擔心。請依序問：我最期待什麼？我最擔心什麼？此行最值得保留的體驗是什麼？我希望保留的留白或私人界線是什麼？請不要替任何人下結論，也不要把沉默當成同意。";
}

/** 1009：同行者共編 */
export function buildCoauthorPenPrompt(): string {
  return "請幫我整理一份可給同行者修改的一頁草案摘要，並提醒保留五種狀態：確認、待決定、不參與、保持私人、撤回。請不要把沉默或已讀當成同意，也不要替對方決定分享範圍。";
}

/** 0206：餐點觀察提問句 */
export function buildFoodObservePrompt(): string {
  return "請整理這道餐點可能的主要食材、烹調特色，以及一項溫和的飲食觀察。請用簡單中文，這不是醫療或營養診斷。";
}

/** 0604：聽懂身體語言 */
export function buildBodyInterpretPrompt(): string {
  return "請用簡單語言幫我看懂這些數字，給我一個安全、溫和、可執行的下次微調建議。請不要做醫療診斷，也不要用分數評價我。";
}

/** 0607：喚醒 AI Coach */
export function buildKineticCoachPrompt(): string {
  return "請依照我的 55+ 動能指南，幫我整理這週的身體提醒，並給我一個安全、低壓力、可持續的下週微調建議。如果無法讀取資料，請提醒我貼上照片、截圖或一週身體提醒。";
}

/** 0702：一日彩排 */
export function buildDayRehearsalPrompt(fromPlace?: string, toPlace?: string): string {
  const from = fromPlace?.trim() || "住家附近";
  const to = toPlace?.trim() || "想去的地方";
  return `請幫我彩排一個有餘裕的一日生活圈：從「${from}」到「${to}」。請整理出發時間建議、交通方式、停留節奏、休息點、一個備案，以及什麼情況下可以放慢或改期。請用簡單中文，不要把行程塞滿，也不要替我決定一定要去。實際資訊請提醒我向官方確認。`;
}

/** 0707：一日生活圈 */
export function buildUrbanDayCirclePrompt(): string {
  return "請依照我的 55+ 活動參與指南，幫我安排一個有餘裕的一日生活圈。上午不要太早出門，中午附近找個能坐下來的地方，下午安排一個展覽或書店，回程不要太晚，途中保留休息與備案。請用簡單中文，不要把行程塞滿，也不要替我決定。實際交通與開放時間請提醒我向官方確認。地點請用大範圍描述即可。";
}

/** 0108：二問用的自然提問句 */
export function buildSmartFlowAskPrompt(subject?: string): string {
  const base = "這是什麼？請用簡單中文說明。";
  const hint = subject?.trim();
  if (!hint) return base;
  return `${base}（我拍的是：${hint}）`;
}

/** 0105：拍照後請 AI 說明用的提問句 */
export function buildVisionAskPrompt(itemHint?: string): string {
  const base =
    "請用簡單中文告訴我，照片裡這是什麼、有什麼用途或特色。如果不確定，請說明您不確定的部分。";
  const hint = itemHint?.trim();
  if (!hint) return base;
  return `${base}（我拍的是：${hint}）`;
}

/** 0104：請 AI 整理用的提問句（不含敏感資料） */
export function buildOrganizeAskPrompt(task: string): string {
  const t = task.trim();
  if (!t) {
    return "請幫我把下面這件事整理成三個重點，和一個今天可以先做的小步驟。請用簡單中文，不要替我決定，只要整理資訊：";
  }
  return `請幫我把下面這件事整理成三個重點，和一個今天可以先做的小步驟。請用簡單中文，不要替我決定，只要整理資訊：${t}`;
}

export function chapterEntryHref(
  chapterId: string,
  entry: ChapterEntry
): string {
  if (entry.href) return entry.href;
  if (!entry.open) return "/";
  const params = new URLSearchParams({ open: entry.open, from: `chapter${chapterId}` });
  return `/?${params.toString()}`;
}

/** 0102：在暖暖用同一句話試語音 */
export function chapterVoiceTryHref(chapterId: string): string {
  const params = new URLSearchParams({ open: "voice", from: `chapter${chapterId}` });
  return `/?${params.toString()}`;
}

/** 0105：在暖暖開相機拍照辨識 */
export function chapterCameraTryHref(chapterId: string): string {
  const params = new URLSearchParams({ open: "camera", from: `chapter${chapterId}` });
  return `/?${params.toString()}`;
}

/** 0105：在暖暖從相簿選照片 */
export function chapterPhotoTryHref(chapterId: string): string {
  const params = new URLSearchParams({ open: "photo", from: `chapter${chapterId}` });
  return `/?${params.toString()}`;
}

export function practiceWhereLabel(
  where: NonNullable<ChapterOpening["practiceWhere"]>
): string {
  switch (where) {
    case "phone":
      return "請在手機完成";
    case "paper":
      return "本頁／紙本即可完成";
    case "mixed":
      return "暖暖可陪練一部分";
    default:
      return "可在暖暖完成";
  }
}

/** 章節練習 → 光點來源（例：0104 → chapter0104） */
export function chapterSparkSource(chapterId: string): SparkSource {
  return `chapter${chapterId}`;
}

export function chapterSparkHref(chapterId: string): string {
  return `/smart/spark?source=${chapterSparkSource(chapterId)}`;
}

export function isSparkSource(value: string | null | undefined): value is SparkSource {
  if (!value) return false;
  return (
    value === "spark_card" ||
    value === "chapter3" ||
    /^chapter\d{4}$/.test(value) ||
    value === "chapterp4-open"
  );
}

export function sparkFormTitle(source: SparkSource): string {
  if (source === "chapter3") return "Chapter 3 打卡";
  if (source === "chapter0100") return "記下一句話";
  if (/^chapter\d{4}$/.test(source) || source === "chapterp4-open") return "把這句話點成光點";
  return "點亮光點";
}

/** 深連結意圖提示（相機／語音上方顯示） */
export const CHAPTER_INTENT_KEY = "nuannuan_chapter_intent";

export interface ChapterIntentHint {
  from: string;
  chapterId: string;
  label: string;
  tips: string[];
}

/**
 * 從書本進到暖暖時，語音／相機畫面上方的提示。open＝要打開什麼（camera、photo 給拍照的提示，其他給說話的提示）
 */
export function getChapterDeepLinkHint(from: string | null | undefined, open?: string | null): ChapterIntentHint | null {
  if (!from?.startsWith("chapter")) return null;
  const chapterId = from.replace(/^chapter/, "");
  const known: Record<string, { label: string; tips: string[] }> = {
    "0105": {
      label: "萬物皆可問",
      tips: ["拍低風險物品", "請 AI 用簡單中文說明", "牽涉安全請再查證"],
    },
    "0108": {
      label: "一拍、二問、三記下",
      tips: ["一拍：先拍下來", "二問：用自然的話問一句", "三記下：留下最有用的一句"],
    },
    "0502": {
      label: "先暫停，後查證",
      tips: ["先截圖，不點連結", "交給暖暖列出疑點", "不確定就打 165"],
    },
    "0201": {
      label: "數位華爾滋",
      tips: ["一拍：先拍下來", "二問：用自然的話問一句", "三記下：留下最有用的一句"],
    },
    "0202": {
      label: "自然篇｜識花",
      tips: ["拍花朵與葉片", "問：這可能是什麼植物？", "食用／藥用請再查證"],
    },
    "0203": {
      label: "旅行篇｜菜單",
      tips: ["拍清楚一小段菜單", "補上自己的飲食需要", "點餐前向店家確認"],
    },
    "0204": {
      label: "消費篇｜比較",
      tips: ["拍公開標籤即可", "勿拍收據個資", "需要／適合／值得由您判斷"],
    },
    "0205": {
      label: "知識篇｜好奇",
      tips: ["用自己的話問", "請舉一個生活例子", "重要資訊再查可靠來源"],
    },
    "0206": {
      label: "美食篇｜觀察",
      tips: ["拍一道餐點", "請整理可能食材與溫和觀察", "這不是醫療或營養診斷"],
    },
    "0403": {
      label: "數位風土｜飲品",
      tips: ["拍公開包裝或菜單", "請 AI 簡單解釋風味詞", "真正味道由自己感官確認"],
    },
    "0404": {
      label: "市場 Ground Truth",
      tips: ["先拍陌生食材", "請 AI 提出可能名稱", "現場標示／攤商再確認"],
    },
    "0407": {
      label: "雙軌提問",
      tips: ["用一句 55+ 日常開場", "請同時給身體軌與靈魂軌", "涉及醫療請停止推測"],
    },
    "0503": {
      label: "投資邀約查證",
      tips: ["只用模擬邀約練習", "請 AI 只列疑點、不給投資建議", "不加入、不下載、不匯款"],
    },
    "0504": {
      label: "恐懼訊息查證",
      tips: ["先停、不回、不輸入", "打原本電話確認", "不要回撥對方提供的號碼"],
    },
    "0603": {
      label: "一拍｜Ground Truth",
      tips: ["拍跑步機／手錶／健康 App 畫面", "先遮蔽個資", "這只是提醒，不是分數"],
    },
    "0604": {
      label: "二問｜聽懂身體",
      tips: ["可附上照片或截圖", "請給溫和微調建議", "不診斷、不評分"],
    },
    "0607": {
      label: "喚醒 AI Coach",
      tips: ["依 55+ 動能指南回應", "可貼照片或一週提醒", "安全、低壓力微調"],
    },
    "0702": {
      label: "一日彩排",
      tips: ["請彩排有餘裕的一天", "保留休息點與備案", "實際資訊向官方確認"],
    },
    "0707": {
      label: "一日生活圈",
      tips: ["依 55+ 活動參與指南", "不要把行程塞滿", "地點用大範圍即可"],
    },
    "0801": {
      label: "坐回決策主位",
      tips: ["一次只問一題", "分開已知／未知與期待／擔心", "不替您下結論、不推薦商品"],
    },
    "0805": {
      label: "一人董事會",
      tips: ["六帽一次一題", "不投票、不打分", "勿輸入帳號證件或不必要資產資料"],
    },
    "0901": {
      label: "判決句改寫",
      tips: ["一次只問一題", "分開感受／已知／未知", "不診斷、不建議改藥"],
    },
    "0907": {
      label: "可承受微調",
      tips: ["黃黑綠藍一次一題", "非治療、可停止", "不診斷、不替您決定"],
    },
    "0909": {
      label: "健康對話問題",
      tips: ["三十秒開場", "三至五題即可", "不把猜測寫成診斷"],
    },
    "1001": {
      label: "意義種子",
      tips: ["一次只問一題", "不替您決定去哪裡", "不推薦必須去的景點"],
    },
    "1004": {
      label: "感受與價值",
      tips: ["分開回答期待與擔心", "沉默不視為同意", "保留留白與私人界線"],
    },
    "1009": {
      label: "同行者共編",
      tips: ["五種狀態都可保留", "沉默不視為同意", "分享需逐項確認"],
    },
    "1104": {
      label: "故事核心",
      tips: ["一次只問一題", "用自己的語言整理", "不要替您升華或總結人生"],
    },
    "1105": {
      label: "原聲口述",
      tips: ["先說三分鐘", "保留原話與節奏", "含他人聲音需另行同意"],
    },
    "1107": {
      label: "共編不失真",
      tips: ["查紅、問黃、留綠", "最後由本人朗讀核可", "不替任何人同意"],
    },
    "1204": {
      label: "SMART 前後證據",
      tips: ["一次只問一題", "不要評分或排名", "作品與生活證據優先"],
    },
    "1206": {
      label: "成長故事導覽",
      tips: ["一次只問一題", "保留原聲用語", "不要寫成宣傳文案"],
    },
    "1209": {
      label: "OMO 華爾滋",
      tips: ["一件作品、一項成長、一個希望", "備好 Plan B", "不以人數評分"],
    },
  };
  // 沒有專屬提示的章：標題用章名（不要顯示成「書本練習｜書本練習」）；進相機／相簿給拍照的提示，進語音給說話的提示
  const photo = open === "camera" || open === "photo";
  const hit = known[chapterId] ?? {
    label: getChapterOpening(chapterId)?.title ?? "書本練習",
    tips: photo
      ? ["拍清楚一點、光線亮一點", "用自然的話問一句", "記下最有用的一句"]
      : ["用自然的話說一句", "一次問一件事", "記下最有用的一句"],
  };
  return { from, chapterId, ...hit };
}

/** 章節練習預填光點（跨頁帶到 /smart/spark） */
export const CHAPTER_SPARK_SEED_KEY = "nuannuan_spark_seed";

export interface ChapterSparkSeed {
  source: SparkSource;
  action_text: string;
  feeling_text: string;
  chapterId: string;
  chapterTitle: string;
}

export function saveChapterSparkSeed(seed: ChapterSparkSeed): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(CHAPTER_SPARK_SEED_KEY, JSON.stringify(seed));
}

export function consumeChapterSparkSeed(expectedSource?: SparkSource): ChapterSparkSeed | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHAPTER_SPARK_SEED_KEY);
    if (!raw) return null;
    const seed = JSON.parse(raw) as ChapterSparkSeed;
    if (expectedSource && seed.source !== expectedSource) return null;
    sessionStorage.removeItem(CHAPTER_SPARK_SEED_KEY);
    return seed;
  } catch {
    return null;
  }
}

/** @deprecated 請改用 chapterPickKey(id) */
export const PICKED_ENTRY_KEY = chapterPickKey("0100");
