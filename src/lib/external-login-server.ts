// ────────────────────────────────────────────────
// 第三方登入（LINE、Apple）共用：讓這個請求以某個暖暖帳號登入
// 用 Supabase 管理 API 產生一次性的登入連結，在伺服器上直接換成 session，寫進回應的 cookie（不寄信）。
// iPhone App 裡是 WebView 自己發的請求，cookie 就留在 App 裡
// ────────────────────────────────────────────────
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";

type Admin = ReturnType<typeof createSupabaseAdmin>;
type ServerClient = Awaited<ReturnType<typeof createSupabaseServer>>;

export async function signInUserId(admin: Admin, server: ServerClient, userId: string): Promise<void> {
  const { data: u, error: getErr } = await admin.auth.admin.getUserById(userId);
  const email = u?.user?.email as string | undefined;
  if (getErr || !email) throw new Error(`load user for login failed: ${getErr?.message ?? "no email"}`);
  // 同一個帳號同時登入（長輩連點兩下、兩支手機）：新產生的登入碼會讓舊的失效，失效的那邊稍等再產生一次
  for (let attempt = 0; ; attempt++) {
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link?.properties?.hashed_token as string | undefined;
    if (linkErr || !tokenHash) throw new Error(`generate login link failed: ${linkErr?.message ?? "no token"}`);
    const { error } = await server.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (!error) return;
    if (attempt >= 4 || !/invalid|expired/i.test(error.message)) throw new Error(`login session failed: ${error.message}`);
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 450));
  }
}

/** 給 iPhone App 的原生登入用的 nonce（隨機、只用一次）：存在 httpOnly cookie，伺服器驗 token 時比對 */
export function randomNonce(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
}

/** 只有很短的時間有效；回傳給 cookie 設定 */
export const NATIVE_NONCE_MAX_AGE = 10 * 60;
