// ────────────────────────────────────────────────
// 家人每日語音留言（家人這邊）：只有長輩「已接受」的家人能用
// GET  → { voice: FamilyVoiceView }：我最近 7 天錄給這位長輩的（聽過了沒、長輩的回覆）
// POST { audioPath } 或 { audio }（data URL）→ 存成 m4a、推播給長輩 → { voice }
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { loadAsker } from "@/lib/ai/ask-quota-server";
import { blockedResponse } from "@/lib/plan-access-server";
import {
  addVoiceNote,
  countToday,
  familyLinkName,
  isUuid,
  listForFamily,
  notifyElderNewNote,
  prepareClip,
  readRecording,
} from "@/lib/family-voice-server";
import type { FamilyVoiceView } from "@/lib/family-voice";

/** 錄音要轉檔（ffmpeg） */
export const maxDuration = 60;

const NOT_READY = "語音留言還在準備中";

async function access(ctx: { params: Promise<{ elderId: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { res: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const { elderId } = await ctx.params;
  const notFound = { res: NextResponse.json({ error: "找不到這位長輩" }, { status: 404 }) };
  if (!isUuid(elderId) || elderId === user.id) return notFound;
  const admin = createSupabaseAdmin();
  let familyName: string | null;
  try {
    familyName = await familyLinkName(admin, elderId, user.id);
  } catch (e) {
    console.error("[api] family voice link:", e);
    return { res: NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }) };
  }
  if (familyName === null) return notFound;
  const { access: plan } = await loadAsker(user.id, user.email);
  return { user, admin, elderId, familyName, plan };
}

async function view(a: { admin: ReturnType<typeof createSupabaseAdmin>; elderId: string; user: { id: string }; plan: { limit: (k: "family_voice_daily") => number } }): Promise<FamilyVoiceView | null> {
  const r = await listForFamily(a.admin, a.elderId, a.user.id);
  if ("missing" in r) return null;
  return { ...r, limit: a.plan.limit("family_voice_daily") };
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const a = await access(ctx);
  if ("res" in a) return a.res;
  try {
    const voice = await view(a);
    if (!voice) return NextResponse.json({ error: NOT_READY }, { status: 503 });
    return NextResponse.json({ voice });
  } catch (e) {
    console.error("[api] family voice GET:", e);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const a = await access(ctx);
  if ("res" in a) return a.res;
  const blocked = blockedResponse(a.plan, "family_voice");
  if (blocked) return blocked;
  const body = (await req.json().catch(() => null)) as { audioPath?: unknown; audio?: unknown } | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });

  const limit = a.plan.limit("family_voice_daily");
  try {
    // 先看今天的數量：已經滿了就不用轉檔（真正的上限在存的時候再數一次）
    const today = await countToday(a.admin, a.elderId, a.user.id);
    if (typeof today !== "number") return NextResponse.json({ error: NOT_READY }, { status: 503 });
    if (today >= limit) {
      return NextResponse.json({ error: `今天已經錄了 ${limit} 則，明天再錄吧` }, { status: 429 });
    }
    const raw = await readRecording(a.admin, a.user.id, body);
    if ("error" in raw) return NextResponse.json({ error: raw.error }, { status: 400 });
    const clip = await prepareClip(raw);
    if ("error" in clip) return NextResponse.json({ error: clip.error }, { status: 400 });
    const id = await addVoiceNote(a.admin, { elderId: a.elderId, authorId: a.user.id, clip, dailyLimit: limit });
    if (!id) return NextResponse.json({ error: `今天已經錄了 ${limit} 則，明天再錄吧` }, { status: 429 });
    after(() => notifyElderNewNote(a.elderId, id, a.familyName));
    return NextResponse.json({ voice: await view(a) });
  } catch (e) {
    console.error("[api] family voice POST:", e);
    return NextResponse.json({ error: "沒送出去，請再試一次" }, { status: 500 });
  }
}
