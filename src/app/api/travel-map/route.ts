// ────────────────────────────────────────────────
// 旅遊地圖（去過的縣市足跡）
// GET  → { visits, canMark }：22 個縣市去過了沒（自己點的＋出遊影片、研學團找到的）
// POST { county, visited } → { visits, canMark }：自己點「我去過」／「我沒去過」
// 沒跑 add-travel-map.sql：GET 照樣回（canMark = false），POST 回 503
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { loadAsker } from "@/lib/ai/ask-quota-server";
import { blockedResponse } from "@/lib/plan-access-server";
import { isTaiwanCounty } from "@/lib/weather";
import { TravelMapNotReady, loadTravelMap, setCountyMark } from "@/lib/travel-map-server";

async function gate() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, blocked: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const { access } = await loadAsker(user.id, user.email);
  return { user, blocked: blockedResponse(access, "travel_map") };
}

export async function GET() {
  const { user, blocked } = await gate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    return NextResponse.json(await loadTravelMap(createSupabaseAdmin(), user.id));
  } catch (e) {
    console.error("[api] travel-map GET:", e);
    return NextResponse.json({ error: "讀不到旅遊地圖，請再試一次" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, blocked } = await gate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { county?: unknown; visited?: unknown } | null;
  if (!body || !isTaiwanCounty(body.county) || typeof body.visited !== "boolean") {
    return NextResponse.json({ error: "格式不對" }, { status: 400 });
  }
  const admin = createSupabaseAdmin();
  try {
    await setCountyMark(admin, user.id, body.county, body.visited);
    return NextResponse.json(await loadTravelMap(admin, user.id));
  } catch (e) {
    if (e instanceof TravelMapNotReady) return NextResponse.json({ error: "現在還不能自己點，過幾天再試" }, { status: 503 });
    console.error("[api] travel-map POST:", e);
    return NextResponse.json({ error: "沒存到，請再試一次" }, { status: 500 });
  }
}
