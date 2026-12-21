"use client";

import { useEffect, useState } from "react";
import { defaultPlanSettings, pricingFeatures, type PlanSettings, type SubscriptionTier } from "@/lib/plan-settings";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { usePaymentsHidden } from "@/lib/native-app";

// 每個方案列的項目照後台「方案與次數」（載入前先用預設值）
// 2026-12-15 起只有兩階：免費版、專業版（標準版不再販售）
const PLANS: { id: SubscriptionTier; name: string; price: number; color: string; popular?: boolean }[] = [
  { id: "free", name: "免費版", price: 0, color: "#94a3b8" },
  { id: "pro", name: "專業版", price: 399, color: "#f59e0b", popular: true },
];

export default function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlanSettings>(defaultPlanSettings);
  useEffect(() => {
    fetch("/api/plan-settings", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { settings?: PlanSettings } | null) => { if (d?.settings) setSettings(d.settings); })
      .catch(() => undefined);
  }, []);
  const supabase = createSupabaseBrowser();
  const toast = useToast();
  // 網站不收費（payments.ts，預設）或 iPhone App 裡（App Store 3.1.1）：有人點到舊連結就只給「回首頁」
  const noPay = usePaymentsHidden();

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

  if (noPay) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 32, textAlign: "center", background: "var(--bg)" }}>
        <div style={{ fontSize: "var(--fs-lg)", color: "var(--ink-2)", lineHeight: 1.6 }}>目前不開放付費訂閱，這一頁看不到了。</div>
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
              <button
                onClick={() => p.id !== "free" && subscribe(p.id)}
                disabled={p.id === "free" || loading === p.id}
                style={{
                  width: "100%", marginTop: 32, padding: "16px",
                  background: p.id === "free" ? "#E8DCC8" : p.color,
                  color: p.id === "free" ? "#6B5848" : "#fff",
                  border: "none", borderRadius: 999,
                  fontSize: 16, fontWeight: 700,
                  cursor: p.id === "free" ? "default" : "pointer",
                  opacity: loading === p.id ? 0.6 : 1,
                }}
              >
                {p.id === "free" ? "目前方案" : loading === p.id ? "處理中…" : "立即訂閱"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
