import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { isDeleteConfirmed } from "@/lib/account-deletion";
import { cancelStripeSubscriptions, removeUserFiles } from "@/lib/account-deletion-server";
import { appleConfig } from "@/lib/apple-login";
import { revokeAppleForUser } from "@/lib/apple-login-server";

// 刪除自己的帳號（我的 → 刪除帳號）。App Store 5.1.1(v) 規定 App 裡要能自己刪。
// 檔案多的話要一點時間
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "請先登入" }, { status: 401 });

  let body: { confirm?: unknown } = {};
  try { body = await req.json(); } catch { /* 下面當作沒確認 */ }
  if (!isDeleteConfirmed(body.confirm)) {
    return NextResponse.json({ error: "請打「刪除」兩個字確認" }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin, stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();
  // 管理員自己刪掉就沒人能進後台：先請另一位管理員拿掉權限
  if (profile?.is_admin) {
    return NextResponse.json({ error: "管理員帳號不能在這裡刪除，請先在後台拿掉管理員權限。" }, { status: 403 });
  }

  // ① 先停訂閱：停不掉就不刪，免得帳號沒了還在扣款
  try {
    await cancelStripeSubscriptions((profile?.stripe_customer_id as string | null) ?? null, user.email ?? null);
  } catch (e) {
    console.error("[account-delete] stripe", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "訂閱沒辦法停掉，帳號還沒刪。請稍後再試，或寫信給我們。" }, { status: 502 });
  }

  // ② 檔案（盡量刪）
  await removeUserFiles(admin, user.id);

  // ③ 用 Apple 登入過的話，撤銷暖暖的 Apple 授權（App Store 5.1.1(v)）。撤銷不了不擋刪除（記 log）
  await revokeAppleForUser(admin, appleConfig(), user.id).catch((e) =>
    console.warn("[account-delete] apple revoke", e instanceof Error ? e.message : e)
  );

  // ④ 帳號：資料表跟著刪（on delete cascade／set null）
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account-delete] auth", error.message);
    return NextResponse.json({ error: "刪除沒有成功，請稍後再試一次。" }, { status: 500 });
  }

  // 這台裝置的登入 cookie 也清掉
  await supabase.auth.signOut().catch(() => undefined);
  return NextResponse.json({ ok: true });
}
