// DELETE（Authorization: Bearer 裝置權杖）→ 撤銷自己這個權杖。
// iPhone App 登出、或同一支手機換人登入時由原生程式呼叫：那時舊帳號的網頁登入可能已經不在了，只剩權杖本身。
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { authenticateDevice, revokeDeviceToken } from "@/lib/device-token-server";

export async function DELETE(req: NextRequest) {
  const admin = createSupabaseAdmin();
  const auth = await authenticateDevice(admin, req.headers.get("authorization"));
  // 已經失效的權杖：當作撤銷成功（原生那邊照樣清掉）
  if (!auth.ok) return auth.response.status === 401 ? NextResponse.json({ ok: true }) : auth.response;
  try {
    await revokeDeviceToken(admin, auth.auth.userId, auth.auth.tokenId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api] device revoke self:", e);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
}
