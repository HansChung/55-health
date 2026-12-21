"use client";

// 連接 Apple 健康之後問長輩一次：手錶記到跌倒、心跳異常時，要不要通知家人？（預設不通知，長輩同意才開）
// 跟研學團「家人抵達通知」一樣：只問已連結、健康警示沒關、還沒打開的家人；按「先不要」就不再問，
// 之後在「我的 → 家人共享」每位家人各自開關。規則在 src/lib/watch-health-events.ts。
import { useEffect, useState } from "react";
import { api, ApiError, type FamilyLink } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/telemetry";
import { FAMILY_PERMISSIONS_CHANGED_EVENT, enableWatchEvents, watchEventsStatus } from "@/lib/watch-events-client";

const dismissKey = (userId: string) => `nuannuan_watch_events_ask_dismissed:${userId}`;

export function WatchEventsConsent({ userId }: { userId: string }) {
  const toast = useToast();
  const [links, setLinks] = useState<FamilyLink[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissKey(userId)) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (dismissed) return;
    let cancelled = false;
    (async () => {
      // 舊版 App 沒有這個功能 → 不問
      if (!(await watchEventsStatus())) return;
      const { family } = await api.listFamily();
      if (!cancelled) setLinks(family);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [dismissed]);

  if (dismissed || !links) return null;
  const eligible = links.filter((l) => l.status === "accepted" && l.family_user_id && l.permissions?.alerts !== false);
  const pending = eligible.filter((l) => l.permissions?.watch !== true);
  if (pending.length === 0 || pending.length < eligible.length) return null;

  const names = pending.map((l) => l.family_name).join("、");
  const close = () => {
    try {
      localStorage.setItem(dismissKey(userId), "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  };
  const allow = async () => {
    setSaving(true);
    try {
      await Promise.all(pending.map((l) => api.updateFamily(l.id, { permissions: { ...l.permissions, watch: true } })));
      // 跟「健康」要跌倒、心跳事件的讀取權限（會跳授權畫面），開始在背景讀
      const r = await enableWatchEvents(userId).catch(() => null);
      window.dispatchEvent(new Event(FAMILY_PERMISSIONS_CHANGED_EVENT));
      trackEvent("watch_events_family_on", { count: pending.length });
      if (r && !r.linked) toast.error("這支 iPhone 的連結被取消了，請到「我的 → 已連結的裝置」把這支 iPhone 連回來，才通知得到");
      else toast.success(`好的，手錶記到時會通知${names}`);
      close();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "設定沒成功，請再試一次");
    }
    setSaving(false);
  };

  return (
    <div style={{ padding: 14, borderRadius: 14, background: "var(--sage-soft)", border: "1px solid #B5D2B0" }}>
      <div style={{ fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-1)" }}>
        ⌚ 手錶記到<strong>跌倒</strong>、<strong>心跳太快或太慢</strong>、<strong>心律不規則</strong>時，要通知 <strong>{names}</strong> 嗎？
      </div>
      <div style={{ fontSize: "var(--fs-sm)", lineHeight: 1.6, color: "var(--ink-2)", marginTop: 6 }}>
        會再跟「健康」要這幾項的讀取權限。iPhone 鎖著時要等打開才送得出去，所以不是緊急求救；真的緊急請打 119。
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
        <button onClick={allow} disabled={saving} className="btn-primary" style={{ fontSize: "var(--fs-sm)", padding: "12px 8px", minHeight: 52 }}>
          {saving ? "設定中…" : "好，通知家人"}
        </button>
        <button onClick={close} disabled={saving} className="btn-ghost" style={{ fontSize: "var(--fs-sm)", padding: "12px 8px", minHeight: 52 }}>
          先不要
        </button>
      </div>
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)", marginTop: 8 }}>
        之後可以在「我的 → 家人共享」每位家人各自打開或關掉
      </div>
    </div>
  );
}
