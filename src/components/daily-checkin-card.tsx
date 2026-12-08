"use client";

// ────────────────────────────────────────────────
// 首頁：每日平安打卡
// ・還沒設定過 → 問一次：幾點前沒按要通知家人（「不用了」就不再出現；提醒通知裡可以再打開）
// ・有開 → 大按鈕「我今天很好」；按過了顯示今天幾點報的平安
// ・出門、住院可以暫停幾天（CheckinPauseSheet）：暫停中顯示到哪一天＋「恢復」；
//   首頁的入口放在「今天報過了」那一行（還沒按的時候上面已經是大按鈕，沒有位置了），提醒通知裡也有
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { api, type NotificationSettings, type ProfileData } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import {
  CHECKIN_DEADLINES,
  DEFAULT_CHECKIN_DEADLINE,
  checkinPausedUntil,
  checkinSetting,
  checkinState,
  dayLabel,
  deadlineLabel,
  isCheckinDeadline,
  taipeiClock,
  type CheckinDeadline,
} from "@/lib/daily-checkin";
import { pauseDailyCheckin, saveDailyCheckin } from "@/lib/daily-checkin-client";
import { CheckinPauseSheet } from "@/components/checkin-pause-sheet";

/** 文字樣子的小按鈕（「要出門？暫停幾天」「恢復」）：高度 44 才好按 */
const linkBtn: React.CSSProperties = {
  background: "none", border: "none", padding: "0 4px", minHeight: 44, cursor: "pointer", fontFamily: "inherit",
  fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--primary-deep)", textDecoration: "underline", whiteSpace: "nowrap",
};

const cardStyle: React.CSSProperties = {
  padding: 18, display: "flex", flexDirection: "column", gap: 12,
  background: "linear-gradient(135deg, #FFF3E2 0%, #FFFFFF 100%)", border: "1px solid #F0CFA0",
};

