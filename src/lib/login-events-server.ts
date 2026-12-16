// ────────────────────────────────────────────────
// 第三方登入（LINE、Google、Apple）每一步記一筆到 app_events（Vercel Hobby 的日誌只留 1 小時）
// 只記代碼、步驟、瀏覽器類別，不記 LINE id／Google id／Email。寫不進去也不影響登入
// ────────────────────────────────────────────────
import { createSupabaseAdmin } from "@/lib/supabase/server";

export type LoginEventName =
  | "line_login_start" | "line_login_ok" | "line_login_failed"
  | "google_direct_start" | "google_direct_ok" | "google_direct_failed"
  | "apple_login_ok" | "apple_login_failed";

export async function recordLoginEvent(
  name: LoginEventName,
  detail: Record<string, string | boolean | null>,
  userId: string | null = null
): Promise<void> {
  try {
    await createSupabaseAdmin().from("app_events").insert({
      kind: name.endsWith("_failed") ? "error" : "usage",
      name,
      detail,
      path: name.startsWith("google") ? "/api/auth/google" : name.startsWith("apple") ? "/api/auth/apple" : "/api/auth/line",
      user_id: userId,
    });
  } catch (e) {
    console.warn("[login-events]", e instanceof Error ? e.message : e);
  }
}
