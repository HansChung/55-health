/**
 * 多張照片遊記影片 — 伺服器端製作流程（每次畫面輪詢做一段，不會超過 60 秒）：
 *   1. 配音：每張照片那一句話同時送去 AI 配音（邁笙 doubao-seed-tts-3.0），音檔存 Storage
 *   2. 片段：一張一張做成「慢慢移動＋字幕」的小片段（時間夠就連做好幾張），存 Storage
 *   3. 合成：片段直接接起來＋口白依序疊上 → video.mp4，推播通知
 * 同一支遊記同時只讓一個請求處理（lease_until 租約）；每一步做完就存進度，中斷了下次接著做
 */

import { VideoProviderError } from "./lk888-video";
import { access } from "node:fs/promises";
import path from "node:path";
import { createSupabaseAdmin } from "../supabase/server";
import { trackAiUsage } from "./usage-tracker";
import { CLONE_TTS_MODEL, synthesizeNarration, ttsModel } from "./lk888-tts";
import { claimOrAwaitFirstUse, markVoiceActivated, releaseFirstUse, resolveSpeaker } from "./voice-clone-server";
import { ComposeBudgetError, fetchSubtitleFont } from "./video-compose";
import { MIN_CLIP_BUDGET_MS, clipBudgetNeededMs, muxMontage, renderMontageClip } from "./montage-compose";
import { isPublicHttpsUrl } from "./travel-video-webhook";
import {
  TRAVEL_VIDEO_BUCKET,
  finishRow,
  notifyOwner,
  reloadRow,
  type TravelVideoRow,
} from "./travel-video-server";
import {
  DEFAULT_NARRATION_ACCENT,
  NARRATION_ACCENT_IDS,
  NARRATION_VOICE_CHOICES,
  isMontageMusicId,
  isTravelVideoPending,
  montageMusicFile,
  montageStage,
  type MontageState,
  type NarrationAccentId,
  type NarrationVoiceChoice,
} from "../travel-video";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export const MONTAGE_ENDPOINT = "/api/ai/travel-video/montage";
/** 遊記都在自己伺服器做，通常 1～3 分鐘；超過這個時間還沒好就放棄（不扣次數） */
export const MONTAGE_STALE_MS = 30 * 60 * 1000;
/** 同一步連續失敗幾次就放棄 */
export const MONTAGE_MAX_ATTEMPTS = 5;
/** 字型抓不到時，第幾次重試起改成不上字幕（至少把影片交出去） */
const NO_SUBTITLE_AFTER_ATTEMPTS = 3;
/** 租約：比一次處理的時間長一點，處理到一半當掉的話過期後別人可以接手 */
const LEASE_MS = 70_000;

/** 背景接力一棒做比較久（4 分鐘）：租約也要跟著拉長，不然做到一半畫面輪詢會搶去重做同一段 */
export function leaseMsFor(budgetMs: number): number {
  return Math.max(LEASE_MS, budgetMs + 25_000);
}
/** 一次處理的工作時間（route maxDuration 60 秒，留時間上傳、寫 DB） */
const WORK_BUDGET_MS = 45_000;
/** 合成＋上傳至少要留這麼多時間，不夠就下次輪詢再合成 */
const FINAL_MIN_MS = 10_000;
const FONT_TIMEOUT_MS = 8_000;

export function montagePhotoPath(userId: string, videoId: string, index: number): string {
  return `${userId}/${videoId}/photo-${index}.jpg`;
}
// 每次重做使用不同檔名。舊工作的清理或延遲上傳不能覆蓋新片，也不會讀到 CDN 的舊檔。
type MontageFiles = Pick<TravelVideoRow, "user_id" | "id" | "montage">;

function filePrefix(row: MontageFiles) {
  const generation = (row.montage?.retry_count ?? 0) + (row.montage?.revoice_count ?? 0);
  return `${row.user_id}/${row.id}/${generation ? `r${generation}-` : ""}`;
}

export function montageAudioPath(row: MontageFiles, index: number): string {
  return `${filePrefix(row)}line-${index}.wav`;
}
export function montageClipPath(row: MontageFiles, index: number): string {
  return `${filePrefix(row)}clip-${index}.mp4`;
}
export function montageVideoPath(row: MontageFiles): string {
  return `${filePrefix(row)}video.mp4`;
}

/** 做好之後就用不到的中間檔（配音、片段） */
export function montageIntermediatePaths(row: MontageFiles, count: number): string[] {
  return Array.from({ length: count }, (_, i) => [montageAudioPath(row, i), montageClipPath(row, i)]).flat();
}

