// ────────────────────────────────────────────────
// 家人每日語音留言（前後端共用，純函式）
// 家人在「家人狀況」錄一句話給長輩（≤60 秒，每人每天幾則看「方案與次數」的 family_voice_daily）
// → 推播給長輩 → 長輩首頁出現「○○錄了一句話給你」，按一下就聽
// → 長輩可以回一個愛心、錄一句回去（各一次）；家人看得到「聽過了」和回覆
// 錄音留 30 天
// ────────────────────────────────────────────────

import { taipeiClock, taipeiDay } from "./daily-checkin";

export const FAMILY_VOICE_MAX_SECONDS = 60;
export const FAMILY_VOICE_MIN_SECONDS = 1;
/** 錄音留幾天（每天的清理排程刪掉更舊的） */
export const FAMILY_VOICE_KEEP_DAYS = 30;
/** 家人那邊列出自己最近幾天錄的 */
export const FAMILY_VOICE_FAMILY_DAYS = 7;
/** 長輩首頁只提醒最近幾天還沒聽的（更舊的在「家人的話」裡） */
export const FAMILY_VOICE_HOME_DAYS = 3;
/** 長輩能回的表情：一顆愛心就好，長輩不用選 */
export const FAMILY_VOICE_REPLY_EMOJI = "❤️";

export interface VoiceNote {
  id: string;
  /** 長輩看到的：長輩邀請時幫家人取的稱呼；家人看到的：長輩的名字 */
  who: string;
  /** 簽名網址（1 小時）；檔案不見了是 null */
  audioUrl: string | null;
  seconds: number;
  createdAt: string;
  heardAt: string | null;
  replyEmoji: string | null;
  replyAudioUrl: string | null;
  replySeconds: number | null;
  repliedAt: string | null;
}

/** 家人那邊：自己錄給這位長輩的 */
export interface FamilyVoiceView {
  notes: VoiceNote[];
  /** 今天已經錄了幾則／一天最多幾則 */
  today: number;
  limit: number;
}

export const FAMILY_VOICE_BUCKET = "family-voice";

export function voiceNotePath(elderId: string, noteId: string): string {
  return `${elderId}/${noteId}.m4a`;
}

/** 長輩錄回去的：每次送出一個新檔名（先傳檔再佔位，同時送兩次不會互相蓋掉） */
export function voiceReplyPath(elderId: string, noteId: string, attempt: string): string {
  return `${elderId}/${noteId}-reply-${attempt}.m4a`;
}

/**
 * 聽過、回覆後伺服器回來的新資料：錄音網址沿用畫面上的（每次都重新簽，換掉的話正在播的聲音會被打斷）
 */
export function mergeNote(old: VoiceNote, next: VoiceNote): VoiceNote {
  return {
    ...next,
    audioUrl: old.audioUrl ?? next.audioUrl,
    replyAudioUrl: next.replyAudioUrl && old.replyAudioUrl ? old.replyAudioUrl : next.replyAudioUrl,
  };
}

/** 首頁要提醒的：最近幾天、還沒聽的，新的在前 */
export function homeVoiceNotes(notes: VoiceNote[], now: Date = new Date()): VoiceNote[] {
  const since = now.getTime() - FAMILY_VOICE_HOME_DAYS * 24 * 3600_000;
  return notes
    .filter((n) => !n.heardAt && n.audioUrl && new Date(n.createdAt).getTime() >= since)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 「今天 9:12」「昨天 20:01」「12/13 8:00」（台北時間） */
export function noteTimeLabel(iso: string, now: Date = new Date()): string {
  const day = taipeiDay(new Date(iso));
  const today = taipeiDay(now);
  const yesterday = taipeiDay(new Date(now.getTime() - 24 * 3600_000));
  const clock = taipeiClock(iso);
  if (day === today) return `今天 ${clock}`;
  if (day === yesterday) return `昨天 ${clock}`;
  return `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))} ${clock}`;
}

/** 秒數給人看：「12 秒」「1 分 5 秒」 */
export function secondsLabel(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  return s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分${s % 60 ? ` ${s % 60} 秒` : ""}`;
}

/** 家人那邊每則的狀態 */
export function familyNoteStatus(note: VoiceNote, now: Date = new Date()): string {
  if (!note.heardAt) return "還沒聽";
  return `${note.who}${noteTimeLabel(note.heardAt, now)} 聽過了`;
}

function nameOr(name: string, fallback: string): string {
  return name.trim() || fallback;
}

/** 推播給長輩：家人錄了一句話 */
export function newVoiceNotePush(opts: { familyName: string }): { title: string; body: string } {
  const who = nameOr(opts.familyName, "家人");
  return { title: `💌 ${who}錄了一句話給你`, body: "打開暖暖，在首頁按一下就聽得到" };
}

/** 推播給家人：長輩聽了（只發一次） */
export function voiceNoteHeardPush(opts: { elderName: string; heardAt: string }): { title: string; body: string } {
  const who = nameOr(opts.elderName, "長輩");
  return { title: `👂 ${who}聽了你的語音留言`, body: `${taipeiClock(opts.heardAt)} 聽的，明天再錄一句吧` };
}

/** 推播給家人：長輩回覆了 */
export function voiceNoteReplyPush(opts: { elderName: string; kind: "emoji" | "voice" }): { title: string; body: string } {
  const who = nameOr(opts.elderName, "長輩");
  return opts.kind === "emoji"
    ? { title: `${FAMILY_VOICE_REPLY_EMOJI} ${who}回了你一個愛心`, body: "聽了你的話很開心" }
    : { title: `🎙️ ${who}錄了一句話回你`, body: "打開暖暖的「家人狀況」就聽得到" };
}
