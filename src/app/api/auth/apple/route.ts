// ────────────────────────────────────────────────
// Apple 登入狀態（「我的」→ 登入方式）
// GET → { configured, linked, email, canUnlink }
// DELETE → 解除連結（先撤銷 Apple 授權）。只能用 Apple 登入的帳號（沒有收得到信的 Email）不能解除，不然就登不進來了
// ────────────────────────────────────────────────
import { NextResponse } from "next/server";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { appleConfig, isAppleRelayEmail } from "@/lib/apple-login";
import { isPlaceholderEmail } from "@/lib/line-login";
import { appleAccountOf, revokeAppleForUser } from "@/lib/apple-login-server";

/** 帳號的 Email 是 placeholder 或 Apple 轉寄地址：拿掉 Apple 就可能再也登不進來 */
function appleOnly(email: string | null | undefined): boolean {
  return !email || isPlaceholderEmail(email) || isAppleRelayEmail(email);
}

export async function GET() {
  const configured = Boolean(appleConfig());
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ configured, linked: false });
  try {
    const account = await appleAccountOf(createSupabaseAdmin(), user.id);
    return NextResponse.json({
      configured,
      linked: Boolean(account),
      email: account?.is_private_email ? null : account?.email ?? null,
      canUnlink: Boolean(account) && !appleOnly(user.email),
    });
  } catch (e) {
    // 還沒跑 add-apple-login.sql：當作沒有連結
    console.warn("[apple-login] status:", e instanceof Error ? e.message : e);
    return NextResponse.json({ configured, linked: false });
  }
}

export async function DELETE() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });
  if (appleOnly(user.email)) {
    return NextResponse.json({ error: "這個帳號是用 Apple 登入的，解除連結就登不進來了" }, { status: 409 });
  }
  const admin = createSupabaseAdmin();
  await revokeAppleForUser(admin, appleConfig(), user.id);
  const { error } = await admin.from("apple_accounts").delete().eq("user_id", user.id);
  if (error) {
    console.error("[apple-login] unlink:", error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
