// 回診提醒：改一筆（整筆重送，跟新增一樣檢查）、刪一筆
// PUT { kind, date, time?, hospital?, department?, note?, notifyFamily? } → { appointment }；DELETE → { ok }
// 改了日期或時間 → 提醒記號清掉，新的日子會再提醒（updateAppointment）
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeAppointmentInput } from "@/lib/clinic-appointments";
import { deleteAppointment, updateAppointment } from "@/lib/clinic-appointments-server";

async function auth() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await auth();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const id = (await ctx.params).id;
  const parsed = normalizeAppointmentInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const r = await updateAppointment(createSupabaseAdmin(), user.id, id, parsed.value);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ appointment: r.value });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await auth();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const id = (await ctx.params).id;
  const r = await deleteAppointment(createSupabaseAdmin(), user.id, id);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true });
}
