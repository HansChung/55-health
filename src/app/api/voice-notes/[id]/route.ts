// ────────────────────────────────────────────────
// 長輩對一則家人語音留言：
// POST { action: "heard" }      第一次聽（推播告訴錄的人「聽了」）
// POST { action: "heart" }      回一個愛心
// POST { audioPath } / { audio } 錄一句回去（只能一次）
// DELETE                         刪掉這則（連錄音）
// 都回 { note: VoiceNote }（DELETE 回 { ok: true }）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import {
  deleteVoiceNote,
  isUuid,
  listForElder,
  loadElderNote,
  markHeard,
  notifyAuthor,
  prepareClip,
  readRecording,
  replyEmoji,
  replyVoice,
} from "@/lib/family-voice-server";
import { FAMILY_VOICE_REPLY_EMOJI } from "@/lib/family-voice";

/** 錄一句回去要轉檔（ffmpeg） */
export const maxDuration = 60;

async function access(ctx: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { res: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const { id } = await ctx.params;
  const notFound = { res: NextResponse.json({ error: "找不到這則留言" }, { status: 404 }) };
  if (!isUuid(id)) return notFound;
  const admin = createSupabaseAdmin();
  const row = await loadElderNote(admin, user.id, id).catch((e) => {
    console.error("[api] voice note read:", e);
    return undefined;
  });
  if (row === undefined) return { res: NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }) };
  if (!row) return notFound;
  return { user, admin, row };
}

async function current(admin: ReturnType<typeof createSupabaseAdmin>, elderId: string, id: string) {
  const notes = await listForElder(admin, elderId);
  return "missing" in notes ? null : notes.find((n) => n.id === id) ?? null;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const a = await access(ctx);
  if ("res" in a) return a.res;
  const { admin, row, user } = a;
  const body = (await req.json().catch(() => null)) as { action?: unknown; audioPath?: unknown; audio?: unknown } | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });

  try {
    if (body.action === "heard") {
      if (await markHeard(admin, row)) {
        const heardAt = new Date().toISOString();
        after(() => notifyAuthor(admin, row, { heardAt }));
      }
    } else if (body.action === "heart") {
      if (await replyEmoji(admin, row, FAMILY_VOICE_REPLY_EMOJI)) after(() => notifyAuthor(admin, row, { reply: "emoji" }));
    } else if (body.audioPath !== undefined || body.audio !== undefined) {
      if (row.reply_audio_path) return NextResponse.json({ error: "這則已經錄過一句回去了" }, { status: 409 });
      const raw = await readRecording(admin, user.id, body);
      if ("error" in raw) return NextResponse.json({ error: raw.error }, { status: 400 });
      const clip = await prepareClip(raw);
      if ("error" in clip) return NextResponse.json({ error: clip.error }, { status: 400 });
      if (!(await replyVoice(admin, row, clip))) {
        return NextResponse.json({ error: "這則已經錄過一句回去了" }, { status: 409 });
      }
      after(() => notifyAuthor(admin, row, { reply: "voice" }));
    } else {
      return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
    }
    return NextResponse.json({ note: await current(admin, user.id, row.id) });
  } catch (e) {
    console.error("[api] voice note POST:", e);
    return NextResponse.json({ error: "沒送出去，請再試一次" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const a = await access(ctx);
  if ("res" in a) return a.res;
  try {
    await deleteVoiceNote(a.admin, a.row);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api] voice note DELETE:", e);
    return NextResponse.json({ error: "沒刪成功，請再試一次" }, { status: 500 });
  }
}
