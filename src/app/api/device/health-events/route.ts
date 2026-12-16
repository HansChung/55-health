// POST（Authorization: Bearer 裝置權杖，只收 iPhone 的）→ 手錶健康事件（跌倒、心跳太快／太慢、心律不規則）
// iPhone 的暖暖從「健康」App 背景讀到後送來（ios/App/App/HealthEvents.swift）。存起來，24 小時內的新事件推給
// 長輩同意的家人（規則見 src/lib/watch-health-events.ts）。需要 supabase/add-watch-health-events.sql，沒跑回 503。
import { NextRequest, NextResponse, after } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { authenticateDevice } from "@/lib/device-token-server";
import { normalizeWatchEvents } from "@/lib/watch-health-events";
import { missingWatchEventsTable, notifyFamilyWatchEvents, recordWatchEvents } from "@/lib/watch-health-events-server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const admin = createSupabaseAdmin();
  const auth = await authenticateDevice(admin, req.headers.get("authorization"));
  if (!auth.ok) return auth.response;
  // 只讓 iPhone 讀「健康」送上來；手錶的權杖不收
  if (auth.auth.kind !== "iphone") return NextResponse.json({ error: "只有 iPhone 能送" }, { status: 403 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }
  const now = new Date();
  const { events, dropped } = normalizeWatchEvents(body, now);
  const userId = auth.auth.userId;
  try {
    const inserted = await recordWatchEvents(admin, userId, events);
    if (inserted.length > 0) {
      after(() => notifyFamilyWatchEvents(admin, userId, inserted, now).catch((e) => console.warn("[watch-events] notify:", e)));
    }
    return NextResponse.json({ ok: true, inserted: inserted.length, dropped });
  } catch (e) {
    const cause = (e as { cause?: { code?: string; message?: string } }).cause;
    if (missingWatchEventsTable(cause)) {
      return NextResponse.json({ error: "這個功能還在準備中（請管理員執行 add-watch-health-events.sql）" }, { status: 503 });
    }
    console.error("[api] device health-events:", e);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
}
