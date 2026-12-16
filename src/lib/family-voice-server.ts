// ────────────────────────────────────────────────
// 家人每日語音留言（只在 API route 和排程用；service role）
// 規則見 family-voice.ts；表和 bucket 見 supabase/add-family-voice-notes.sql
// ────────────────────────────────────────────────

import { createSupabaseAdmin } from "@/lib/supabase/server";
import { toWav, wavRms, wavToM4a } from "@/lib/ai/audio-convert";
import { wavDurationSeconds } from "@/lib/ai/lk888-tts";
import { takeUserAudio, UserUploadError } from "@/lib/ai/user-uploads-server";
import { taipeiDayStartIso } from "@/lib/ask";
import { elderName } from "@/lib/daily-checkin-server";
import { sendPushToUser } from "@/lib/push/send";
import {
  FAMILY_VOICE_BUCKET,
  FAMILY_VOICE_FAMILY_DAYS,
  FAMILY_VOICE_KEEP_DAYS,
  FAMILY_VOICE_MAX_SECONDS,
  FAMILY_VOICE_MIN_SECONDS,
  newVoiceNotePush,
  voiceNoteHeardPush,
  voiceNotePath,
  voiceNoteReplyPush,
  voiceReplyPath,
  type VoiceNote,
} from "@/lib/family-voice";

type Admin = ReturnType<typeof createSupabaseAdmin>;
type PgError = { code?: string; message?: string } | null;

export const VOICE_TABLE = "family_voice_notes";
const SIGN_SECONDS = 3600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const AUDIO_DATA_URL = /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9=._+-]+)*;base64,([A-Za-z0-9+/]+={0,2})$/i;
/** 1 分鐘：webm／opus 約 0.3MB、Safari mp4 約 1MB；base64 再多 1/3 */
export const MAX_AUDIO_CHARS = 3_000_000;
/** 比這更小聲就當作沒錄到聲音 */
const MIN_RMS = 0.003;

export interface VoiceRow {
  id: string;
  elder_id: string;
  author_id: string;
  audio_path: string;
  audio_seconds: number | string;
  created_at: string;
  heard_at: string | null;
  reply_emoji: string | null;
  reply_audio_path: string | null;
  reply_seconds: number | string | null;
  replied_at: string | null;
}

const COLUMNS = "id, elder_id, author_id, audio_path, audio_seconds, created_at, heard_at, reply_emoji, reply_audio_path, reply_seconds, replied_at";

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}

/** 還沒跑 add-family-voice-notes.sql：表不存在 */
export function isMissingTable(e: PgError): boolean {
  return Boolean(e && (e.code === "42P01" || e.code === "PGRST205"));
}

/** 錄音：新方式（直傳暫存區，拿到就刪）或舊方式（data URL） */
export async function readRecording(
  admin: Admin,
  userId: string,
  body: { audioPath?: unknown; audio?: unknown }
): Promise<Buffer | { error: string }> {
  if (typeof body.audioPath === "string" && body.audioPath) {
    try {
      return await takeUserAudio(admin, userId, body.audioPath);
    } catch (e) {
      if (e instanceof UserUploadError) return { error: e.message };
      throw e;
    }
  }
  if (typeof body.audio === "string" && body.audio.length <= MAX_AUDIO_CHARS) {
    const m = body.audio.match(AUDIO_DATA_URL);
    if (m) return Buffer.from(m[1], "base64");
  }
  return { error: "沒收到錄音，請再錄一次" };
}

/** 錄音 → 檢查長度、音量 → m4a；不合格回給長輩看的錯誤 */
export async function prepareClip(raw: Buffer): Promise<{ m4a: Buffer; seconds: number } | { error: string }> {
  let wav: Buffer;
  try {
    wav = await toWav(raw, { maxSeconds: FAMILY_VOICE_MAX_SECONDS });
  } catch (e) {
    console.warn("[family-voice] convert failed:", e instanceof Error ? e.message : e);
    return { error: "錄音讀不出來，請再錄一次" };
  }
  const seconds = wavDurationSeconds(wav);
  if (seconds < FAMILY_VOICE_MIN_SECONDS) return { error: "錄音太短了，說完一句話再送出" };
  if (wavRms(wav) < MIN_RMS) return { error: "錄音裡聽不到聲音，請靠近手機再錄一次" };
  return { m4a: await wavToM4a(wav), seconds: Math.min(seconds, FAMILY_VOICE_MAX_SECONDS) };
}

