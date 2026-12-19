import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { TRAVEL_VIDEO_BUCKET, rawVideoStoragePath, type TravelVideoRow } from "@/lib/ai/travel-video-server";
import { isCompilationKind, isTravelVideoPending } from "@/lib/travel-video";
import { montageAllPaths } from "@/lib/ai/travel-montage-server";
import { mvAllPaths } from "@/lib/ai/travel-mv-server";
import { yearlyAllPaths } from "@/lib/ai/travel-yearly-server";
import { voiceCommentPaths } from "@/lib/video-comments-server";

/**
 * 刪除一支出遊影片：刪掉 Storage 檔案，DB 列只做軟刪除
 * （保留列才能正確計算本月配額，避免刪了重做繞過次數）
 */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "找不到這支影片" }, { status: 404 });
  }

  const admin = createSupabaseAdmin();
  const { data } = await admin
    .from("travel_videos")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id) // 確保只能刪自己的
    .is("deleted_at", null)
    .maybeSingle();
  const row = data as TravelVideoRow | null;
  if (!row) return NextResponse.json({ error: "找不到這支影片" }, { status: 404 });

  if (isTravelVideoPending(row.status)) {
    return NextResponse.json({ error: "影片還在做，做好後再刪除" }, { status: 409 });
  }

  // 語音留言的檔案也要清（查不到就中止，不然檔案會留在公開 bucket）
  let voicePaths: string[];
  try {
    voicePaths = await voiceCommentPaths(admin, row.id);
  } catch (e) {
    console.error("[api] travel video voice comments lookup:", e);
    return NextResponse.json({ error: "刪除沒成功，請再試一次" }, { status: 500 });
  }
  // 與重試使用同一個版本條件。移除儲存檔案期間不可重新排隊。
  if (row.kind === "montage") {
    const now = new Date();
    const { data: locked } = await admin.from("travel_videos")
      .update({ updated_at: now.toISOString(), lease_until: new Date(now.getTime() + 90000).toISOString() })
      .eq("id", id).eq("user_id", user.id).eq("status", row.status).eq("updated_at", row.updated_at)
      .is("deleted_at", null).or(`lease_until.is.null,lease_until.lt.${now.toISOString()}`).select("id").maybeSingle();
    if (!locked) return NextResponse.json({ error: "影片狀態已變更，請稍後重新整理" }, { status: 409 });
  }
  const paths = [
    row.photo_path,
    row.video_path,
    row.narration_path,
    row.narration_path ? rawVideoStoragePath(row) : null, // 合成中途留下的原始影片（通常已刪）
    ...(row.kind === "montage" ? montageAllPaths(row) : []), // 遊記：每張照片、配音、片段
    ...(row.kind === "mv" ? mvAllPaths(row) : []), // MV：照片、兩個版本的歌、片段
    ...(isCompilationKind(row.kind) ? yearlyAllPaths(row) : []), // 年度回憶影片：複製來的照片、片段
    ...voicePaths, // 家人的語音留言
  ].filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    const { error: rmErr } = await admin.storage.from(TRAVEL_VIDEO_BUCKET).remove([...new Set(paths)]);
    if (rmErr) {
      // 檔案還在公開 bucket（網址仍看得到）→ 不標記刪除、保留路徑，讓使用者可以再刪一次
      console.error("[api] travel video storage remove:", rmErr);
      return NextResponse.json({ error: "刪除沒成功，請再試一次" }, { status: 500 });
    }
  }

  const now = new Date().toISOString();
  const { error } = await admin
    .from("travel_videos")
    .update({
      deleted_at: now,
      updated_at: now,
      photo_path: null,
      video_path: null,
      ...(row.narration_path ? { narration_path: null } : {}),
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("[api] travel_videos soft delete:", error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  // 再掃一次：剛才收集檔案之後才存進來的語音留言（存的那邊看到影片已刪也會自己收掉）
  try {
    const late = (await voiceCommentPaths(admin, row.id)).filter((p) => !voicePaths.includes(p));
    if (late.length > 0) await admin.storage.from(TRAVEL_VIDEO_BUCKET).remove(late);
  } catch (e) {
    console.warn("[api] travel video late voice cleanup:", e);
  }
  return NextResponse.json({ ok: true });
}
