"use client";

// 使用 AI 功能前的同意畫面（App Store 5.1.2(i)）。page.tsx 一直掛著；
// 第一次用到 AI 功能時 apiFetch 會叫它出來，「我的 → AI 功能的資料」也能打開。
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AI_CONSENT_COPY as C } from "@/lib/ai-consent";
import { answerAiConsent, registerAiConsentHost, useAiConsentState } from "@/lib/ai-consent-client";
import { trackEvent } from "@/lib/telemetry";

const h3: React.CSSProperties = { margin: "14px 0 4px", fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink)" };
const p: React.CSSProperties = { margin: 0, fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-2)" };

export function AiConsentSheet() {
  const { mode, agreed } = useAiConsentState();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    return registerAiConsentHost();
  }, []);
  useEffect(() => {
    if (mode) trackEvent("ai_consent_shown", { mode });
  }, [mode]);
  if (!mounted || !mode) return null;

  const answer = (value: boolean | null, what: string) => {
    trackEvent("ai_consent_answer", { mode, answer: what });
    void answerAiConsent(value);
  };
  const managing = mode === "manage";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-consent-title"
      data-ai-consent
      style={{ position: "fixed", inset: 0, zIndex: 4000, background: "rgba(40,30,20,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
    >
      <div
        style={{
          width: "100%", maxWidth: 520, maxHeight: "92dvh", display: "flex", flexDirection: "column",
          background: "var(--bg, #fff)", borderRadius: "22px 22px 0 0", boxShadow: "0 -8px 30px rgba(0,0,0,0.25)",
        }}
      >
        <div style={{ overflowY: "auto", padding: "22px 22px 8px" }}>
          <h2 id="ai-consent-title" style={{ margin: 0, fontSize: "var(--fs-xl)", fontWeight: 900, color: "var(--ink)", lineHeight: 1.35 }}>
            🤖 {C.title}
          </h2>
          <p style={{ ...p, marginTop: 10 }}>{C.intro}</p>

          <h3 style={h3}>{C.sentTitle}</h3>
          <ul style={{ ...p, paddingLeft: 22 }}>
            {C.sent.map((s) => <li key={s}>{s}</li>)}
          </ul>

          <h3 style={h3}>{C.whoTitle}</h3>
          <p style={p}>{C.who}</p>

          <h3 style={h3}>{C.neverTitle}</h3>
          <p style={p}>{C.never}</p>

          <p style={{ ...p, marginTop: 14 }}>{C.purpose}</p>
          <p style={{ ...p, marginTop: 8 }}>
            {managing ? (agreed ? "你現在是「已同意」。" : "你現在是「還沒同意」，AI 功能會先問你。") : C.later}{" "}
            <a href="/privacy" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", fontWeight: 700, whiteSpace: "nowrap" }}>看隱私權政策</a>
          </p>
        </div>

        <div style={{ padding: "12px 22px calc(16px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid var(--line, #eee)" }}>
          {(!managing || !agreed) && (
            <button
              type="button"
              className="btn-primary"
              data-ai-consent-agree
              onClick={() => answer(true, "agree")}
              style={{ minHeight: 56, fontSize: "var(--fs-lg)", fontWeight: 800 }}
            >
              {C.agree}
            </button>
          )}
          {managing && agreed && (
            <button
              type="button"
              onClick={() => answer(false, "withdraw")}
              style={{ minHeight: 52, fontSize: "var(--fs-base)", fontWeight: 800, borderRadius: 16, border: "2px solid var(--berry)", background: "transparent", color: "var(--berry)" }}
            >
              {C.withdraw}
            </button>
          )}
          <button
            type="button"
            onClick={() => answer(managing ? null : false, managing ? "close" : "decline")}
            style={{ minHeight: 48, fontSize: "var(--fs-base)", fontWeight: 700, borderRadius: 16, border: "none", background: "transparent", color: "var(--ink-2)" }}
          >
            {managing ? "關閉" : C.decline}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