/** 登入的人是這位長輩「已接受」的家人：回長輩幫他取的稱呼；不是回 null */
export async function familyLinkName(admin: Admin, elderId: string, familyId: string): Promise<string | null> {
  const { data, error } = await admin
    .from("family_links")
    .select("family_name")
    .eq("owner_id", elderId)
    .eq("family_user_id", familyId)
    .eq("status", "accepted")
    .limit(1);
  if (error) throw new Error(`family link read failed: ${error.message}`);
  const row = (data ?? [])[0] as { family_name: string | null } | undefined;
  return row ? row.family_name?.trim() || "家人" : null;
}

/** 長輩看到的家人名字：邀請時取的稱呼；連結被刪了就用對方的名字 */
async function authorLabels(admin: Admin, elderId: string, authorIds: string[]): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  if (authorIds.length === 0) return labels;
  const { data: links } = await admin
    .from("family_links")
    .select("family_user_id, family_name")
    .eq("owner_id", elderId)
    .in("family_user_id", authorIds);
  for (const l of (links ?? []) as { family_user_id: string; family_name: string | null }[]) {
    if (l.family_name?.trim()) labels.set(l.family_user_id, l.family_name.trim());
  }
  const missing = authorIds.filter((id) => !labels.has(id));
  if (missing.length > 0) {
    const { data: profiles } = await admin.from("profiles").select("id, display_name").in("id", missing);
    for (const p of (profiles ?? []) as { id: string; display_name: string | null }[]) {
      labels.set(p.id, p.display_name?.trim() || "家人");
    }
  }
  return labels;
}

async function signPaths(admin: Admin, paths: string[]): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  if (paths.length === 0) return signed;
  const { data, error } = await admin.storage.from(FAMILY_VOICE_BUCKET).createSignedUrls(paths, SIGN_SECONDS);
  if (error) {
    console.warn("[family-voice] sign failed:", error.message);
    return signed;
  }
  for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl);
  return signed;
}

async function toNotes(admin: Admin, rows: VoiceRow[], who: (row: VoiceRow) => string): Promise<VoiceNote[]> {
  const paths = rows.flatMap((r) => [r.audio_path, ...(r.reply_audio_path ? [r.reply_audio_path] : [])]);
  const signed = await signPaths(admin, paths);
  return rows.map((r) => ({
    id: r.id,
    who: who(r),
    audioUrl: signed.get(r.audio_path) ?? null,
    seconds: Number(r.audio_seconds),
    createdAt: r.created_at,
    heardAt: r.heard_at,
    replyEmoji: r.reply_emoji,
    replyAudioUrl: r.reply_audio_path ? signed.get(r.reply_audio_path) ?? null : null,
    replySeconds: r.reply_seconds == null ? null : Number(r.reply_seconds),
    repliedAt: r.replied_at,
  }));
}

function since(days: number): string {
  return new Date(Date.now() - days * 24 * 3600_000).toISOString();
}

/** 長輩：家人錄給我的（留著的 30 天內），新的在前 */
export async function listForElder(admin: Admin, elderId: string): Promise<VoiceNote[] | { missing: true }> {
  const { data, error } = await admin
    .from(VOICE_TABLE)
    .select(COLUMNS)
    .eq("elder_id", elderId)
    .gte("created_at", since(FAMILY_VOICE_KEEP_DAYS))
    .order("created_at", { ascending: false })
    .limit(100);
  if (isMissingTable(error)) return { missing: true };
  if (error) throw new Error(`voice notes read failed: ${error.message}`);
  const rows = (data ?? []) as VoiceRow[];
  const labels = await authorLabels(admin, elderId, [...new Set(rows.map((r) => r.author_id))]);
  return toNotes(admin, rows, (r) => labels.get(r.author_id) ?? "家人");
}

/** 長輩：一則（回覆、聽過之後給畫面換新的；只簽這一則的網址） */
export async function noteForElder(admin: Admin, elderId: string, noteId: string): Promise<VoiceNote | null> {
  const row = await loadElderNote(admin, elderId, noteId);
  if (!row) return null;
  const labels = await authorLabels(admin, elderId, [row.author_id]);
  const [note] = await toNotes(admin, [row], (r) => labels.get(r.author_id) ?? "家人");
  return note;
}

/** 家人：今天錄給這位長輩幾則（送出前先擋，不用轉檔） */
export async function countToday(admin: Admin, elderId: string, authorId: string): Promise<number | { missing: true }> {
  const { count, error } = await admin
    .from(VOICE_TABLE)
    .select("id", { count: "exact", head: true })
    .eq("elder_id", elderId)
    .eq("author_id", authorId)
    .gte("created_at", taipeiDayStartIso());
  if (isMissingTable(error)) return { missing: true };
  if (error) throw new Error(`voice count failed: ${error.message}`);
  return count ?? 0;
}

