"use client";

// 網站不收費時（payments.ts，預設）的 /pricing：「方案與使用次數」說明，沒有價格、沒有付款按鈕。
// 次數照後台「方案與次數」目前的設定（usageRows），登入的人另外看到自己現在是哪個方案。
import type { CSSProperties } from "react";
import { tierLabel, usageRows, type PlanSettings, type SubscriptionTier } from "@/lib/plan-settings";

const SHOWN: SubscriptionTier[] = ["free", "pro"];

export function UsagePlans({ settings, tier, promoUntil, signedIn }: {
  settings: PlanSettings;
  tier: SubscriptionTier | "admin" | null;
  promoUntil: string | null;
  signedIn: boolean;
}) {
  const rows = usageRows(settings, SHOWN);
  const mine = tier && tier !== "admin" ? tierLabel(tier) : tier === "admin" ? "管理員（全部都能用）" : null;
  const until = promoUntil ? promoUntil.slice(0, 10).replaceAll("-", "/") : null;

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--ink)", padding: "max(20px, env(safe-area-inset-top)) 18px 64px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <a href="/" style={backLink}>← 回到暖暖</a>
        <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: "20px 0 12px" }}>方案與使用次數</h1>

        <div role="note" style={{ ...card, border: "2px solid var(--primary)" }}>
          <p style={{ ...text, fontWeight: 800, margin: 0 }}>暖暖不收費，也沒有付費訂閱。</p>
          <p style={text}>
            每個人都是「免費版」，大部分功能都能用。「專業版」是我們在活動（例如研學團）時開放給參加的會員，次數比較多，也能做出遊回憶影片、遊記 MV、用自己的聲音念故事。
          </p>
          <p style={text}>拿到兌換碼的話，到「我的 → 方案 → 輸入兌換碼」輸入就可以。</p>
          {signedIn && mine && (
            <p style={{ ...text, fontWeight: 800, color: "var(--primary-deep)" }}>
              你現在是：{mine}{until && tier !== "free" ? `（到 ${until}）` : ""}
            </p>
          )}
        </div>

        <h2 style={{ fontSize: "var(--fs-xl)", fontWeight: 800, color: "var(--primary-deep)", margin: "32px 0 6px" }}>可以用幾次</h2>
        <p style={{ ...text, color: "var(--ink-2)", marginTop: 0 }}>每天的次數在台灣時間半夜 12 點重新計算，每月的在每個月 1 號。</p>

        {rows.map((r) => (
          <div key={r.key} style={card}>
            <h3 style={{ fontSize: "var(--fs-lg)", fontWeight: 700, margin: 0, lineHeight: 1.4 }}>
              {r.label}<span style={{ fontSize: "var(--fs-sm)", fontWeight: 600, color: "var(--ink-2)", marginLeft: 8 }}>{r.period}</span>
            </h3>
            {r.note && <p style={{ ...text, fontSize: "var(--fs-sm)", color: "var(--ink-2)", margin: "4px 0 0" }}>{r.note}</p>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px", marginTop: 10 }}>
              {SHOWN.map((t) => (
                <div key={t} style={{ fontSize: "var(--fs-base)", whiteSpace: "nowrap" }}>
                  <span style={{ color: "var(--ink-2)" }}>{tierLabel(t)}：</span>
                  <strong style={{ color: r.values[t] === "沒有" ? "var(--ink-3, #9a8a7a)" : "var(--ink)" }}>{r.values[t]}</strong>
                </div>
              ))}
            </div>
          </div>
        ))}

        <p style={{ ...text, color: "var(--ink-2)" }}>
          用完了暖暖會告訴你，隔天（或下個月）就能再用。其他像報平安、用藥提醒、家人連結、緊急聯絡卡，沒有次數限制。
        </p>
        <a href="/faq" style={{ ...backLink, marginRight: 20 }}>看常見問題</a>
        <a href="/" style={backLink}>← 回到暖暖</a>
      </div>
    </main>
  );
}

const card: CSSProperties = {
  background: "#fff", borderRadius: 18, padding: "16px 18px", marginTop: 12,
  boxShadow: "0 2px 10px rgba(75, 50, 30, 0.06)", border: "1px solid var(--line)",
};
const text: CSSProperties = { fontSize: "var(--fs-base)", lineHeight: 1.65, margin: "10px 0 0" };
const backLink: CSSProperties = { display: "inline-block", fontSize: "var(--fs-base)", fontWeight: 700, color: "var(--primary-deep)", textDecoration: "none", marginTop: 16 };
