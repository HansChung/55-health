// ────────────────────────────────────────────────
// 裝置權杖（App 裡的網頁用，要登入）
// GET  → { devices }：「我的 → 已連結的裝置」（小工具、Siri、手錶）
// POST { kind, label? } → { token, id }：iPhone App 登入後發一個給小工具／Siri（明碼只回這一次，交給原生存進 Keychain）
// ────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { DEVICE_KINDS, normalizeDeviceLabel, type DeviceKind } from "@/lib/device-token";
import { NOT_READY, issueDeviceToken, listDeviceTokens, missingDeviceTable } from "@/lib/device-token-server";

const Body = z.object({
  kind: z.enum(DEVICE_KINDS as [DeviceKind, ...DeviceKind[]]),
  label: z.string().max(200).optional(),
});

function failed(e: unknown, what: string) {
  const cause = (e as { cause?: { code?: string; message?: string } })?.cause;
  if (missingDeviceTable(cause)) return NOT_READY();
  console.error(`[api] device-tokens ${what}:`, e);
  return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
}

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  try {
    return NextResponse.json({ devices: await listDeviceTokens(createSupabaseAdmin(), user.id) });
  } catch (e) {
    return failed(e, "list");
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  try {
    const issued = await issueDeviceToken(
      createSupabaseAdmin(),
      user.id,
      parsed.data.kind,
      normalizeDeviceLabel(parsed.data.label, parsed.data.kind)
    );
    return NextResponse.json({ ...issued, userId: user.id }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failed(e, "issue");
  }
}
