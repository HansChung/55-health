export interface Meal {
  name: string;
  time: string;
  items: string;
  cal: number;
  protein?: number;
  carb?: number;
  fat?: number;
  color: string;
  photo: string;        // emoji（fallback）
  photoUrl?: string | null; // 真實照片 URL
  logged: boolean;
  emoji?: string;
  mealType?: MealType;
}

export interface FoodItem {
  name: string;
  amount: string;
  cal: number;
  color: string;
  emoji: string;
}

export interface FoodResult {
  cal: number;
  protein: number;
  carb: number;
  fat: number;
  items: FoodItem[];
  tip?: string;  // Gemini 給的健康提醒
}

export interface TranscriptMessage {
  role: "user" | "ai";
  text: string;
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
/** 底部分頁：首頁（生活羅盤）／飲食（今天的飲食＋這週日記）／我的。「問暖暖」和拍照是按鈕，不是分頁 */
export type Tab = "home" | "diet" | "profile";
export type Modal = "camera" | "result" | "voice" | "suggestion" | "login" | null;
export type Subpage = "chronic" | "family" | "notif" | "exercise" | "font" | "edit-profile" | "health-metrics" | "prescription" | "weekly-report" | "alerts-center" | "achievements" | "smart" | "blueprint" | "iot" | "caregiver" | "travel-video" | "study-tours" | "study-passport" | "photo-ask" | "ask" | "stories" | "scam-check" | "clinic" | "brain" | "business-card" | "weather" | "emergency-card" | "birthdays" | "travel-map" | "greeting-card" | "voice-notes" | "deals" | null;
export type MascotMood = "happy" | "thinking" | "sleeping" | "excited";
export type FontScale = "base" | "lg";
export type VoiceTone = "warm" | "strict" | "grandchild";
