import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push/send";

/** 同一個人一分鐘最多一次（每個執行個體各算；只是怕連按，不是安全機制） */
const lastSent = new Map<string, number>();
const GAP_MS = 60_000;

/**
 * 「提醒通知」打開手機通知後，馬上送一則給自己：確認收得到（戴 Apple Watch 的話手錶也會響）。
 * 只送給登入的這個人自己的裝置。
 */
export async function POST() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  const now = Date.now();
  if (now - (lastSent.get(user.id) ?? 0) < GAP_MS) {
    return NextResponse.json({ error: "剛剛送過了，等一分鐘再試" }, { status: 429 });
  }
  lastSent.set(user.id, now);

  const { sent } = await sendPushToUser(user.id, {
    title: "🔔 通知開好了",
    body: "以後報平安、吃藥、家人留言，暖暖都會這樣告訴你。",
    url: "/",
    tag: "push-test",
  });
  return NextResponse.json({ sent });
}
