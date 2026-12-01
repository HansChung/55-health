// 名片夾的 API 共用：未登入（401）、後台關掉（503）或方案不夠（403）就擋下來
import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadAsker } from "@/lib/ai/ask-quota-server";
import { blockedResponse } from "@/lib/plan-access-server";

export async function holderGate() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, blocked: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const { access } = await loadAsker(user.id, user.email);
  return { user, blocked: blockedResponse(access, "business_card") };
}

export const holderNotReady = () => NextResponse.json({ error: "名片夾還沒準備好" }, { status: 503 });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);
