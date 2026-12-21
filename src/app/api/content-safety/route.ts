import { z } from "zod";
import { NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { loadVideoAccess } from "@/lib/video-comments-server";
import { loadStoryAccess } from "@/lib/life-stories-server";

const schema = z.object({
  action: z.enum(["block", "report"]), kind: z.enum(["story", "video"]),
  id: z.string().uuid(), comment: z.string().uuid().optional(),
}).strict();
const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  const { data: { user } } = await (await createSupabaseServer()).auth.getUser();
  if (!user) return error("請先登入", 401);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error("請確認內容", 400);
  const { id, kind, action, comment } = parsed.data;
  const admin = createSupabaseAdmin();
  const story = kind === "story";
  const owner = story ? (await loadStoryAccess(admin, id, user.id))?.story.user_id
    : (await loadVideoAccess(admin, id, user.id))?.video.user_id;
  if (!owner) return error("找不到這項內容", 404);
  let subject = owner;
  if (comment) {
    const { data, error: err } = await admin.from(story ? "life_story_comments" : "travel_video_comments")
      .select("author_id").eq("id", comment).eq(story ? "story_id" : "video_id", id)
      .is("deleted_at", null).is("emoji", null).maybeSingle();
    if (err || !data?.author_id) return error("找不到這則留言", 404);
    subject = data.author_id;
  }
  if (subject === user.id) return error("這是自己的內容", 400);
  const result = action === "block"
    ? await admin.from("comment_blocks").insert({ blocker: user.id, blocked: subject })
    : await admin.from("content_reports").insert({ reporter: user.id, subject, kind, work_id: id, target_id: comment ?? id });
  if (result.error && result.error.code !== "23505") return error("未完成，請稍後再試", 503);
  return NextResponse.json({ ok: true });
}
