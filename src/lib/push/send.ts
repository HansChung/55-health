import webpush from "web-push";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { isApnsConfigured, sendApns, type ApnsEnvironment } from "./apns";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  /** 只有 iPhone App 用：通知上的按鈕（PUSH_CATEGORIES） */
  category?: string;
};

type Admin = ReturnType<typeof createSupabaseAdmin>;

function configureVapid(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:noreply@nuan55.com";
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export function isWebPushConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  return Boolean(publicKey && process.env.VAPID_PRIVATE_KEY);
}

/** 網頁推播（VAPID）或 iPhone App 的 Apple 推播（APNs），有一種設好就能發 */
export function isPushConfigured(): boolean {
  return isWebPushConfigured() || isApnsConfigured();
}

export function getVapidPublicKey(): string | null {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || null;
}

/** native_push_tokens 還沒建（沒跑 add-native-push-tokens.sql）→ 當作沒有 iPhone App 的 token */
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /native_push_tokens|schema cache/i.test(error.message ?? "")));
}

/**
 * 這些人裡誰有任何一種推播（網頁訂閱或 iPhone App 的 token）。
 * 讀網頁訂閱失敗就丟錯（呼叫端各自決定要停還是改寄 Email）；iPhone 的表還沒建就當作沒有。
 */
export async function usersWithPush(admin: Admin, userIds: string[], chunk = 200): Promise<Set<string>> {
  const result = new Set<string>();
  for (let i = 0; i < userIds.length; i += chunk) {
    const ids = userIds.slice(i, i + chunk);
    const [web, native] = await Promise.all([
      admin.from("push_subscriptions").select("user_id").in("user_id", ids),
      isApnsConfigured()
        ? admin.from("native_push_tokens").select("user_id").in("user_id", ids)
        : Promise.resolve({ data: [] as { user_id: string }[], error: null }),
    ]);
    if (web.error) throw web.error;
    for (const s of (web.data ?? []) as { user_id: string }[]) result.add(s.user_id);
    if (native.error && !isMissingTable(native.error)) throw native.error;
    for (const s of (native.data ?? []) as { user_id: string }[]) result.add(s.user_id);
  }
  return result;
}

async function sendWebPush(supabase: Admin, userId: string, payload: PushPayload): Promise<{ sent: number; removed: number }> {
  if (!configureVapid()) return { sent: 0, removed: 0 };
  const { data: rows, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);

  if (error) {
    console.error("[push] 讀取訂閱失敗:", error);
    return { sent: 0, removed: 0 };
  }

  let sent = 0;
  let removed = 0;
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "nuannuan-alert",
  });

  for (const row of rows ?? []) {
    try {
      await webpush.sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        },
        body,
        { TTL: 60 * 60 * 12 }
      );
      sent += 1;
    } catch (e: unknown) {
      const status = (e as { statusCode?: number })?.statusCode;
      // 410/404 = 訂閱失效
      if (status === 404 || status === 410) {
        await supabase.from("push_subscriptions").delete().eq("id", row.id);
        removed += 1;
      } else {
        console.warn("[push] 發送失敗:", status, e);
      }
    }
  }
  return { sent, removed };
}

async function sendNativePush(supabase: Admin, userId: string, payload: PushPayload): Promise<{ sent: number; removed: number }> {
  if (!isApnsConfigured()) return { sent: 0, removed: 0 };
  const { data: rows, error } = await supabase
    .from("native_push_tokens")
    .select("id, token, environment")
    .eq("user_id", userId);
  if (error) {
    if (!isMissingTable(error)) console.error("[push] 讀取 iPhone token 失敗:", error);
    return { sent: 0, removed: 0 };
  }
  const list = (rows ?? []) as { id: string; token: string; environment: ApnsEnvironment | null }[];
  if (list.length === 0) return { sent: 0, removed: 0 };

  const outcomes = await sendApns(
    list.map((r) => ({ token: r.token, environment: r.environment })),
    { title: payload.title, body: payload.body, url: payload.url || "/", tag: payload.tag || "nuannuan-alert", category: payload.category }
  );
  let sent = 0;
  let removed = 0;
  for (const o of outcomes) {
    const row = list.find((r) => r.token === o.token);
    if (!row) continue;
    if (o.deliveredVia) {
      sent += 1;
      // 第一次送成功（或換了環境）→ 記下來，下次不用先試錯的那邊
      if (row.environment !== o.deliveredVia) {
        await supabase.from("native_push_tokens").update({ environment: o.deliveredVia }).eq("id", row.id);
      }
    } else if (o.remove) {
      await supabase.from("native_push_tokens").delete().eq("id", row.id);
      removed += 1;
    }
  }
  return { sent, removed };
}

/** 對單一使用者的所有裝置發送通知（網頁推播＋iPhone App）；失效的訂閱、token 會自動刪除 */
export async function sendPushToUser(
  userId: string,
  payload: PushPayload
): Promise<{ sent: number; removed: number }> {
  if (!isPushConfigured()) return { sent: 0, removed: 0 };
  const supabase = createSupabaseAdmin();
  const [web, native] = await Promise.all([
    sendWebPush(supabase, userId, payload),
    sendNativePush(supabase, userId, payload).catch((e) => {
      console.error("[push] iPhone 推播失敗:", e);
      return { sent: 0, removed: 0 };
    }),
  ]);
  return { sent: web.sent + native.sent, removed: web.removed + native.removed };
}
