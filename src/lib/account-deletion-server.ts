/**
 * 刪除帳號的伺服器步驟（POST /api/account/delete）：
 * ① 停掉 Stripe 訂閱（失敗就不刪，免得帳號沒了還在扣款）
 * ② 刪掉這個人放在 Storage 的檔案（盡量刪，失敗只記 log——travel-videos 是公開的，影片不能留著）
 * ③ 刪 auth 使用者：資料表都是 references auth.users on delete cascade／set null，跟著清掉
 */
import Stripe from "stripe";
import type { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  CANCELLABLE_SUBSCRIPTION_STATUSES,
  MAX_FILES_PER_BUCKET,
  MAX_FOLDER_DEPTH,
  USER_PREFIX_BUCKETS,
  ownsPath,
  splitEntries,
  type StorageEntry,
} from "./account-deletion";
import { TOUR_ALBUM_BUCKET } from "./tour-album";

type Admin = ReturnType<typeof createSupabaseAdmin>;

/** ① 停掉這個人所有還會扣款的訂閱（用存下來的 customer id，加上 Email 找舊資料） */
export async function cancelStripeSubscriptions(customerId: string | null, email: string | null): Promise<number> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return 0;
  const stripe = new Stripe(key);
  const customers = new Set<string>();
  if (customerId) customers.add(customerId);
  if (email) {
    const found = await stripe.customers.list({ email, limit: 10 });
    for (const c of found.data) customers.add(c.id);
  }
  let cancelled = 0;
  for (const customer of customers) {
    const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
    for (const sub of subs.data) {
      if (!CANCELLABLE_SUBSCRIPTION_STATUSES.includes(sub.status)) continue;
      await stripe.subscriptions.cancel(sub.id);
      cancelled++;
    }
  }
  return cancelled;
}

/** 列出 bucket 裡 `{userId}/` 底下所有檔案（一層一層往下找） */
async function listUserFiles(admin: Admin, bucket: string, userId: string): Promise<string[]> {
  const files: string[] = [];
  let folders = [userId];
  for (let depth = 0; depth < MAX_FOLDER_DEPTH && folders.length > 0; depth++) {
    const next: string[] = [];
    for (const folder of folders) {
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000, offset });
        if (error) throw new Error(`list ${bucket}/${folder}: ${error.message}`);
        const entries = (data ?? []) as StorageEntry[];
        const split = splitEntries(folder, entries);
        files.push(...split.files);
        next.push(...split.folders);
        if (files.length >= MAX_FILES_PER_BUCKET || entries.length < 1000) break;
      }
      if (files.length >= MAX_FILES_PER_BUCKET) return files.slice(0, MAX_FILES_PER_BUCKET);
    }
    folders = next;
  }
  return files;
}

async function removePaths(admin: Admin, bucket: string, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`remove ${bucket}: ${error.message}`);
  }
}

/** ② 刪掉這個人的檔案。回傳刪了幾個；個別 bucket 失敗只記 log，不擋刪帳號 */
export async function removeUserFiles(admin: Admin, userId: string): Promise<number> {
  let removed = 0;
  for (const bucket of USER_PREFIX_BUCKETS) {
    try {
      const paths = (await listUserFiles(admin, bucket, userId)).filter((p) => ownsPath(userId, p));
      await removePaths(admin, bucket, paths);
      removed += paths.length;
    } catch (e) {
      console.warn("[account-delete] files", bucket, e instanceof Error ? e.message : e);
    }
  }
  // 在別人影片下的語音留言放在 {影片主人}/{影片}/comments/…：帳號刪了留言列也跟著刪，檔案之後就沒人清得到
  try {
    const { data, error } = await admin.from("travel_video_comments").select("*").eq("author_id", userId).limit(MAX_FILES_PER_BUCKET);
    if (error) throw error;
    const paths = ((data ?? []) as { audio_path?: unknown }[])
      .map((r) => (typeof r.audio_path === "string" ? r.audio_path : ""))
      .filter((p) => p.includes("/comments/") && !p.split("/").includes(".."));
    await removePaths(admin, "travel-videos", paths);
    removed += paths.length;
  } catch (e) {
    console.warn("[account-delete] voice comments", e instanceof Error ? e.message : e);
  }
  // 錄給長輩的語音留言放在 {長輩}/…：帳號刪了留言列也跟著刪，先照資料表把錄音（和長輩的回覆）刪掉
  try {
    const { data, error } = await admin
      .from("family_voice_notes")
      .select("audio_path, reply_audio_path")
      .eq("author_id", userId)
      .limit(MAX_FILES_PER_BUCKET);
    if (error) throw error;
    const paths = ((data ?? []) as { audio_path: unknown; reply_audio_path: unknown }[])
      .flatMap((r) => [r.audio_path, r.reply_audio_path])
      .filter((p): p is string => typeof p === "string" && p.endsWith(".m4a") && !p.split("/").includes(".."));
    await removePaths(admin, "family-voice", paths);
    removed += paths.length;
  } catch (e) {
    console.warn("[account-delete] family voice", e instanceof Error ? e.message : e);
  }
  // 研學團相簿是 {tour}/{user}/…，照資料表上的路徑刪
  try {
    const { data, error } = await admin.from("study_tour_photos").select("path").eq("user_id", userId).limit(MAX_FILES_PER_BUCKET);
    if (!error && data?.length) {
      const paths = (data as { path: unknown }[]).map((r) => String(r.path ?? "")).filter((p: string) => p.includes(`/${userId}/`));
      await removePaths(admin, TOUR_ALBUM_BUCKET, paths);
      removed += paths.length;
    }
  } catch (e) {
    console.warn("[account-delete] tour photos", e instanceof Error ? e.message : e);
  }
  return removed;
}
