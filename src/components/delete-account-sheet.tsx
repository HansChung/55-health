"use client";

// ────────────────────────────────────────────────
// 刪除帳號（我的 → 最下面「刪除帳號」）
// App Store 規定 App 裡要能自己刪除帳號（5.1.1(v)）；網頁版也一樣能用。
// 要打「刪除」兩個字才按得下去，伺服器會先停掉訂閱、刪掉檔案，再刪帳號（資料表跟著刪）。
// ────────────────────────────────────────────────

import { useState } from "react";
import { createPortal } from "react-dom";
import { DELETE_ACCOUNT_CONFIRM_WORD } from "@/lib/account-deletion";
import { usePaymentsHidden } from "@/lib/native-app";

export function DeleteAccountSheet({ onClose, onDeleted }: {
  onClose: () => void;
  /** 帳號已經刪掉：外面登出、回到登入畫面 */
  onDeleted: () => void;
}) {
  const [word, setWord] = useState("");
  // 不收費（或 iPhone App）時不提訂閱：App Store 審查看到「付費訂閱」會以為 App 有收費
  const noPay = usePaymentsHidden();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = word.trim() === DELETE_ACCOUNT_CONFIRM_WORD;

  const remove = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: word.trim() }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error || "刪除沒有成功，請稍後再試一次。");
        setBusy(false);
        return;
      }
      onDeleted();
    } catch {
      setError("網路好像斷了，請確認連上網路再試一次。");
      setBusy(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div onClick={busy ? undefined : onClose} style={{
      position: "fixed", inset: 0, zIndex: 1000, background: "rgba(45, 28, 14, 0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center",
    }}>
      <div role="dialog" aria-modal="true" aria-label="刪除帳號" onClick={(e) => e.stopPropagation()} className="fade-up" style={{
        width: "100%", maxWidth: 520, maxHeight: "92dvh", overflowY: "auto", background: "var(--bg)", borderRadius: "28px 28px 0 0",
        padding: "20px 20px 28px", boxShadow: "0 -10px 40px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", gap: 12,
        color: "var(--ink-1)", textAlign: "left",
      }}>
        <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900 }}>刪除帳號</div>
        <div className="card" style={{ fontSize: "var(--fs-base)", lineHeight: 1.7 }}>
          刪除後，<b>這個帳號的所有資料都會清掉，而且救不回來</b>：
          <br />飲食紀錄、血壓血糖、用藥、故事、影片、照片、名片、家人連結……都會一起刪除。
          {!noPay && <><br />有付費訂閱的話會一併停止，之後不會再扣款。</>}
        </div>
        <label style={{ fontSize: "var(--fs-base)", lineHeight: 1.6 }}>
          確定要刪除，請在下面打「<b>{DELETE_ACCOUNT_CONFIRM_WORD}</b>」兩個字：
          <input
            value={word}
            disabled={busy}
            aria-label={`打「${DELETE_ACCOUNT_CONFIRM_WORD}」確認`}
            onChange={(e) => { setWord(e.target.value); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") void remove(); }}
            style={{
              display: "block", marginTop: 8, width: "100%", textAlign: "center", background: "var(--surface)",
              border: "2px solid var(--line-strong)", borderRadius: "var(--r-md)", padding: "12px 8px",
              fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--ink-1)", outline: "none", fontFamily: "inherit",
            }}
          />
        </label>
        {error && <div role="alert" style={{ fontSize: "var(--fs-base)", color: "var(--berry)", fontWeight: 700, lineHeight: 1.6 }}>{error}</div>}
        <button type="button" disabled={!ready || busy} onClick={remove} style={{
          width: "100%", minHeight: 56, borderRadius: "var(--r-pill)", border: "none", background: "var(--berry)", color: "#fff",
          fontSize: "var(--fs-base)", fontWeight: 800, opacity: !ready || busy ? 0.45 : 1, cursor: ready && !busy ? "pointer" : "default",
          fontFamily: "inherit",
        }}>{busy ? "刪除中…" : "永久刪除我的帳號"}</button>
        <button type="button" disabled={busy} onClick={onClose} className="btn-primary">不要刪，回去</button>
      </div>
    </div>,
    document.body,
  );
}