/** 家人：我最近錄給這位長輩的，和今天錄了幾則 */
export async function listForFamily(
  admin: Admin,
  elderId: string,
  authorId: string
): Promise<{ notes: VoiceNote[]; today: number } | { missing: true }> {
  const { data, error } = await admin
    .from(VOICE_TABLE)
    .select(COLUMNS)
    .eq("elder_id", elderId)
    .eq("author_id", authorId)
    .gte("created_at", since(FAMILY_VOICE_FAMILY_DAYS))
    .order("created_at", { ascending: false })
    .limit(30);
  if (isMissingTable(error)) return { missing: true };
  if (error) throw new Error(`voice notes read failed: ${error.message}`);
  const rows = (data ?? []) as VoiceRow[];
  const dayStart = taipeiDayStartIso();
  const name = await elderName(admin, elderId);
  return {
    notes: await toNotes(admin, rows, () => name),
    today: rows.filter((r) => r.created_at >= dayStart).length,
  };
}

/**
 * 存一則（先存再數：同時送出好幾則也不會超過每天上限）。超過上限回 null（檔案和這一列都收掉）
 */
export async function addVoiceNote(
  admin: Admin,
  opts: { elderId: string; authorId: string; clip: { m4a: Buffer; seconds: number }; dailyLimit: number }
): Promise<string | null> {
  const id = crypto.randomUUID();
  const path = voiceNotePath(opts.elderId, id);
  const bucket = admin.storage.from(FAMILY_VOICE_BUCKET);
  const { error: upErr } = await bucket.upload(path, opts.clip.m4a, { contentType: "audio/mp4", cacheControl: "3600" });
  if (upErr) throw new Error(`voice upload failed: ${upErr.message}`);
  const { error } = await admin.from(VOICE_TABLE).insert({
    id,
    elder_id: opts.elderId,
    author_id: opts.authorId,
    audio_path: path,
    audio_seconds: Number(opts.clip.seconds.toFixed(2)),
  });
  if (error) {
    await bucket.remove([path]);
    throw new Error(`voice insert failed: ${error.message}`);
  }
  const { data: today, error: countErr } = await admin
    .from(VOICE_TABLE)
    .select("id")
    .eq("elder_id", opts.elderId)
    .eq("author_id", opts.authorId)
    .gte("created_at", taipeiDayStartIso())
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (countErr) throw new Error(`voice count failed: ${countErr.message}`);
  const kept = ((today ?? []) as { id: string }[]).slice(0, opts.dailyLimit).map((r) => r.id);
  if (kept.includes(id)) return id;
  await admin.from(VOICE_TABLE).delete().eq("id", id);
  await bucket.remove([path]);
  return null;
}

export async function loadElderNote(admin: Admin, elderId: string, noteId: string): Promise<VoiceRow | null> {
  const { data, error } = await admin.from(VOICE_TABLE).select(COLUMNS).eq("id", noteId).eq("elder_id", elderId).maybeSingle();
  if (error) throw new Error(`voice note read failed: ${error.message}`);
  return (data as VoiceRow | null) ?? null;
}

/** 長輩第一次聽：記下時間，第一次才推播給錄的人。回 true＝這次是第一次 */
export async function markHeard(admin: Admin, row: VoiceRow): Promise<boolean> {
  const heardAt = new Date().toISOString();
  const { data, error } = await admin
    .from(VOICE_TABLE)
    .update({ heard_at: heardAt })
    .eq("id", row.id)
    .is("heard_at", null)
    .select("id");
  if (error) throw new Error(`voice heard failed: ${error.message}`);
  return ((data ?? []) as unknown[]).length > 0;
}

/** 回愛心（只記一次）。回 true＝這次才記 */
export async function replyEmoji(admin: Admin, row: VoiceRow, emoji: string): Promise<boolean> {
  const now = new Date().toISOString();
  // 回覆了一定是聽過了：還沒記就補記（條件更新，不會蓋掉先記的時間）
  if (!row.heard_at) await markHeard(admin, row);
  const { data, error } = await admin
    .from(VOICE_TABLE)
    .update({ reply_emoji: emoji, replied_at: now })
    .eq("id", row.id)
    .is("reply_emoji", null)
    .select("id");
  if (error) throw new Error(`voice reply failed: ${error.message}`);
  return ((data ?? []) as unknown[]).length > 0;
}

/**
 * 錄一句回去（只能一次）。回 false＝已經回過了（或這則剛被刪了）
 * 先傳檔、再佔位（條件更新）：中途斷掉頂多留一個沒人用的檔，不會讓長輩再也回不了；
 * 同時送兩次各傳各的檔名，佔不到的把自己的檔刪掉
 */
