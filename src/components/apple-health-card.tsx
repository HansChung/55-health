"use client";

// 健康紀錄頁最上面的「連接 Apple 健康」卡片：只在 iPhone App（有 AppleHealth 外掛的版本）出現。
// 連接後 App 每次打開、回到前景都會自動同步（useAppleHealthAutoSync），這裡也可以按「現在同步」。
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  APPLE_HEALTH_SYNCED_EVENT,
  AppleHealthError,
  connectAppleHealth,
  disconnectAppleHealth,
  isAppleHealthConnected,
  syncAppleHealth,
  useHasAppleHealth,
  type AppleSyncResult,
} from "@/lib/apple-health-client";
import { formatSleep, formatSteps } from "@/lib/apple-health";
import { api, type AppleDailyRow } from "@/lib/api-client";
import { trackEvent } from "@/lib/telemetry";
import { WatchEventsConsent } from "@/components/watch-events-consent";


const SETTINGS_HINT = "如果剛剛按了「不允許」，請到手機的「設定」→「App」→「健康」→「資料權限與裝置」→「暖暖」，把要分享的項目打開（舊一點的 iPhone 沒有「App」這一層）。";

function resultLine(r: AppleSyncResult): string {
  if (r.inserted > 0) return `匯入了 ${r.inserted} 筆新的紀錄`;
  if (r.read > 0) return "都已經記過了，沒有新的紀錄";
  return "這次沒有新的血壓、血糖、體重";
}

const btn = (primary: boolean): React.CSSProperties => ({
  minHeight: 52, padding: "10px 18px", borderRadius: "var(--r-pill)", cursor: "pointer", fontFamily: "inherit",
  fontSize: "var(--fs-base)", fontWeight: 800,
  color: primary ? "#fff" : "var(--ink-1)",
  background: primary ? "#E0475B" : "var(--surface)",
  border: primary ? "none" : "2px solid var(--line-strong)",
});

