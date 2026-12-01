// ────────────────────────────────────────────────
// 名片夾
// GET  → { saved }：收起來的名片（新的在前面）
// POST { slug } → { saved, already }：把一張公開的名片收進來（收過了＝更新成現在的連結）
// 沒跑 add-business-card-saves.sql → 503（App 不顯示名片夾）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { SAVED_CARDS_MAX } from "@/lib/card-holder";
import { HolderTableMissing, listSavedCards, saveReceivedCard } from "@/lib/card-holder-server";
import { holderGate, holderNotReady } from "./gate";

export async function GET() {
  const { user, blocked } = await holderGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    return NextResponse.json({ saved: await listSavedCards(createSupabaseAdmin(), user.id) });
  } catch (e) {
    if (e instanceof HolderTableMissing) return holderNotReady();
    console.error("[api] business-card/saved GET:", e);
    return NextResponse.json({ error: "讀不到名片夾，請再試一次" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, blocked } = await holderGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { slug?: unknown } | null;
  if (typeof body?.slug !== "string") return NextResponse.json({ error: "格式不對" }, { status: 400 });
  try {
    const r = await saveReceivedCard(createSupabaseAdmin(), user.id, body.slug);
    if (r.ok) return NextResponse.json({ saved: r.saved, already: r.already });
    if (r.reason === "own") return NextResponse.json({ error: "這是您自己的名片，不用收起來", code: "own" }, { status: 400 });
    if (r.reason === "full") return NextResponse.json({ error: `名片夾最多放 ${SAVED_CARDS_MAX} 張，請先拿掉幾張`, code: "full" }, { status: 409 });
    return NextResponse.json({ error: "這張名片現在沒有公開，請對方再分享一次", code: "not_found" }, { status: 404 });
  } catch (e) {
    if (e instanceof HolderTableMissing) return holderNotReady();
    console.error("[api] business-card/saved POST:", e);
    return NextResponse.json({ error: "沒收到，請再試一次" }, { status: 500 });
  }
}
