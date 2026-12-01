// ────────────────────────────────────────────────
// 名片夾裡的一張
// GET    → { saved }：含對方現在的名片（對方停止分享或換連結就只有名字和備註）
// PATCH  { met_note } → { saved }：改「在哪裡認識的」
// DELETE → { ok }：從名片夾拿掉
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeMetNote } from "@/lib/card-holder";
import { HolderTableMissing, deleteSavedCard, loadSavedCard, updateSavedNote } from "@/lib/card-holder-server";
import { holderGate, holderNotReady, isUuid } from "../gate";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "名片夾裡找不到這一張" }, { status: 404 });

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { user, blocked } = await holderGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  try {
    const saved = await loadSavedCard(createSupabaseAdmin(), user.id, id);
    return saved ? NextResponse.json({ saved }) : notFound();
  } catch (e) {
    if (e instanceof HolderTableMissing) return holderNotReady();
    console.error("[api] business-card/saved/[id] GET:", e);
    return NextResponse.json({ error: "讀不到這張名片，請再試一次" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { user, blocked } = await holderGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const body = (await req.json().catch(() => null)) as { met_note?: unknown } | null;
  if (typeof body?.met_note !== "string") return NextResponse.json({ error: "格式不對" }, { status: 400 });
  try {
    const saved = await updateSavedNote(createSupabaseAdmin(), user.id, id, normalizeMetNote(body.met_note));
    return saved ? NextResponse.json({ saved }) : notFound();
  } catch (e) {
    if (e instanceof HolderTableMissing) return holderNotReady();
    console.error("[api] business-card/saved/[id] PATCH:", e);
    return NextResponse.json({ error: "沒存到，請再試一次" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { user, blocked } = await holderGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  try {
    return (await deleteSavedCard(createSupabaseAdmin(), user.id, id)) ? NextResponse.json({ ok: true }) : notFound();
  } catch (e) {
    if (e instanceof HolderTableMissing) return holderNotReady();
    console.error("[api] business-card/saved/[id] DELETE:", e);
    return NextResponse.json({ error: "沒拿掉，請再試一次" }, { status: 500 });
  }
}