/** 刪除遊記時要清掉的全部檔案 */
export function montageAllPaths(row: Pick<TravelVideoRow, "user_id" | "id" | "montage">): string[] {
  const count = row.montage?.photos.length ?? 0;
  return [
    ...(row.montage?.photos.map((p) => p.path) ?? []),
    ...Array.from({ length: 1 + (row.montage?.retry_count ?? 0) + (row.montage?.revoice_count ?? 0) }, (_, i) => {
      const generation = { ...row, montage: row.montage && { ...row.montage, retry_count: i, revoice_count: 0 } };
      return [...montageIntermediatePaths(generation, count), montageVideoPath(generation)];
    }).flat(),
  ];
}

/** 背景接力的端點（/api/cron/* 不受 rate limit，用 CRON_SECRET 驗證） */
export const MONTAGE_STEP_PATH = "/api/cron/montage-step";

/**
 * 背景接力網址：優先用正式網址（NEXT_PUBLIC_APP_URL），沒有才用這次請求的網址。
 * 沒設 CRON_SECRET 就不接力（只靠畫面輪詢推進）
 */
export function montageContinueUrl(
  env: Record<string, string | undefined>,
  requestOrigin?: string | null
): string | null {
  if (!env.CRON_SECRET) return null;
  const app = env.NEXT_PUBLIC_APP_URL;
  const base = app && isPublicHttpsUrl(app) ? app : requestOrigin;
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}${MONTAGE_STEP_PATH}`;
}

/** 上一步失敗過：接力前先等一下再試（避免服務短暫忙線時連續失敗 5 次就放棄） */
export function montageRetryDelayMs(attempts: number): number {
  return Math.min(12_000, Math.max(0, attempts) * 4_000);
}

/** 叫下一棒：對方收到就馬上回 202，在它自己的函式裡做下一段 */
export async function scheduleContinuation(videoId: string, origin: string | null | undefined): Promise<void> {
  const url = montageContinueUrl(process.env, origin);
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.CRON_SECRET}`, "Content-Type": "application/json" },
      body: JSON.stringify({ id: videoId }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) console.warn(`[montage] continuation HTTP ${res.status}`);
  } catch (e) {
    console.warn("[montage] continuation failed:", e);
  }
}

function voiceOf(row: TravelVideoRow): NarrationVoiceChoice {
  const v = row.narration_voice as NarrationVoiceChoice | null | undefined;
  return v && NARRATION_VOICE_CHOICES.includes(v) ? v : "female";
}

function accentOf(row: TravelVideoRow): NarrationAccentId {
  const a = row.narration_accent as NarrationAccentId | null | undefined;
  return a && NARRATION_ACCENT_IDS.includes(a) ? a : DEFAULT_NARRATION_ACCENT;
}

/** 重試也沒用的錯誤（例如選的「我的聲音」被刪掉、過期）→ 直接失敗，不扣次數 */
class MontageFatalError extends Error {}

/** 搶租約：沒人在處理（或上一個處理者逾時）才拿得到 */
export async function acquireLease(admin: Admin, row: TravelVideoRow, leaseMs = LEASE_MS): Promise<TravelVideoRow | null> {
  const now = new Date();
  const { data, error } = await admin
    .from("travel_videos")
    .update({
      lease_until: new Date(now.getTime() + leaseMs).toISOString(),
      status: "running",
      updated_at: now.toISOString(),
    })
    .eq("id", row.id)
    .in("status", ["queued", "running"])
    .is("deleted_at", null)
    .or(`lease_until.is.null,lease_until.lt.${now.toISOString()}`)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[montage] lease failed:", error);
    return null;
  }
  return (data as TravelVideoRow | null) ?? null;
}

/**
 * 時間不夠、這一步先停：只放掉租約。
 * 進度（做好的片段）每做完一段就存了——這裡不能再寫一次 state，不然會用這一步開始時的舊進度蓋掉剛做好的片段
 */
export async function releaseLease(admin: Admin, row: TravelVideoRow): Promise<TravelVideoRow> {
  const { data, error } = await admin
    .from("travel_videos")
    .update({ lease_until: null, updated_at: new Date().toISOString() })
    .eq("lease_until", row.lease_until!)
    .eq("id", row.id)
    .in("status", ["queued", "running"])
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`release lease failed: ${error.message}`);
  return (data as TravelVideoRow | null) ?? row;
}

