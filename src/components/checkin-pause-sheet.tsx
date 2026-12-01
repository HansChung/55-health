"use client";

// ────────────────────────────────────────────────
// 暫停報平安：出門、住院時選暫停幾天（首頁的報平安、提醒通知都從這裡開）
// 選天數（3／7／14 天）或直接選最後一天；確認前把「暫停到哪一天、哪一天恢復」寫清楚
// 畫在 document.body 上（portal）：不然會被首頁那一行的字色、下面的導覽列和求助鈕影響、擋住
// 「N 天」是不用按的日子：今天已經報過平安就從明天算（所以先問今天報過了沒）
// ────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError, type ProfileData } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { CHECKIN_PAUSE_CHOICES, CHECKIN_PAUSE_MAX_DAYS, addDays, dayLabel, isValidPauseUntil, pauseUntilDay, taipeiDay } from "@/lib/daily-checkin";
import { pauseDailyCheckin } from "@/lib/daily-checkin-client";

export function CheckinPauseSheet({ onClose, onDone }: { onClose: () => void; onDone: (profile: ProfileData) => void }) {
  const toast = useToast();
  // null＝還在問伺服器今天報過了沒
  const [checkedToday, setCheckedToday] = useState<boolean | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api.checkinToday()
      .then((r) => { if (alive) setCheckedToday(Boolean(r.checkedAt)); })
      .catch(() => { if (alive) setCheckedToday(false); });
    return () => { alive = false; };
  }, []);

  // 小螢幕＋大字時確認鈕在下面看不到：選好就捲到確認鈕
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (until) confirmRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [until]);

  const today = taipeiDay();
  const maxDay = addDays(today, CHECKIN_PAUSE_MAX_DAYS);

  const confirm = async () => {
    if (!until || busy) return;
    setBusy(true);
    try {
      const profile = await pauseDailyCheckin(until);
      trackEvent("daily_checkin_paused", { days: Math.round((Date.parse(until) - Date.parse(today)) / 86_400_000) + 1 });
      toast.success(`好了，暫停到 ${dayLabel(until)}。家人也會收到通知`);
      onDone(profile);
      onClose();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "沒存成功，請再試一次");
      setBusy(false);
    }
  };

  // 一個選項一整列（左邊幾天、右邊到哪一天）：小螢幕＋大字時三個並排會被切掉
  const choice = (on: boolean): React.CSSProperties => ({
    display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12, width: "100%",
    minHeight: 56, padding: "8px 16px", borderRadius: "var(--r-md)", cursor: "pointer", fontFamily: "inherit", color: "var(--ink-1)",
    border: `2px solid ${on ? "var(--primary)" : "var(--line-strong)"}`, background: on ? "var(--primary-soft)" : "var(--surface)",
  });

  if (typeof document === "undefined") return null;

  return createPortal(
    <div onClick={busy ? undefined : onClose} style={{
      position: "fixed", inset: 0, zIndex: 1000, background: "rgba(45, 28, 14, 0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center",
    }}>
      <div role="dialog" aria-modal="true" aria-label="暫停報平安" onClick={(e) => e.stopPropagation()} className="fade-up" style={{
        width: "100%", maxWidth: 520, maxHeight: "92dvh", overflowY: "auto", background: "var(--bg)", borderRadius: "28px 28px 0 0",
        padding: "20px 20px 28px", boxShadow: "0 -10px 40px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", gap: 12,
        color: "var(--ink-1)", fontWeight: 400, textAlign: "left",
      }}>
        <div style={{ fontSize: "var(--fs-xl)", fontWeight: 900 }}>⏸️ 暫停報平安</div>
        <div style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", lineHeight: 1.6 }}>
          出門旅行、住院的時候用。暫停的這幾天不會提醒您，也不會通知家人「沒報平安」。
        </div>

        {checkedToday === null ? (
          <div role="status" style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", padding: "12px 0" }}>等一下…</div>
        ) : (
          <>
            <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>要暫停幾天？</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CHECKIN_PAUSE_CHOICES.map((n) => {
                const day = pauseUntilDay(n, checkedToday);
                return (
                  <button key={n} type="button" aria-pressed={until === day} disabled={busy} onClick={() => setUntil(day)} style={choice(until === day)}>
                    <span style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>{n} 天</span>
                    <span style={{ fontSize: "var(--fs-base)", color: "var(--ink-2)", whiteSpace: "nowrap" }}>到 {dayLabel(day)}</span>
                  </button>
                );
              })}
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "var(--fs-base)", fontWeight: 700 }}>
              或是自己選「暫停到哪一天」
              <input
                type="date"
                value={until ?? ""}
                min={today}
                max={maxDay}
                disabled={busy}
                onChange={(e) => setUntil(isValidPauseUntil(e.target.value) ? e.target.value : null)}
                style={{
                  minHeight: 52, padding: "10px 12px", borderRadius: 12, fontSize: "var(--fs-base)", fontFamily: "inherit", width: "100%", maxWidth: "100%",
                  border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)",
                }}
              />
            </label>

            {until && (
              <div className="card" style={{ padding: 14, fontSize: "var(--fs-base)", lineHeight: 1.7, background: "var(--primary-soft)" }}>
                暫停到 <b>{dayLabel(until)}</b>，<b>{dayLabel(addDays(until, 1))}</b> 開始再報平安。
                <br />家人會收到通知，知道您暫停到哪一天。想提早恢復，回來按「恢復」就好。
              </div>
            )}
          </>
        )}

        <button ref={confirmRef} className="btn-primary" disabled={!until || busy} style={{ width: "100%", opacity: !until || busy ? 0.5 : 1 }} onClick={confirm}>
          {busy ? "設定中…" : until ? "好，暫停" : "先選要暫停幾天"}
        </button>
        <button type="button" disabled={busy} onClick={onClose} style={{ background: "none", border: "none", color: "var(--ink-2)", fontSize: "var(--fs-base)", fontWeight: 700, minHeight: 48, cursor: "pointer", fontFamily: "inherit" }}>
          先不要
        </button>
      </div>
    </div>,
    document.body,
  );
}
