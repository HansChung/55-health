// 家人幫忙設定：長輩的回診提醒
// GET → { appointments }；POST（同 /api/clinic/appointments）→ { appointment }；新增後推播告訴長輩
import { NextRequest, NextResponse, after } from "next/server";
import { normalizeAppointmentInput } from "@/lib/clinic-appointments";
import { createAppointment, upcomingAppointments } from "@/lib/clinic-appointments-server";
import { loadSetupAccess, notifyElderOfSetup } from "@/lib/family-setup-server";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const gate = await loadSetupAccess((await ctx.params).elderId);
  if (!gate.ok) return gate.res;
  try {
    return NextResponse.json({ appointments: await upcomingAppointments(gate.access.admin, gate.access.elderId) });
  } catch (e) {
    console.warn("[family-setup] appointments GET:", e);
    return NextResponse.json({ error: "回診提醒還沒準備好" }, { status: 503 });
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const gate = await loadSetupAccess((await ctx.params).elderId);
  if (!gate.ok) return gate.res;
  const parsed = normalizeAppointmentInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const r = await createAppointment(gate.access.admin, gate.access.elderId, parsed.value);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  after(() => notifyElderOfSetup(gate.access, ["appointment"]));
  return NextResponse.json({ appointment: r.value });
}
