// ────────────────────────────────────────────────
// 旅遊地圖：找地方
// GET ?q=東京鐵塔 → { results: [{ name, detail, lat, lng, country }] }
// 伺服器去問開放地圖的地名服務（見 travel-pins-server.ts）；只送長輩打的字
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { SEARCH_MAX, SEARCH_MIN, normalizeSearchQuery } from "@/lib/travel-pins";
import { GeocoderError, searchPlaces } from "@/lib/travel-pins-server";
import { travelMapGate } from "../gate";

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const { user, blocked } = await travelMapGate();
  if (blocked || !user) return blocked ?? NextResponse.json({ error: "未登入" }, { status: 401 });
  const q = normalizeSearchQuery(req.nextUrl.searchParams.get("q"));
  if (!q) return NextResponse.json({ error: `請打 ${SEARCH_MIN}～${SEARCH_MAX} 個字的地名` }, { status: 400 });
  try {
    return NextResponse.json({ results: await searchPlaces(q) });
  } catch (e) {
    if (e instanceof GeocoderError) {
      console.warn("[api] travel-map/search:", e.message);
      return NextResponse.json({ error: "現在找不到地方（找地名的服務沒回應），請等一下再試" }, { status: 502 });
    }
    console.error("[api] travel-map/search:", e);
    return NextResponse.json({ error: "沒找到，請再試一次" }, { status: 500 });
  }
}
