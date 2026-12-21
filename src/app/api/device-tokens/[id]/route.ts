// DELETE → 取消連結（「我的 → 已連結的裝置」一個一個取消）；只能取消自己的
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { NOT_READY, missingDeviceTable, revokeDeviceToken } from "@/lib/device-token-server";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  const id = (await ctx.params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "找不到這個裝置" }, { status: 404 });
  try {
    const revoked = await revokeDeviceToken(createSupabaseAdmin(), user.id, id);
    return revoked ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "找不到這個裝置" }, { status: 404 });
  } catch (e) {
    if (missingDeviceTable((e as { cause?: { code?: string; message?: string } }).cause)) return NOT_READY();
    console.error("[api] device-tokens revoke:", e);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
}
