// ────────────────────────────────────────────────
// 旅遊地圖・世界地圖的圖釘
// GET  → { pins }：去過的地方（新的在前）
// POST { name, lat, lng, country?, note? } → { pin }：加一個（最多 PINS_MAX 個）
// 沒跑 add-travel-pins.sql → 503
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { PINS_MAX, PinInputError, normalizePinInput } from "@/lib/travel-pins";
import { PinsTableMissing, addPin, listPins } from "@/lib/travel-pins-server";
import { pinsNotReady, travelMapGate } from "../gate";

export async function GET() {
  const { user, blocked } = await travelMapGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    return NextResponse.json({ pins: await listPins(createSupabaseAdmin(), user.id) });
  } catch (e) {
    if (e instanceof PinsTableMissing) return pinsNotReady();
    console.error("[api] travel-map/pins GET:", e);
    return NextResponse.json({ error: "讀不到地圖上的地方，請再試一次" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { user, blocked } = await travelMapGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  let input;
  try {
    input = normalizePinInput(await req.json().catch(() => null));
  } catch (e) {
    if (e instanceof PinInputError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  try {
    const pin = await addPin(createSupabaseAdmin(), user.id, input);
    if (pin === "full") return NextResponse.json({ error: `地圖上最多標 ${PINS_MAX} 個地方，請先拿掉幾個` }, { status: 409 });
    return NextResponse.json({ pin });
  } catch (e) {
    if (e instanceof PinsTableMissing) return pinsNotReady();
    console.error("[api] travel-map/pins POST:", e);
    return NextResponse.json({ error: "沒存到，請再試一次" }, { status: 500 });
  }
}
