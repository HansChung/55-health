// Stripe 的訂閱管理頁（改方案、取消、換信用卡都在那裡；Stripe 後台 → Settings → Billing → Customer portal 要先開）
import type Stripe from "stripe";
import { isLiveStatus } from "./stripe-subscription";

export function appUrl(path: string): string {
  return `${(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "")}${path}`;
}

export async function portalUrl(stripe: Stripe, customerId: string): Promise<string> {
  const session = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: appUrl("/pricing") });
  return session.url;
}

/**
 * 這位會員現在有沒有還在扣款的訂閱
 * 只認資料庫記的訂閱、Stripe 客戶（webhook 用 user_id 對過才寫進來的）；
 * 不用 Email 找：結帳時填的 Email 可以是別人的，用 Email 對到的客戶不一定是他本人，會把別人的訂閱管理頁交給他
 * Stripe 連不上會丟錯（不知道就不放行，免得開出第二份訂閱）；訂閱已被刪掉才當作沒有
 */
export async function findLiveSubscription(
  stripe: Stripe,
  opts: { subscriptionId: string | null; customerId: string | null },
): Promise<Stripe.Subscription | null> {
  if (opts.subscriptionId) {
    try {
      const sub = await stripe.subscriptions.retrieve(opts.subscriptionId);
      if (isLiveStatus(sub.status)) return sub;
    } catch (e) {
      if ((e as { code?: string })?.code !== "resource_missing") throw e;
    }
  }
  if (!opts.customerId) return null;
  const { data } = await stripe.subscriptions.list({ customer: opts.customerId, status: "all", limit: 20 });
  return data.find((s) => isLiveStatus(s.status)) ?? null;
}
