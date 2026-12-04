// ────────────────────────────────────────────────
// KU0101〈風起時，讓風成為前進力〉的啟航句（紙本 p.32–33）
// 讀者想起一項自己曾經學會的科技，寫成一句：「我曾經學會＿＿＿，AI 也可以從一步開始。」
// 句子只存在這支手機（localStorage），可以回去改；不上傳
// ────────────────────────────────────────────────

export const LAUNCH_SKILL_MAX = 20;
export const LAUNCH_STORAGE_KEY = "nuannuan_chapter0101_launch";

/** 讀者寫的那一項科技：一行、去掉頭尾空白和多打的句號、最多 20 字 */
export function normalizeLaunchSkill(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.normalize("NFC").replace(/\s+/g, " ").trim().replace(/^我曾經學會/, "").replace(/[，。,.！!、\s]+$/u, "").trim();
  return [...s].slice(0, LAUNCH_SKILL_MAX).join("");
}

/** 完成句；還沒寫就用空格示意 */
export function launchSentence(skill: string): string {
  const s = normalizeLaunchSkill(skill);
  return `我曾經學會${s || "＿＿＿＿"}，AI 也可以從一步開始。`;
}

export interface LaunchDraft {
  skill: string;
  /** 按過「完成」；回去改時變回 false */
  done: boolean;
}

export function readLaunchDraft(raw: string | null): LaunchDraft {
  try {
    const d = JSON.parse(raw ?? "") as Partial<LaunchDraft>;
    return { skill: normalizeLaunchSkill(d.skill), done: d.done === true && Boolean(normalizeLaunchSkill(d.skill)) };
  } catch {
    return { skill: "", done: false };
  }
}

/** 暖暖導讀（可聽、可讀用同一段；工程稿 V1.7 第八節的文案） */
export const LAUNCH_GUIDE = [
  "想一想，有沒有一項科技，您一開始也不熟，現在卻用得很自在？",
  "也許是用手機拍照，或跟家人視訊。那一次是怎麼學會的？",
  "今天也可以照自己的步調，先試一件事。請把那次經驗寫成自己的啟航句。",
];

/** 不知道寫什麼時可以點的例子（都是長輩常見、低風險的日常科技） */
export const LAUNCH_EXAMPLES = ["跟家人視訊", "用手機拍照", "用 LINE 傳照片", "用手機掃 QR Code", "用悠遊卡搭捷運"];