export function DailyCheckinCard({
  settings,
  onSaved,
  only,
  compact = false,
}: {
  settings: NotificationSettings | null | undefined;
  onSaved: (profile: ProfileData) => void;
  /** 首頁分兩個位置放：active＝已經在用的（按鈕／今天報過了，放最上面）；offer＝還沒設定過的詢問（放羅盤下面）。不給就兩種都顯示 */
  only?: "active" | "offer";
  /** 首頁羅盤上面用的矮版：只有一顆按鈕（或一行「今天報過了」），羅盤才不會被擠到第一個畫面外 */
  compact?: boolean;
}) {
  const toast = useToast();
  const raw = settings?.daily_checkin;
  const setting = checkinSetting(raw);
  const [deadline, setDeadline] = useState<CheckinDeadline>(DEFAULT_CHECKIN_DEADLINE);
  const [busy, setBusy] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);

  useEffect(() => {
    if (!setting.on) return;
    let cancelled = false;
    api.checkinToday()
      .then((r) => { if (!cancelled) setCheckedAt(r.checkedAt); })
      .catch(() => { /* 讀不到就當還沒報 */ })
      .finally(() => { if (!cancelled) setLoaded(true); });
    return () => { cancelled = true; };
  }, [setting.on]);

  // 說過「不用了」：不再出現
  if (raw && !setting.on) return null;
  if (only === (raw ? "offer" : "active")) return null;

  const save = async (on: boolean) => {
    setBusy(true);
    try {
      const { profile, pushOk } = await saveDailyCheckin({ on, deadline });
      onSaved(profile);
      if (on) {
        trackEvent("daily_checkin_enabled", { deadline });
        toast.success(
          pushOk
            ? `好了！每天${deadlineLabel(deadline)}前按一下，家人就放心`
            : `好了！${deadlineLabel(deadline)}前沒按會通知家人（這支手機沒開通知，收不到提醒）`
        );
      }
    } catch (e) {
      console.warn("[checkin] save failed:", e);
      toast.error("沒存成功，請再試一次");
    }
    setBusy(false);
  };

  const checkin = async () => {
    setBusy(true);
    try {
      const r = await api.checkin();
      setCheckedAt(r.checkedAt);
      if (r.first) {
        trackEvent("daily_checkin");
        toast.success("收到了！家人知道你今天很好 😊");
      }
    } catch (e) {
      console.warn("[checkin] failed:", e);
      toast.error("沒記到，請再按一次");
    }
    setBusy(false);
  };

  const resume = async () => {
    setBusy(true);
    try {
      onSaved(await pauseDailyCheckin(null));
      trackEvent("daily_checkin_resumed");
      toast.success("恢復了，照常每天報平安");
    } catch (e) {
      console.warn("[checkin] resume failed:", e);
      toast.error("沒恢復成功，請再按一次");
    }
    setBusy(false);
  };

  const pauseSheet = pauseOpen ? <CheckinPauseSheet onClose={() => setPauseOpen(false)} onDone={onSaved} /> : null;
  const pauseLink = (
    <button type="button" style={linkBtn} onClick={() => setPauseOpen(true)}>要出門？暫停幾天</button>
  );

  // 還沒設定過：問一次
  if (!raw) {
    return (
      <div style={{ padding: "20px 24px 0" }}>
        <div className="card" style={cardStyle}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ fontSize: 40, flexShrink: 0 }} aria-hidden="true">👋</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: "var(--fs-lg)" }}>每天報個平安</div>
              <div style={{ color: "var(--ink-2)", fontSize: "var(--fs-sm)", lineHeight: 1.5 }}>
                每天按一下「我今天很好」；到了時間還沒按，暖暖先提醒你，再過兩個小時還沒按就通知家人
              </div>
            </div>
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 700 }}>
            每天幾點前要按？
            <select
              value={deadline}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (isCheckinDeadline(v)) setDeadline(v);
              }}
              disabled={busy}
              style={{
                minHeight: 52, padding: "10px 12px", borderRadius: 12, fontSize: "var(--fs-base)",
                border: "2px solid var(--line-strong)", background: "var(--surface)", color: "var(--ink-1)",
              }}
            >
              {CHECKIN_DEADLINES.map((h) => <option key={h} value={h}>{deadlineLabel(h)}前</option>)}
            </select>
          </label>
          <button onClick={() => save(true)} disabled={busy} className="btn-primary" style={{ width: "100%" }}>
            {busy ? "設定中…" : "好，開始每天報平安"}
          </button>
          <button
            onClick={() => save(false)}
            disabled={busy}
            style={{ background: "none", border: "none", color: "var(--ink-3)", fontSize: "var(--fs-sm)", minHeight: 44, cursor: "pointer" }}
          >
            不用了
          </button>
        </div>
      </div>
    );
  }

  if (!loaded) return null;
  const state = checkinState(setting, checkedAt);
  const pausedUntil = checkinPausedUntil(setting);

  // 暫停中（今天報過了也一樣顯示暫停：重點是讓長輩知道現在沒有人在看、可以按恢復）
  if (pausedUntil) {
    // 矮版（首頁羅盤上面）不加框：小螢幕＋大字時字和「恢復」會排成兩行，多一圈框羅盤就被擠出畫面
    const row: React.CSSProperties = {
      display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 10,
      fontSize: "var(--fs-sm)", fontWeight: 800, color: "var(--ink-1)", lineHeight: 1.4,
    };
    const content = (
      <>
        <span>⏸️ 報平安暫停到 {dayLabel(pausedUntil)}</span>
        <button type="button" style={linkBtn} disabled={busy} onClick={resume}>{busy ? "處理中…" : "恢復"}</button>
      </>
    );
    if (compact) return <div style={{ ...row, padding: "6px 24px 0" }}>{content}</div>;
    return (
      <div style={{ padding: "20px 24px 0" }}>
        <div className="card" style={{ ...row, padding: "8px 16px" }}>{content}</div>
      </div>
    );
  }

  if (compact) {
    if (state === "done" && checkedAt) {
      return (
        <div style={{
          padding: "6px 24px 0", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 10,
          fontSize: "var(--fs-sm)", fontWeight: 700, color: "#4F7A4E", lineHeight: 1.4,
        }}>
          <span>✅ 今天報過平安了（{taipeiClock(checkedAt)}）</span>
          {pauseLink}
          {pauseSheet}
        </div>
      );
    }
    return (
      <div style={{ padding: "10px 24px 0" }}>
        <button
          onClick={checkin}
          disabled={busy}
          className="btn-primary"
          style={{ width: "100%", minHeight: 60, padding: "8px 16px", fontSize: "var(--fs-lg)", fontWeight: 800 }}
        >
          {busy ? "傳送中…" : "👋 我今天很好"}
        </button>
        {state === "late" && (
          <div style={{ color: "var(--berry)", fontSize: "var(--fs-xs)", fontWeight: 700, textAlign: "center", lineHeight: 1.3, marginTop: 10, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            過了{deadlineLabel(setting.deadline)}，快按一下
          </div>
        )}
      </div>
    );
  }

  if (state === "done" && checkedAt) {
    return (
      <div style={{ padding: "20px 24px 0" }}>
        <div className="card" style={{ ...cardStyle, flexDirection: "row", alignItems: "center", background: "linear-gradient(135deg, #EAF3E7 0%, #FFFFFF 100%)", border: "1px solid #C3DDBB" }}>
          <div style={{ fontSize: 36, flexShrink: 0 }} aria-hidden="true">✅</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: "var(--fs-base)" }}>今天報過平安了</div>
            <div style={{ color: "var(--ink-2)", fontSize: "var(--fs-sm)" }}>{taipeiClock(checkedAt)} 按的，家人看得到</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>{pauseLink}</div>
        {pauseSheet}
      </div>
    );
  }

  return (
    <div style={{ padding: "20px 24px 0" }}>
      <div className="card" style={cardStyle}>
        <button
          onClick={checkin}
          disabled={busy}
          className="btn-primary"
          style={{ width: "100%", minHeight: 72, fontSize: "var(--fs-lg)", fontWeight: 800 }}
        >
          {busy ? "傳送中…" : "👋 我今天很好"}
        </button>
        <div style={{ color: state === "late" ? "var(--berry)" : "var(--ink-2)", fontSize: "var(--fs-sm)", textAlign: "center", lineHeight: 1.5 }}>
          {state === "late"
            ? `已經過了${deadlineLabel(setting.deadline)}，快按一下讓家人放心`
            : `${deadlineLabel(setting.deadline)}前按一下，家人就知道你很好`}
        </div>
      </div>
    </div>
  );
}
