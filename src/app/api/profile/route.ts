import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { z } from "zod";
import { MedicationListSchema } from "@/lib/medication-schema";
import { mergeEmergencyPatch } from "@/lib/emergency-card";
import { mergeNotificationSettings } from "@/lib/notification-settings-merge";
import { AlertThresholdsSchema } from "@/lib/alert-thresholds-schema";

const PatchSchema = z.object({
  display_name: z.string().min(1).max(50).optional(),
  age: z.number().int().min(1).max(120).nullable().optional(),
  gender: z.enum(["male", "female", "other"]).nullable().optional(),
  height_cm: z.number().int().min(50).max(250).nullable().optional(),
  weight_kg: z.number().min(20).max(300).nullable().optional(),
  calorie_goal: z.number().int().min(800).max(5000).optional(),
  voice_tone: z.enum(["warm", "strict", "grandchild"]).optional(),
  font_scale: z.enum(["base", "lg"]).optional(),
  high_contrast: z.boolean().optional(),
  chronic_conditions: z.array(z.string()).optional(),
  medications: MedicationListSchema.optional(),
  notification_settings: z.record(z.string(), z.any()).optional(),
  alert_thresholds: AlertThresholdsSchema.optional(),
  // 緊急聯絡卡（聯絡人、血型、過敏、備註）：形狀和長度在 mergeEmergencyPatch 整理，這裡只擋太大的
  emergency_contact: z.record(z.string(), z.unknown()).nullable().optional()
    .refine((v) => v == null || JSON.stringify(v).length <= 2000, "太長了"),
});

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) { console.error("[api] DB error:", error); return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }); }
  return NextResponse.json({ profile: data });
}

export async function PATCH(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  let body;
  try {
    body = PatchSchema.parse(await req.json());
  } catch (e) {
    console.error("[api] 格式錯誤:", e); return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }

  const patch: Record<string, unknown> = { ...body };
  if (body.emergency_contact !== undefined || body.notification_settings !== undefined) {
    // 兩個欄位都要跟現在存的合併，先讀（讀不到就不存：把「讀失敗」當成「原本是空的」會把資料洗掉）
    const { data: current, error: readError } = await supabase.from("profiles").select("emergency_contact, notification_settings").eq("id", user.id).maybeSingle();
    if (readError) { console.error("[api] DB error:", readError); return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }); }
    // 舊版程式只送 { name, phone }：只換第一位聯絡人，血型、過敏照舊
    if (body.emergency_contact !== undefined) {
      patch.emergency_contact = mergeEmergencyPatch(current?.emergency_contact ?? null, body.emergency_contact);
    }
    // 通知設定只換送來的項目：拿著舊資料的畫面存一個開關，不會把別處剛開的報平安、天氣洗掉
    if (body.notification_settings !== undefined) {
      patch.notification_settings = mergeNotificationSettings(current?.notification_settings ?? null, body.notification_settings);
    }
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", user.id)
    .select()
    .single();

  if (error) { console.error("[api] DB error:", error); return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }); }
  return NextResponse.json({ profile: data });
}