export async function replyVoice(admin: Admin, row: VoiceRow, clip: { m4a: Buffer; seconds: number }): Promise<boolean> {
  const path = voiceReplyPath(row.elder_id, row.id, crypto.randomUUID().slice(0, 8));
  const bucket = admin.storage.from(FAMILY_VOICE_BUCKET);
  const { error: upErr } = await bucket.upload(path, clip.m4a, { contentType: "audio/mp4", cacheControl: "3600" });
  if (upErr) throw new Error(`voice reply upload failed: ${upErr.message}`);
  if (!row.heard_at) await markHeard(admin, row).catch(() => false);
  const { data, error } = await admin
    .from(VOICE_TABLE)
    .update({ reply_audio_path: path, reply_seconds: Number(clip.seconds.toFixed(2)), replied_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("reply_audio_path", null)
    .select("id");
  if (error || ((data ?? []) as unknown[]).length === 0) {
    await bucket.remove([path]);
    if (error) throw new Error(`voice reply failed: ${error.message}`);
    return false;
  }
  return true;
}

/** 刪一則（長輩自己刪）：檔案和這一列 */
export async function deleteVoiceNote(admin: Admin, row: VoiceRow): Promise<void> {
  const { error } = await admin.from(VOICE_TABLE).delete().eq("id", row.id);
  if (error) throw new Error(`voice delete failed: ${error.message}`);
  const paths = [row.audio_path, ...(row.reply_audio_path ? [row.reply_audio_path] : [])];
  const { error: rmErr } = await admin.storage.from(FAMILY_VOICE_BUCKET).remove(paths);
  if (rmErr) console.warn("[family-voice] remove files:", rmErr.message);
}

/** 推播給長輩：家人錄了一句話（失敗只記 log） */
export async function notifyElderNewNote(elderId: string, noteId: string, familyName: string): Promise<void> {
  const msg = newVoiceNotePush({ familyName });
  // 每則自己的 tag：兩位家人都錄了，兩則通知都留著
  await sendPushToUser(elderId, { ...msg, url: "/?open=voice-notes", tag: `family-voice-${noteId}` }).catch((e) =>
    console.warn("[family-voice] push elder:", e)
  );
}

/** 推播給錄的人：長輩聽了／回了（還是長輩的家人才發；失敗只記 log） */
export async function notifyAuthor(
  admin: Admin,
  row: VoiceRow,
  what: { heardAt: string } | { reply: "emoji" | "voice" }
): Promise<void> {
  try {
    if ((await familyLinkName(admin, row.elder_id, row.author_id)) === null) return;
    const name = await elderName(admin, row.elder_id);
    const msg = "heardAt" in what
      ? voiceNoteHeardPush({ elderName: name, heardAt: what.heardAt })
      : voiceNoteReplyPush({ elderName: name, kind: what.reply });
    // 同一則用同一個 tag：回覆會蓋掉「聽了」那則通知
    await sendPushToUser(row.author_id, { ...msg, url: "/?open=caregiver", tag: `family-voice-${row.id}` });
  } catch (e) {
    console.warn("[family-voice] push author:", e);
  }
}

/** 超過 30 天的留言連檔案一起刪（每天的清理排程）；還沒跑 SQL 就回 0 */
export async function cleanupOldVoiceNotes(admin: Admin, budgetMs = 8_000): Promise<number> {
  const deadline = Date.now() + budgetMs;
  const cutoff = since(FAMILY_VOICE_KEEP_DAYS);
  let removed = 0;
  while (Date.now() < deadline) {
    const { data, error } = await admin
      .from(VOICE_TABLE)
      .select("id, audio_path, reply_audio_path")
      .lt("created_at", cutoff)
      .limit(200);
    if (isMissingTable(error)) return removed;
    if (error) throw new Error(`voice cleanup read failed: ${error.message}`);
    const rows = (data ?? []) as { id: string; audio_path: string; reply_audio_path: string | null }[];
    if (rows.length === 0) break;
    const paths = rows.flatMap((r) => [r.audio_path, ...(r.reply_audio_path ? [r.reply_audio_path] : [])]);
    const { error: rmErr } = await admin.storage.from(FAMILY_VOICE_BUCKET).remove(paths);
    if (rmErr) throw new Error(`voice cleanup remove failed: ${rmErr.message}`);
    const { error: delErr } = await admin.from(VOICE_TABLE).delete().in("id", rows.map((r) => r.id));
    if (delErr) throw new Error(`voice cleanup delete failed: ${delErr.message}`);
    removed += rows.length;
    if (rows.length < 200) break;
  }
  return removed;
}
