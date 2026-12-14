// ────────────────────────────────────────────────
// 家人幫忙設定：讀／改長輩的健康狀況與用藥、緊急聯絡卡、每日報平安
// GET   → { elder: { id, name, canMedicationReminders }, profile }（只有這幾項，不給整份個人資料）
// PATCH { chronic_conditions?, medications?, alert_thresholds?, emergency_contact?, daily_checkin? } → { profile }
// 要長輩對這位家人打開「幫我設定」（loadSetupAccess）；改完推播告訴長輩
// ────────────────────────────────────────────────
import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { MedicationListSchema } from "@/lib/medication-schema";
import { AlertThresholdsSchema } from "@/lib/alert-thresholds-schema";
import { mergeEmergencyPatch } from "@/lib/emergency-card";
import { CHECKIN_DEADLINES, checkinSetting } from "@/lib/daily-checkin";
import { mergeFamilyMedications, nextCheckinSetting, type SetupPart } from "@/lib/family-setup";
import { loadSetupAccess, notifyElderOfSetup } from "@/lib/family-setup-server";
import { planAccessFor } from "@/lib/plan-access-server";
import type { ProfileMedication } from "@/lib/api-client";

const SETUP_COLUMNS = "display_name, age, chronic_conditions, medications, alert_thresholds, emergency_contact, notification_settings, subscription_tier, updated_at";

const PatchSchema = z.object({
  chronic_conditions: z.array(z.string().max(40)).max(20).optional(),
  medications: MedicationListSchema.optional(),
  /** 家人打開畫面時看到的藥（認藥用）：拿來分辨家人刪的藥、長輩這段時間自己加的藥 */
  medications_base: z.array(z.object({ name: z.string().max(200), added_at: z.string().max(60).nullable().optional() })).max(100).optional(),
  alert_thresholds: AlertThresholdsSchema.optional(),
  emergency_contact: z.record(z.string(), z.unknown()).nullable().optional()
    .refine((v) => v == null || JSON.stringify(v).length <= 2000, "太長了"),
  daily_checkin: z.object({
    on: z.boolean(),
    deadline: z.number().refine((n) => (CHECKIN_DEADLINES as readonly number[]).includes(n)),
  }).optional(),
}).strict();

type Row = Record<string, unknown>;

/** 給家人的畫面：只有幫忙設定用得到的欄位；報平安只給 daily_checkin */
function setupProfile(row: Row) {
  const ns = (row.notification_settings ?? {}) as Row;
  return {
    display_name: row.display_name ?? null,
    age: row.age ?? null,
    chronic_conditions: Array.isArray(row.chronic_conditions) ? row.chronic_conditions : [],
    medications: Array.isArray(row.medications) ? row.medications : [],
    alert_thresholds: row.alert_thresholds ?? {},
    emergency_contact: row.emergency_contact ?? null,
    notification_settings: { daily_checkin: checkinSetting(ns.daily_checkin) },
  };
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const gate = await loadSetupAccess((await ctx.params).elderId);
  if (!gate.ok) return gate.res;
  const { admin, elderId } = gate.access;
  const { data, error } = await admin.from("profiles").select(SETUP_COLUMNS).eq("id", elderId).maybeSingle();
  if (error || !data) {
    console.error("[family-setup] read:", error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  const access = await planAccessFor(elderId, (data as Row).subscription_tier as string | null);
  return NextResponse.json({
    elder: {
      id: elderId,
      name: ((data as Row).display_name as string | null)?.trim() || "長輩",
      // 用藥提醒看長輩的方案，不是家人的
      canMedicationReminders: access.can("medication_reminders"),
    },
    profile: setupProfile(data as Row),
  });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ elderId: string }> }) {
  const gate = await loadSetupAccess((await ctx.params).elderId);
  if (!gate.ok) return gate.res;
  const access = gate.access;
  const { admin, elderId } = access;

  const parsed = PatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  const body = parsed.data;

  const parts: SetupPart[] = [];
  if (body.chronic_conditions !== undefined || body.medications !== undefined || body.alert_thresholds !== undefined) parts.push("health");
  if (body.emergency_contact !== undefined) parts.push("emergency");
  if (body.daily_checkin !== undefined) parts.push("checkin");
  if (parts.length === 0) return NextResponse.json({ error: "沒有要改的東西" }, { status: 400 });

  // 讀最新的 → 合併 → 只有這段時間沒人改過（updated_at 沒變）才寫回；被搶先就重讀再做一次
  // （長輩同時按「已吃」不會被家人這份蓋掉；緊急聯絡卡、通知設定也都和最新的合併）
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: current, error: readErr } = await admin.from("profiles").select(SETUP_COLUMNS).eq("id", elderId).maybeSingle();
    if (readErr || !current) {
      console.error("[family-setup] read:", readErr);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
    const cur = current as Row;
    const patch: Row = {};
    if (body.chronic_conditions !== undefined) patch.chronic_conditions = body.chronic_conditions;
    if (body.alert_thresholds !== undefined) patch.alert_thresholds = body.alert_thresholds;
    if (body.medications !== undefined) {
      const meds = (Array.isArray(cur.medications) ? cur.medications : []) as ProfileMedication[];
      patch.medications = mergeFamilyMedications(
        meds,
        body.medications as ProfileMedication[],
        body.medications_base?.map((m) => ({ name: m.name, added_at: m.added_at ?? undefined })),
      );
    }
    if (body.emergency_contact !== undefined) {
      patch.emergency_contact = mergeEmergencyPatch((cur.emergency_contact as never) ?? null, body.emergency_contact);
    }
    if (body.daily_checkin !== undefined) {
      const ns = (cur.notification_settings ?? {}) as Row;
      patch.notification_settings = {
        ...ns,
        daily_checkin: nextCheckinSetting(ns.daily_checkin, body.daily_checkin as { on: boolean; deadline: (typeof CHECKIN_DEADLINES)[number] }),
      };
    }

    const prev = (cur.updated_at as string | null) ?? null;
    const stamp = new Date(Math.max(Date.now(), prev ? new Date(prev).getTime() + 1 : 0)).toISOString();
    const update = admin.from("profiles").update({ ...patch, updated_at: stamp }).eq("id", elderId);
    const { data, error } = await (prev === null ? update.is("updated_at", null) : update.eq("updated_at", prev))
      .select(SETUP_COLUMNS)
      .maybeSingle();
    if (error) {
      console.error("[family-setup] update:", error);
      return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
    }
    if (data) {
      after(() => notifyElderOfSetup(access, parts));
      return NextResponse.json({ profile: setupProfile(data as Row) });
    }
  }
  return NextResponse.json({ error: "現在有點忙，請再按一次" }, { status: 409 });
}
