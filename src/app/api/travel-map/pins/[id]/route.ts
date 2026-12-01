// 旅遊地圖：拿掉一個圖釘（只能拿自己的）
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { PinsTableMissing, deletePin } from "@/lib/travel-pins-server";
import { pinsNotReady, travelMapGate } from "../../gate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, blocked } = await travelMapGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const { id } = await params;
  const notFound = () => NextResponse.json({ error: "找不到這個地方" }, { status: 404 });
  if (!UUID.test(id)) return notFound();
  try {
    return (await deletePin(createSupabaseAdmin(), user.id, id)) ? NextResponse.json({ ok: true }) : notFound();
  } catch (e) {
    if (e instanceof PinsTableMissing) return pinsNotReady();
    console.error("[api] travel-map/pins DELETE:", e);
    return NextResponse.json({ error: "沒拿掉，請再試一次" }, { status: 500 });
  }
}
