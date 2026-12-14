// 家人幫忙設定：改／刪長輩的一筆回診提醒（同 /api/clinic/appointments/[id]）；改完推播告訴長輩
import { NextRequest, NextResponse, after } from "next/server";
import { normalizeAppointmentInput } from "@/lib/clinic-appointments";
import { deleteAppointment, updateAppointment } from "@/lib/clinic-appointments-server";
import { loadSetupAccess, notifyElderOfSetup } from "@/lib/family-setup-server";

type Ctx = { params: Promise<{ elderId: string; id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { elderId, id } = await ctx.params;
  const gate = await loadSetupAccess(elderId);
  if (!gate.ok) return gate.res;
  const parsed = normalizeAppointmentInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const r = await updateAppointment(gate.access.admin, gate.access.elderId, id, parsed.value);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  after(() => notifyElderOfSetup(gate.access, ["appointment"]));
  return NextResponse.json({ appointment: r.value });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { elderId, id } = await ctx.params;
  const gate = await loadSetupAccess(elderId);
  if (!gate.ok) return gate.res;
  const r = await deleteAppointment(gate.access.admin, gate.access.elderId, id);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  after(() => notifyElderOfSetup(gate.access, ["appointment"]));
  return NextResponse.json({ ok: true });
}
