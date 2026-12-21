// ────────────────────────────────────────────────
// 每天清掉照片暫存區（user-uploads）超過一天的檔案
// 照片直傳 Supabase 後，分析完、做完影片就用不到了（影片要留的已經複製到 travel-videos）
// 順便刪掉超過 SCAM_CHECK_KEEP_DAYS 天的「這則訊息可疑嗎？」紀錄、超過 90 天的手錶健康事件，和沒存成故事的聲音故事暫存錄音
// 由 Vercel Cron 觸發（見 vercel.json），CRON_SECRET 保護
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { cleanupStaleUserUploads } from "@/lib/ai/user-uploads-server";
import { cleanupStaleStoryAudio } from "@/lib/story-audio-server";
import { cleanupOldVoiceNotes } from "@/lib/family-voice-server";
import { SCAM_CHECK_KEEP_DAYS } from "@/lib/scam-check";
import { WATCH_EVENT_KEEP_DAYS } from "@/lib/watch-health-events";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createSupabaseAdmin();
  // 可疑訊息紀錄：還沒跑 add-scam-checks.sql 時表不存在，記錄就好、不影響清照片
  const cutoff = new Date(Date.now() - SCAM_CHECK_KEEP_DAYS * 24 * 3600 * 1000).toISOString();
  const { count: scamChecks, error: scamErr } = await admin.from("scam_checks").delete({ count: "exact" }).lt("created_at", cutoff);
  if (scamErr) console.warn("[cron] cleanup scam checks:", scamErr.message);
  // 手錶健康事件只留 WATCH_EVENT_KEEP_DAYS 天（還沒跑 add-watch-health-events.sql 時記錄就好）
  const watchCutoff = new Date(Date.now() - WATCH_EVENT_KEEP_DAYS * 24 * 3600 * 1000).toISOString();
  const { count: watchEvents, error: watchErr } = await admin.from("watch_health_events").delete({ count: "exact" }).lt("created_at", watchCutoff);
  if (watchErr) console.warn("[cron] cleanup watch events:", watchErr.message);
  // 聲音故事沒存成故事的暫存錄音（還沒跑 add-story-audio.sql 時記錄就好，不影響清照片）。
  // 幾段清理的時間加起來要留空間給 60 秒的上限（錄音 10 秒＋語音留言 5 秒＋照片 30 秒）
  const storyAudio = await cleanupStaleStoryAudio(admin, 10_000).catch((e) => {
    console.warn("[cron] cleanup story audio:", e instanceof Error ? e.message : e);
    return 0;
  });
  // 家人語音留言超過 30 天的（還沒跑 add-family-voice-notes.sql 就是 0）
  const familyVoice = await cleanupOldVoiceNotes(admin, 5_000).catch((e) => {
    console.warn("[cron] cleanup family voice:", e instanceof Error ? e.message : e);
    return 0;
  });
  try {
    const removed = await cleanupStaleUserUploads(admin, { budgetMs: 30_000 });
    return NextResponse.json({ ok: true, removed, scamChecks: scamChecks ?? 0, watchEvents: watchEvents ?? 0, storyAudio, familyVoice });
  } catch (e) {
    // 還沒跑 add-user-uploads.sql 時 stale_user_uploads 不存在：記錄就好
    console.error("[cron] cleanup uploads:", e);
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