async function saveState(
  admin: Admin,
  row: TravelVideoRow,
  state: MontageState,
  extra: Partial<TravelVideoRow> = {}
): Promise<TravelVideoRow> {
  const patch = { montage: state, updated_at: new Date().toISOString(), ...extra };
  const { error } = await admin.from("travel_videos").update(patch).eq("id", row.id)
    .eq("lease_until", row.lease_until!).in("status", ["queued", "running"]).select("id").single();
  if (error) throw new Error(`save montage state failed: ${error.message}`);
  return { ...row, ...patch } as TravelVideoRow;
}

export async function download(admin: Admin, storagePath: string): Promise<Buffer> {
  const { data, error } = await admin.storage.from(TRAVEL_VIDEO_BUCKET).download(storagePath);
  if (error || !data) throw new Error(`download ${storagePath} failed: ${error?.message ?? "missing"}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function upload(admin: Admin, storagePath: string, body: Buffer, contentType: string, cache = false) {
  const { error } = await admin.storage
    .from(TRAVEL_VIDEO_BUCKET)
    .upload(storagePath, body, { contentType, upsert: true, ...(cache ? { cacheControl: "31536000" } : {}) });
  if (error) throw new Error(`upload ${storagePath} failed: ${error.message}`);
}

/**
 * 1. 配音：還沒配的句子同時送出；成功的先存起來，有失敗就丟錯（下次只補失敗的）。
 * 「我的聲音」還沒啟用時先只配第一句（平台第一次合成收啟用費，不能同時送好幾句），成功後其餘再一起送
 */
async function runTts(admin: Admin, row: TravelVideoRow, state: MontageState): Promise<MontageState> {
  const voice = voiceOf(row);
  const accent = accentOf(row);
  // 建立遊記時已檢查過方案，背景配音不再擋（避免做到一半因方案到期失敗）
  const resolved = await resolveSpeaker(admin, {
    userId: row.user_id,
    voice,
    accent,
    checkTier: false,
    cloneId: state.voice_clone_id ?? null,
  });
  if (!resolved.ok) throw new MontageFatalError(`voice unavailable: ${resolved.error}`);
  const { speaker } = resolved;
  const service = speaker.kind === "clone" ? "minimax_tts" : "gemini_tts";

  type Line = { p: MontageState["photos"][number]; i: number };
  const synthOne = async ({ p, i }: Line) => {
    const tts = await synthesizeNarration(p.line, speaker);
    const audioPath = montageAudioPath(row, i);
    await upload(admin, audioPath, tts.audio, "audio/wav");
    await trackAiUsage({
      userId: row.user_id,
      service,
      model: tts.model,
      endpoint: MONTAGE_ENDPOINT,
      success: true,
      metadata: {
        provider: "lk888",
        video_id: row.id,
        voice,
        accent: speaker.kind === "preset" ? accent : null,
        ...(resolved.cloneId ? { voice_clone_id: resolved.cloneId } : {}),
        chars: [...p.line].length,
        seconds: Number(tts.seconds.toFixed(2)),
        task_id: tts.taskId,
        platform_cost: tts.platformCost,
      },
    });
    return { i, audioPath, seconds: tts.seconds };
  };

  let todo: Line[] = state.photos.map((p, i) => ({ p, i })).filter(({ p }) => !p.audio_path);
  let results: PromiseSettledResult<Awaited<ReturnType<typeof synthOne>>>[] = [];
  const firstUse =
    resolved.cloneId && !resolved.activated && todo.length > 0
      ? await claimOrAwaitFirstUse(admin, resolved.cloneId)
      : null;
  // 別的請求正在做第一次配音（例如同時在試聽），等了還沒好 → 這次先不做，下次再接著做
  if (firstUse === "busy") throw new ComposeBudgetError();
  if (resolved.cloneId && firstUse === "claimed") {
    // 這次只配第一句（第一次比較慢），其餘下一輪再一起送，免得超過 60 秒
    results = await Promise.allSettled([synthOne(todo[0])]);
    if (results[0].status === "fulfilled") await markVoiceActivated(admin, resolved.cloneId);
    else await releaseFirstUse(admin, resolved.cloneId);
    todo = [];
  }
  results = results.concat(await Promise.allSettled(todo.map(synthOne)));

  const next: MontageState = { ...state, photos: state.photos.map((p) => ({ ...p })) };
  const errors: string[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      next.photos[r.value.i].audio_path = r.value.audioPath;
      next.photos[r.value.i].narration_seconds = Number(r.value.seconds.toFixed(2));
    } else {
      const msg = r.reason instanceof Error ? r.reason.message : String(r.reason);
      errors.push(msg);
      await trackAiUsage({
        userId: row.user_id,
        service,
        model: speaker.kind === "clone" ? CLONE_TTS_MODEL : ttsModel(),
        endpoint: MONTAGE_ENDPOINT,
        success: false,
        errorMessage: msg,
        metadata: { video_id: row.id, voice },
      });
    }
  }
  if (errors.length > 0) {
    // 平台停用模型或關閉渠道時，重送同一批沒有用。整支改成字幕版，避免只有部分照片有聲音。
    if (speaker.kind === "preset" && results.every((r) => r.status === "fulfilled" ||
      (r.reason instanceof VideoProviderError && [403, 404].includes(r.reason.httpStatus)))) {
      if (state.restoring_voice) throw new MontageFatalError("tts unavailable");
      return subtitleMontage(next);
    }
    await saveState(admin, row, next);
    throw new Error(`tts failed (${errors.length}): ${errors[0]}`);
  }
  return next;
}

export function subtitleMontage(next: MontageState): MontageState {
  return {
    ...next,
    subtitles_only: true,
    photos: next.photos.map((p) => ({
      ...p, audio_path: null, narration_seconds: Math.max(4, [...p.line].length / 4),
    })),
  };
}

/** 2. 片段：時間夠就一張接一張做，每做好一張就存進度 */
async function runClips(
  admin: Admin,
  row: TravelVideoRow,
  state: MontageState,
  deadline: number
): Promise<{ row: TravelVideoRow; state: MontageState }> {
  let font: Buffer | null = null;
  const allText = state.photos.map((p) => p.line).join("");
  try {
    font = await fetchSubtitleFont(allText, Math.min(FONT_TIMEOUT_MS, Math.max(1_000, deadline - Date.now() - MIN_CLIP_BUDGET_MS)));
  } catch (e) {
    if (state.subtitles_only || state.restoring_voice || state.attempts < NO_SUBTITLE_AFTER_ATTEMPTS) throw e;
    console.warn("[montage] subtitle font unavailable, rendering without subtitles:", e);
  }

  let current = row;
  let next = state;
  let lastClipMs: number | null = null;
  for (let i = 0; i < next.photos.length; i++) {
    if (next.photos[i].clip_path) continue;
    if (deadline - Date.now() < clipBudgetNeededMs(lastClipMs)) throw new ComposeBudgetError();
    const photo = next.photos[i];
    const clipStarted = Date.now();
    const { clip, seconds } = await renderMontageClip({
      photo: await download(admin, photo.path),
      line: photo.line,
      narrationSeconds: Number(photo.narration_seconds ?? 0),
      size: next.size,
      variant: i,
      opening: i === 0,
      font,
      deadline,
    });
    lastClipMs = Date.now() - clipStarted;
    const clipPath = montageClipPath(row, i);
    await upload(admin, clipPath, clip, "video/mp4");
    next = {
      ...next,
      attempts: 0,
      photos: next.photos.map((p, j) => (j === i ? { ...p, clip_path: clipPath, clip_seconds: seconds } : p)),
    };
    current = await saveState(admin, current, next, { error_message: null });
  }
  return { row: current, state: next };
}

/** 3. 合成：片段＋口白 → video.mp4，標記完成並推播 */
async function runFinal(admin: Admin, row: TravelVideoRow, state: MontageState, deadline: number): Promise<TravelVideoRow> {
  const clips = await Promise.all(state.photos.map((p) => download(admin, p.clip_path!)));
  const narrations = state.subtitles_only ? [] : await Promise.all(state.photos.map((p) => download(admin, p.audio_path!)));
  const clipSeconds = state.photos.map((p) => Number(p.clip_seconds ?? 0));
  const video = await muxMontage({ clips, narrations, clipSeconds, deadline, musicPath: await musicPathFor(state) });
  const videoPath = montageVideoPath(row);
  await upload(admin, videoPath, video, "video/mp4", true);

  const total = clipSeconds.reduce((a, b) => a + b, 0);
  const updated = await finishRow(admin, row, {
    status: "succeeded",
    video_path: videoPath,
    duration_seconds: Math.round(total),
    montage: { ...state, attempts: 0, restoring_voice: false },
    lease_until: null,
    error_message: null,
  });
  if (!updated) return reloadRow(admin, row);
  await admin.storage.from(TRAVEL_VIDEO_BUCKET).remove(montageIntermediatePaths(row, state.photos.length));
  await notifyOwner(updated);
  return updated;
}

/**
 * 配樂檔在伺服器上的位置（public/music 由 next.config 的 outputFileTracingIncludes 帶進函式）。
 * 找不到檔案就不加音樂（照樣把影片做出來），並留下記錄
 */
async function musicPathFor(state: MontageState): Promise<string | null> {
  if (!isMontageMusicId(state.music)) return null;
  const file = path.join(process.cwd(), "public", montageMusicFile(state.music));
  try {
    await access(file);
    return file;
  } catch {
    console.warn(`[montage] music file missing: ${file}`);
    return null;
  }
}

async function failMontage(admin: Admin, row: TravelVideoRow, reason: string): Promise<TravelVideoRow> {
  if (row.montage?.restoring_voice && row.video_path) {
    const restored = await finishRow(admin, row, {
      status: "succeeded", lease_until: null, error_message: reason.slice(0, 500),
      montage: { ...subtitleMontage(row.montage), failure_stage: montageStage(row.montage), restoring_voice: false, attempts: 0 },
    });
    if (!restored) return reloadRow(admin, row);
    await admin.storage.from(TRAVEL_VIDEO_BUCKET).remove([
      ...montageIntermediatePaths(row, row.montage.photos.length), montageVideoPath(row),
    ]);
    await notifyOwner(restored);
    return restored;
  }
  const updated = await finishRow(admin, row, {
    status: "failed",
    montage: row.montage ? { ...row.montage, failure_stage: montageStage(row.montage) } : null,
    error_message: reason.slice(0, 500),
    lease_until: null,
  });
  if (!updated) return reloadRow(admin, row);
  const count = row.montage?.photos.length ?? 0;
  await admin.storage.from(TRAVEL_VIDEO_BUCKET).remove([...montageIntermediatePaths(row, count), montageVideoPath(row)]);
  await notifyOwner(updated);
  return updated;
}

/**
 * 推進一支遊記的製作（畫面輪詢、建立後的背景工作、背景接力都會呼叫）。
 * 拿不到租約（別的請求正在做）就原樣回傳。
 * 這次有做事、而且還沒做完 → 叫下一棒接著做：長輩離開畫面也會做完並推播
 * （只有拿到租約的人會叫下一棒，所以不會越叫越多）
 */
export async function syncMontage(
  row: TravelVideoRow,
  opts: { budgetMs?: number; origin?: string | null } = {}
): Promise<TravelVideoRow> {
  const { row: result, worked } = await advanceMontage(row, opts);
  if (worked && isTravelVideoPending(result.status)) await scheduleContinuation(result.id, opts.origin);
  return result;
}

async function advanceMontage(
  row: TravelVideoRow,
  opts: { budgetMs?: number }
): Promise<{ row: TravelVideoRow; worked: boolean }> {
  if (!isTravelVideoPending(row.status) || !row.montage) return { row, worked: false };
  const admin = createSupabaseAdmin();
  const leased = await acquireLease(admin, row, leaseMsFor(opts.budgetMs ?? WORK_BUDGET_MS));
  if (!leased?.montage) return { row, worked: false };
  if (Date.now() - Date.parse(leased.montage.restarted_at ?? leased.created_at) > MONTAGE_STALE_MS) {
    return { row: await failMontage(admin, leased, "montage timeout"), worked: false };
  }
  return { row: await processLeased(admin, leased, opts), worked: true };
}

async function processLeased(admin: Admin, leased: TravelVideoRow, opts: { budgetMs?: number }): Promise<TravelVideoRow> {
  const deadline = Date.now() + (opts.budgetMs ?? WORK_BUDGET_MS);
  let current = leased;
  let state: MontageState = leased.montage!;
  try {
    if (montageStage(state) === "tts") {
      state = { ...(await runTts(admin, current, state)), attempts: 0 };
      current = await saveState(admin, current, state, { error_message: null });
    }
    if (montageStage(state) === "clips") {
      ({ row: current, state } = await runClips(admin, current, state, deadline));
    }
    if (montageStage(state) === "final" && deadline - Date.now() >= FINAL_MIN_MS) {
      return await runFinal(admin, current, state, deadline);
    }
    return await saveState(admin, current, state, { lease_until: null });
  } catch (e) {
    // 時間不夠不算失敗：進度都存好了（只放租約，別把舊進度寫回去），下次接著做
    if (e instanceof ComposeBudgetError) return releaseLease(admin, current).catch(() => current);
    if (e instanceof MontageFatalError) return failMontage(admin, current, e.message);
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[montage] step failed:", msg);
    const fresh = ((await reloadRow(admin, current)).montage as MontageState | null) ?? state;
    const attempts = fresh.attempts + 1;
    if (attempts >= MONTAGE_MAX_ATTEMPTS) return failMontage(admin, current, `montage failed: ${msg}`);
    return saveState(admin, current, { ...fresh, attempts }, {
      lease_until: null,
      error_message: `montage retry: ${msg}`.slice(0, 500),
    }).catch(() => current);
  }
}
