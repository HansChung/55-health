// ────────────────────────────────────────────────
// Google 登入走哪一條路：GET → { direct }（沒登入也能問）
// direct＝伺服器有 GOOGLE_LOGIN_CLIENT_ID／SECRET，走 /api/auth/google/start（同意畫面顯示 nuan55.com）；
// 否則登入畫面沿用 Supabase 的 signInWithOAuth
// ────────────────────────────────────────────────
import { NextResponse } from "next/server";
import { googleConfig } from "@/lib/google-login";

export async function GET() {
  return NextResponse.json({ direct: Boolean(googleConfig()) });
}
