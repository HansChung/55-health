// 旅遊地圖的 API 共用：未登入（401）、後台關掉（503）或方案不夠（403）就擋下來
import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadAsker } from "@/lib/ai/ask-quota-server";
import { blockedResponse } from "@/lib/plan-access-server";

export async function travelMapGate() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, blocked: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const { access } = await loadAsker(user.id, user.email);
  return { user, blocked: blockedResponse(access, "travel_map") };
}

export const pinsNotReady = () => NextResponse.json({ error: "世界地圖還在準備中" }, { status: 503 });
