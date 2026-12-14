// ────────────────────────────────────────────────
// 回診提醒
// GET  → { appointments }（今天以後的，依日期排）
// POST { kind, date, time?, hospital?, department?, note?, notifyFamily? } → { appointment }
// （家人幫忙設定走 /api/family/setup/[elderId]/appointments，同一套 createAppointment）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeAppointmentInput } from "@/lib/clinic-appointments";
import { createAppointment, upcomingAppointments } from "@/lib/clinic-appointments-server";

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    return NextResponse.json({ appointments: await upcomingAppointments(createSupabaseAdmin(), user.id) });
  } catch (e) {
    console.warn("[api] appointments GET (add-clinic-appointments.sql 跑了嗎？):", e);
    return NextResponse.json({ error: "回診提醒還沒準備好" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const parsed = normalizeAppointmentInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const r = await createAppointment(createSupabaseAdmin(), user.id, parsed.value);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ appointment: r.value });
}
