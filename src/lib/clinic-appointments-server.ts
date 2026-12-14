// ────────────────────────────────────────────────
// 回診提醒（只在 API route 用；service role）
// ────────────────────────────────────────────────

import { createSupabaseAdmin } from "@/lib/supabase/server";
import { APPOINTMENT_UPCOMING_MAX, FAMILY_APPOINTMENT_DAYS, sortAppointments, taipeiDate, type AppointmentInput, type ClinicAppointment } from "@/lib/clinic-appointments";

type Admin = ReturnType<typeof createSupabaseAdmin>;

const UUID = /^[0-9a-f-]{36}$/i;

export const APPOINTMENT_COLUMNS = "id, kind, appt_date, appt_time, hospital, department, note, notify_family";

export function toClientAppointment(row: Record<string, unknown>): ClinicAppointment {
  return {
    id: String(row.id),
    kind: row.kind === "refill" ? "refill" : "visit",
    appt_date: String(row.appt_date),
    appt_time: typeof row.appt_time === "string" ? row.appt_time : null,
    hospital: (row.hospital as string | null) ?? null,
    department: (row.department as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    notify_family: row.notify_family !== false,
  };
}

/** 自己今天以後的回診（依日期、時間排）；讀不到就丟錯 */
export async function upcomingAppointments(admin: Admin, userId: string, now = new Date()): Promise<ClinicAppointment[]> {
  const { data, error } = await admin
    .from("clinic_appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("user_id", userId)
    .gte("appt_date", taipeiDate(now))
    .order("appt_date", { ascending: true })
    .limit(50);
  if (error) throw new Error(`load appointments failed: ${error.message}`);
  return sortAppointments(((data ?? []) as Record<string, unknown>[]).map(toClientAppointment));
}

/** 家人狀況：長輩讓家人知道的下一次回診（14 天內）；還沒跑 SQL 就當作沒有 */
export async function nextFamilyAppointment(admin: Admin, elderId: string, now = new Date()): Promise<ClinicAppointment | null> {
  const { data, error } = await admin
    .from("clinic_appointments")
    .select(APPOINTMENT_COLUMNS)
    .eq("user_id", elderId)
    .eq("notify_family", true)
    .gte("appt_date", taipeiDate(now))
    .lte("appt_date", taipeiDate(now, FAMILY_APPOINTMENT_DAYS))
    .order("appt_date", { ascending: true })
    .limit(10);
  if (error) return null;
  return sortAppointments(((data ?? []) as Record<string, unknown>[]).map(toClientAppointment))[0] ?? null;
}

// ─── 新增／修改／刪除（長輩自己、家人幫忙設定共用；呼叫前要先確認 userId 可以改） ───

export type AppointmentResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

function rowFields(v: AppointmentInput) {
  return {
    kind: v.kind,
    appt_date: v.date,
    appt_time: v.time,
    hospital: v.hospital || null,
    department: v.department || null,
    note: v.note || null,
    notify_family: v.notifyFamily,
  };
}

export async function createAppointment(admin: Admin, userId: string, v: AppointmentInput): Promise<AppointmentResult<ClinicAppointment>> {
  const { count, error: countErr } = await admin
    .from("clinic_appointments")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("appt_date", taipeiDate());
  if (countErr) {
    console.warn("[api] appointments count:", countErr.message);
    return { ok: false, status: 503, error: "回診提醒還沒準備好" };
  }
  if ((count ?? 0) >= APPOINTMENT_UPCOMING_MAX) {
    return { ok: false, status: 429, error: `最多記 ${APPOINTMENT_UPCOMING_MAX} 筆，先刪掉用不到的` };
  }
  const { data, error } = await admin
    .from("clinic_appointments")
    .insert({ user_id: userId, ...rowFields(v) })
    .select(APPOINTMENT_COLUMNS)
    .single();
  if (error || !data) {
    console.error("[api] appointments POST:", error);
    return { ok: false, status: 500, error: "沒存成功，請再試一次" };
  }
  return { ok: true, value: toClientAppointment(data as Record<string, unknown>) };
}

/** 改了日期或時間 → 提醒記號清掉，新的日子會再提醒 */
export async function updateAppointment(admin: Admin, userId: string, id: string, v: AppointmentInput): Promise<AppointmentResult<ClinicAppointment>> {
  if (!UUID.test(id)) return { ok: false, status: 404, error: "找不到這筆回診" };
  const { data: old } = await admin.from("clinic_appointments").select("appt_date, appt_time").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!old) return { ok: false, status: 404, error: "找不到這筆回診" };
  const moved = (old as { appt_date: string }).appt_date !== v.date || (old as { appt_time: string | null }).appt_time !== v.time;
  const { data, error } = await admin
    .from("clinic_appointments")
    .update({
      ...rowFields(v),
      updated_at: new Date().toISOString(),
      ...(moved ? { reminded_day_before_at: null, reminded_same_day_at: null } : {}),
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select(APPOINTMENT_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[api] appointments PUT:", error);
    return { ok: false, status: 500, error: "沒存成功，請再試一次" };
  }
  if (!data) return { ok: false, status: 404, error: "找不到這筆回診" };
  return { ok: true, value: toClientAppointment(data as Record<string, unknown>) };
}

export async function deleteAppointment(admin: Admin, userId: string, id: string): Promise<AppointmentResult<true>> {
  if (!UUID.test(id)) return { ok: false, status: 404, error: "找不到這筆回診" };
  const { data, error } = await admin.from("clinic_appointments").delete().eq("id", id).eq("user_id", userId).select("id");
  if (error) return { ok: false, status: 500, error: "刪除沒成功，請再試一次" };
  if (!data?.length) return { ok: false, status: 404, error: "找不到這筆回診" };
  return { ok: true, value: true };
}
