"use client";

// ────────────────────────────────────────────────
// 輸入兌換碼（捐款活動等）：8 位數字 → 專業版 N 天
// 從「我的 → 輸入兌換碼」或兌換連結（/?redeem=12345678，碼先填好）打開；按「兌換」才真的兌換
// ────────────────────────────────────────────────

import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError } from "@/lib/api-client";
import { trackEvent } from "@/lib/telemetry";
import { tierLabel } from "@/lib/feature-gates";
import { formatPromoCode, normalizePromoCode, promoUntilLabel } from "@/lib/promo-codes";

export function RedeemSheet({ initialCode, onClose, onRedeemed }: {
  initialCode?: string | null;
  onClose: () => void;
  /** 兌換成功：外面重讀方案 */
  onRedeemed: () => void;
}) {
  const [code, setCode] = useState(initialCode ? formatPromoCode(initialCode) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ tier: "basic" | "pro"; until: string; days: number; campaign: string } | null>(null);

  const redeem = async () => {
    const c = normalizePromoCode(code);
    if (!c) {
      setError("兌換碼是 8 個數字，請再看一次");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await api.redeemPromoCode(c);
      setDone(r);
      trackEvent("promo_redeemed", { days: r.days });
      onRedeemed();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "沒兌換成功，請再試一次");
      trackEvent("promo_redeem_failed");
    }
    setBusy(false);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div onClick={busy ? undefined : onClose} style={{
      position: "fixed", inset: 0, zIndex: 1000, background: "rgba(45, 28, 14, 0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center",
    }}>
      <div role="dialog" aria-modal="true" aria-label="輸入兌換碼" onClick={(e) => e.stopPropagation()} className="fade-up" style={{
        width: "100%", maxWidth: 520, maxHeight: "92dvh", overflowY: "auto", background: "var(--bg)", borderRadius: "28px 28px 0 0",
        padding: "20px 20px 28px", boxShadow: "0 -10px 40px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", gap: 12,
        color: "var(--ink-1)", textAlign: "left",
      }}>
        {done ? (
          <>
            <div style={{ fontSize: 48, textAlign: "center" }} aria-hidden="true">🎉</div>
            <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900, textAlign: "center" }}>兌換成功！</div>
            <div className="card" style={{ fontSize: "var(--fs-base)", lineHeight: 1.7 }}>
              「{done.campaign}」：你現在是<b>{tierLabel(done.tier)}</b>，可以用到 <b>{promoUntilLabel(done.until)}</b>。
              <br />謝謝你的愛心 💛
            </div>
            <button className="btn-primary" onClick={onClose}>好</button>
          </>
        ) : (
          <>
            <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900 }}>🎁 輸入兌換碼</div>
            <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6 }}>
              參加活動（例如捐款給合作的公益團體）拿到的 8 位數字，輸入後就可以用專業版一段時間。
            </div>
            <input
              value={code}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="1234-5678"
              aria-label="兌換碼"
              maxLength={12}
              disabled={busy}
              onChange={(e) => { setCode(e.target.value); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") void redeem(); }}
              style={{
                // 小螢幕＋大字時 9 個字（含「-」）要放得下：字不超過畫面寬的 8%
                width: "100%", textAlign: "center", letterSpacing: 2, background: "var(--surface)", border: "2px solid var(--line-strong)",
                borderRadius: "var(--r-md)", padding: "14px 8px", fontSize: "min(var(--fs-2xl, 28px), 8vw)", fontWeight: 800, color: "var(--ink-1)",
                outline: "none", fontFamily: "inherit",
              }}
            />
            {error && <div role="alert" style={{ fontSize: "var(--fs-base)", color: "var(--berry)", fontWeight: 700, lineHeight: 1.6 }}>{error}</div>}
            <button className="btn-primary" disabled={busy} onClick={redeem}>{busy ? "兌換中…" : "兌換"}</button>
            <button type="button" disabled={busy} onClick={onClose} style={{
              background: "none", border: "none", color: "var(--ink-2)", fontSize: "var(--fs-base)", fontWeight: 700, minHeight: 48, cursor: "pointer", fontFamily: "inherit",
            }}>先不要</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
