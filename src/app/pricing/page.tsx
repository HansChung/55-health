"use client";

import { useEffect, useState } from "react";
import { defaultPlanSettings, pricingFeatures, type PlanSettings, type SubscriptionTier } from "@/lib/plan-settings";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsIosApp, usePaymentsHidden } from "@/lib/native-app";
import { UsagePlans } from "./usage-plans";

// 每個方案列的項目照後台「方案與次數」（載入前先用預設值）
// 2026-12-15 起只有兩階：免費版、專業版（標準版不再販售）
const PLANS: { id: SubscriptionTier; name: string; price: number; color: string; popular?: boolean }[] = [
  { id: "free", name: "免費版", price: 0, color: "#94a3b8" },
  { id: "pro", name: "專業版", price: 399, color: "#f59e0b", popular: true },
];

export default function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlanSettings>(defaultPlanSettings);
  const [me, setMe] = useState<{ tier: SubscriptionTier | "admin" | null; promoUntil: string | null; signedIn: boolean }>({ tier: null, promoUntil: null, signedIn: false });
  const supabase = createSupabaseBrowser();
  // 有沒有在 Stripe 付款訂閱（有的話改方案、取消都到 Stripe 的訂閱管理頁）
  const [paying, setPaying] = useState(false);
  useEffect(() => {
    fetch("/api/profile", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { profile?: { stripe_subscription_id?: string | null } } | null) => {
        setPaying(Boolean(d?.profile?.stripe_subscription_id));
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    fetch("/api/plan-settings", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { settings?: PlanSettings; tier?: SubscriptionTier | "admin"; promoUntil?: string | null } | null) => {
        if (d?.settings) setSettings(d.settings);
        if (d?.tier) setMe((m) => ({ ...m, tier: d.tier ?? null, promoUntil: d.promoUntil ?? null }));
      })
      .catch(() => undefined);
    supabase.auth.getUser().then(({ data }) => setMe((m) => ({ ...m, signedIn: Boolean(data.user) }))).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toast = useToast();
  // iPhone App 裡（App Store 3.1.1）：有人點到舊連結就只給「回首頁」
  // 網站不收費（payments.ts，預設）：改成「方案與使用次數」說明，沒有價格、沒有付款按鈕
  const iosApp = useIsIosApp();
  const noPay = usePaymentsHidden();

  const openPortal = async () => {
    setLoading("portal");
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const { url, error } = await res.json();
      if (error) throw new Error(error);
      window.location.href = url;
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "訂閱管理頁暫時打不開，請稍後再試。");
      setLoading(null);
    }
  };

  const subscribe = async (plan: string) => {
    setLoading(plan);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("請先登入再選擇方案喔。");
      setLoading(null);
      return;
    }
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const { url, error } = await res.json();
      if (error) throw new Error(error);
      window.location.href = url;
    } catch (e) {
      console.error("結帳失敗:", e);
      toast.error("結帳沒成功，請稍後再試一次。");
      setLoading(null);
    }
  };

  if (noPay && !iosApp) {
    return <UsagePlans settings={settings} tier={me.tier} promoUntil={me.promoUntil} signedIn={me.signedIn} />;
  }

  if (noPay) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 32, textAlign: "center", background: "var(--bg)" }}>
        <div style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)", lineHeight: 1.6 }}>這一頁在 App 裡看不到。</div>
        <a href="/" className="btn-primary" style={{ textDecoration: "none", minWidth: 200 }}>回首頁</a>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(180deg, #FFF3DF 0%, #FAF5EC 100%)",
      padding: "60px 24px", fontFamily: "system-ui, -apple-system, sans-serif",
    }}>
      <div style={{ maxWidth: 1000, margin: "0 auto", textAlign: "center" }}>
        <h1 style={{ fontSize: 48, fontWeight: 800, color: "#3D2E20", letterSpacing: "-1px", margin: 0 }}>
          選擇方案
        </h1>
        <p style={{ fontSize: 18, color: "#6B5848", marginTop: 12 }}>
          隨時可以升級或取消，無綁約
        </p>
        {paying && (
          <button
            type="button"
            onClick={openPortal}
            disabled={loading === "portal"}
            style={{
              marginTop: 16, padding: "14px 28px", minHeight: 52, borderRadius: 999,
              background: "#fff", color: "#3D2E20", border: "2px solid #E8845A",
              fontSize: 17, fontWeight: 700, cursor: "pointer",
            }}
          >
            {loading === "portal" ? "打開中…" : "管理我的訂閱（改方案、取消、換信用卡）"}
          </button>
        )}

        {/* 測試版說明：測試期間大部分功能開放給免費會員 */}
        <div role="note" style={{
          margin: "28px auto 0", maxWidth: 640, textAlign: "left",
          background: "#fff", border: "2px solid #f59e0b", borderRadius: 20,
          padding: "18px 22px", boxShadow: "0 4px 16px rgba(75, 50, 30, 0.06)",
        }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: "#3D2E20" }}>🧪 目前是測試版</div>
          <p style={{ fontSize: 17, color: "#3D2E20", lineHeight: 1.7, margin: "8px 0 0" }}>
            測試期間，大部分功能都免費開放給所有會員，歡迎多用、多告訴我們哪裡不好用。方案內容和價格之後可能會調整，調整前會先通知大家。
          </p>
        </div>

        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 24, marginTop: 40, maxWidth: 720, marginLeft: "auto", marginRight: "auto",
        }}>
          {PLANS.map((p) => (
            <div key={p.id} style={{
              background: "#fff", borderRadius: 24, padding: 32,
              border: p.popular ? `3px solid ${p.color}` : "1px solid #ECDFC8",
              position: "relative", textAlign: "left",
              boxShadow: p.popular ? "0 12px 32px rgba(75, 50, 30, 0.15)" : "0 4px 16px rgba(75, 50, 30, 0.05)",
            }}>
              {p.popular && (
                <div style={{
                  position: "absolute", top: -14, right: 24,
                  background: p.color, color: "#fff",
                  padding: "6px 14px", borderRadius: 999,
                  fontSize: 12, fontWeight: 700,
                }}>最熱門</div>
              )}
              <div style={{ fontSize: 14, color: p.color, fontWeight: 700, letterSpacing: 1 }}>
                {p.name.toUpperCase()}
              </div>
              <div style={{ marginTop: 16, display: "flex", alignItems: "baseline", gap: 6 }}>
                <span style={{ fontSize: 48, fontWeight: 800, color: "#3D2E20" }}>NT$ {p.price}</span>
                <span style={{ fontSize: 16, color: "#6B5848" }}>/月</span>
              </div>
              <ul style={{ marginTop: 24, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
                {pricingFeatures(settings, p.id).map((f) => (
                  <li key={f} style={{ display: "flex", gap: 10, fontSize: 15, color: "#3D2E20" }}>
                    <span style={{ color: p.color }}>✓</span> {f}
                  </li>
                ))}
              </ul>
              {(() => {
                const current = (me.tier ?? "free") === p.id;
                // 已經在付款訂閱：換方案、改回免費都到 Stripe 訂閱管理頁（不會多開一份重複扣款）
                const action = current ? null : paying ? openPortal : p.id === "free" ? null : () => subscribe(p.id);
                const label = current ? "目前方案"
                  : loading === p.id || (paying && loading === "portal") ? "處理中…"
                  : paying ? (p.id === "free" ? "取消訂閱" : "改成這個方案")
                  : p.id === "free" ? "免費使用" : "立即訂閱";
                return (
                  <button
                    onClick={() => action?.()}
                    disabled={!action || loading !== null}
                    style={{
                      width: "100%", marginTop: 32, padding: "16px", minHeight: 52,
                      background: !action ? "#E8DCC8" : p.color,
                      color: !action ? "#6B5848" : "#fff",
                      border: "none", borderRadius: 999,
                      fontSize: 16, fontWeight: 700,
                      cursor: !action ? "default" : "pointer",
                      opacity: loading === p.id ? 0.6 : 1,
                    }}
                  >
                    {label}
                  </button>
                );
              })()}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