export function AppleHealthCard() {
  const { user } = useAuth();
  const toast = useToast();
  const available = useHasAppleHealth();
  const userId = user?.id ?? null;
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  const [last, setLast] = useState<AppleSyncResult | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    setConnected(isAppleHealthConnected(userId));
  }, [userId]);

  // 自動同步（回到前景）做完也更新這張卡
  useEffect(() => {
    const onSynced = (e: Event) => {
      const detail = (e as CustomEvent<AppleSyncResult | null>).detail;
      setConnected(isAppleHealthConnected(userId));
      if (detail) setLast(detail);
    };
    window.addEventListener(APPLE_HEALTH_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(APPLE_HEALTH_SYNCED_EVENT, onSynced);
  }, [userId]);

  if (!available || !userId) return null;

  const connect = async () => {
    setBusy("connect");
    setHint(null);
    try {
      const r = await connectAppleHealth(userId);
      setConnected(true);
      setLast(r);
      trackEvent("apple_health_connect", { read: r.read, inserted: r.inserted, steps: r.stepsDays });
      if (r.read === 0 && r.stepsDays === 0) setHint(`沒有讀到「健康」的資料。${SETTINGS_HINT}`);
      else toast.success(`已連接 Apple 健康，${resultLine(r)}`);
    } catch (e) {
      setConnected(isAppleHealthConnected(userId));
      toast.error(e instanceof AppleHealthError ? e.message : "連接沒有成功，請再試一次");
    }
    setBusy(null);
  };

  const syncNow = async () => {
    setBusy("sync");
    try {
      const r = await syncAppleHealth(userId, { force: true });
      if (r) {
        setLast(r);
        setHint(r.read === 0 && r.stepsDays === 0 ? `沒有讀到「健康」的資料。${SETTINGS_HINT}` : null);
      }
    } catch (e) {
      toast.error(e instanceof AppleHealthError ? e.message : "同步沒有成功，請再試一次");
    }
    setBusy(null);
  };

  const disconnect = async () => {
    if (!confirm("取消連接 Apple 健康？之後不會再自動匯入。")) return;
    const removeData = confirm("要把已經從 Apple 健康匯入的紀錄也刪掉嗎？\n（自己手動記的不會刪；「健康」App 裡的資料也不會動）\n\n按「確定」刪掉，按「取消」保留。");
    setBusy("disconnect");
    try {
      await disconnectAppleHealth(userId, removeData);
      setConnected(false);
      setLast(null);
      setHint(null);
      trackEvent("apple_health_disconnect", { removed: removeData });
      toast.success(removeData ? "已取消連接，匯入的紀錄也刪掉了" : "已取消連接");
    } catch (e) {
      toast.error(e instanceof AppleHealthError ? e.message : "沒有成功，請再試一次");
    }
    setBusy(null);
  };

  return (
    <div style={{
      marginBottom: 20, padding: 18, borderRadius: 18,
      background: connected ? "#FFF5F6" : "linear-gradient(135deg, #FFE9EC 0%, #FFFFFF 100%)",
      border: "2px solid #F4C3CB", display: "flex", flexDirection: "column", gap: 10,
    }}>
      <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--ink-1)", display: "flex", alignItems: "center", gap: 8 }}>
        <span aria-hidden="true">❤️</span>
        {connected ? "已連接 Apple 健康" : "連接 Apple 健康"}
      </div>
      {/* App 審查 2.5.1：畫面上要清楚寫出用了 Apple 健康（HealthKit）、讀什麼 */}
      <p style={{ margin: 0, fontSize: "var(--fs-sm)", lineHeight: 1.6, color: "var(--ink-2)" }}>
        暖暖使用 Apple 健康（HealthKit）：只讀取血壓、血糖、體重、步數、睡眠、安靜心跳，不會寫入，也不會拿去給 AI。
      </p>
      {!connected ? (
        <p style={{ margin: 0, fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-1)" }}>
          血壓計、體重計、手錶記在 iPhone「健康」App 的血壓、血糖、體重，還有步數、睡眠、安靜時的心跳，會自動記到暖暖，不用再自己打一次。
        </p>
      ) : (
        <p style={{ margin: 0, fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-1)" }}>
          每次打開暖暖都會自動拿「健康」裡新的數字。
          {last && <><br />剛剛：{resultLine(last)}{last.todaySteps != null && `，今天走了 ${formatSteps(last.todaySteps)} 步`}{last.lastSleepMinutes != null && `，昨晚睡了 ${formatSleep(last.lastSleepMinutes)}`}。</>}
        </p>
      )}
      {hint && (
        <p role="status" style={{ margin: 0, fontSize: "var(--fs-sm)", lineHeight: 1.6, color: "var(--ink-1)", background: "#FFF3E2", border: "1px solid #F0CFA0", borderRadius: 12, padding: "10px 12px" }}>
          {hint}
        </p>
      )}
      {connected && <WatchEventsConsent userId={userId} />}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {!connected ? (
          <button type="button" style={btn(true)} disabled={busy !== null} onClick={connect}>
            {busy === "connect" ? "連接中…" : "連接 Apple 健康"}
          </button>
        ) : (
          <>
            <button type="button" style={btn(true)} disabled={busy !== null} onClick={syncNow}>
              {busy === "sync" ? "同步中…" : "現在同步"}
            </button>
            <button type="button" style={btn(false)} disabled={busy !== null} onClick={disconnect}>
              {busy === "disconnect" ? "處理中…" : "取消連接"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

function dayLabel(day: string, today: string): string {
  if (day === today) return "今天";
  const [y, m, d] = day.split("-").map(Number);
  const w = new Date(y, m - 1, d).getDay();
  return `${m}/${d}（${WEEKDAY[w]}）`;
}

/**
 * 健康紀錄頁：最近 7 天的步數、睡眠、安靜心跳（從 Apple 健康同步來的；沒有睡眠或心跳的資料就不顯示）。
 * 步數本來就在「記錄運動」，這裡只是一起列，方便一眼看完。家人目前看不到這些。
 */
export function AppleDailyCard() {
  const [rows, setRows] = useState<AppleDailyRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      api.appleSteps(7)
        .then(({ steps }) => { if (alive) setRows(steps); })
        .catch(() => { if (alive) setRows([]); });
    };
    load();
    window.addEventListener(APPLE_HEALTH_SYNCED_EVENT, load);
    return () => { alive = false; window.removeEventListener(APPLE_HEALTH_SYNCED_EVENT, load); };
  }, []);

  if (!rows || !rows.some((r) => r.sleep_minutes != null || r.resting_hr != null)) return null;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const chip: React.CSSProperties = { whiteSpace: "nowrap" };

  return (
    <div style={{ marginBottom: 20, padding: 18, borderRadius: 18, background: "var(--surface)", border: "2px solid var(--line-strong)" }}>
      <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800, color: "var(--ink-1)", marginBottom: 4 }}>最近 7 天</div>
      <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginBottom: 10 }}>來自 Apple 健康・睡眠算在醒來那天</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map((r) => (
          <div key={r.day} style={{ paddingTop: 10, borderTop: "1px solid var(--line)" }}>
            <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)" }}>{dayLabel(r.day, today)}</div>
            <div style={{ display: "flex", flexWrap: "wrap", columnGap: 16, rowGap: 4, fontSize: "var(--fs-base)", color: "var(--ink-1)" }}>
              {r.steps != null && <span style={chip}>👣 {formatSteps(r.steps)} 步</span>}
              {r.sleep_minutes != null && <span style={chip}>😴 睡 {formatSleep(r.sleep_minutes)}</span>}
              {r.resting_hr != null && <span style={chip}>❤️ 安靜心跳 {r.resting_hr} 下</span>}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 10, fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.6 }}>
        安靜心跳＝坐著休息時，每分鐘心跳幾下（手錶量的）。數字只是參考，有不舒服請問醫生。
      </div>
    </div>
  );
}
