// ────────────────────────────────────────────────
// 用藥清單的單一動作：伺服器讀最新的清單再改，不用手機上可能過期的那份整包蓋回去
// POST { action: "take", name, added_at?, time? }  → 標記這一次吃了（time 不給＝今天全部）
// POST { action: "add", medications: [...] }       → 把拍藥袋讀到的藥接在後面
// → { profile }
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServer } from "@/lib/supabase/server";
import { MedicationListSchema } from "@/lib/medication-schema";
import { applyMedicationAction } from "@/lib/medication-take-server";

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("take"),
    name: z.string().max(200),
    added_at: z.string().max(40).optional(),
    time: z.string().max(10).optional(),
  }),
  z.object({ action: z.literal("add"), medications: MedicationListSchema.min(1) }),
]);

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  const body = parsed.data;

  // 讀最新清單 → 改 → 沒人搶先才寫回（規則在 medication-take-server.ts，小工具／Siri 也用同一份）
  const result = await applyMedicationAction(supabase, user.id, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ profile: result.profile });
}
