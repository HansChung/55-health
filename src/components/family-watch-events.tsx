"use client";

// ────────────────────────────────────────────────
// 家人狀況：長輩手錶最近記到的跌倒、心跳比較快／慢、心律不規則（最近 14 天，沒有就不顯示）
// 只有長輩同意通知你（家人共享 → 手錶記到跌倒、心跳異常時通知）才看得到。白話、不診斷
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { WATCH_EVENT_LABEL, WATCH_EVENT_SHOW_DAYS, taipeiWhen, watchEventDescription } from "@/lib/watch-health-events";
import type { FamilyWatchEvent } from "@/app/api/family/watch-events/route";

type Elder = { elder_id: string; name: string; events: FamilyWatchEvent[] };

/** 一位長輩先顯示幾筆，其他的按「看全部」 */
const FIRST = 3;

export function FamilyWatchEvents() {
  const [elders, setElders] = useState<Elder[] | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    api.familyWatchEvents()
      .then((r) => setElders(r.elders))
      .catch(() => setElders([]));
  }, []);

  if (!elders || elders.length === 0) return null;

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 24 }} aria-label="手錶最近的紀錄">
      <div style={{ fontSize: "var(--fs-lg)", fontWeight: 800 }}>⌚ 手錶最近的紀錄</div>
      {elders.map((e) => {
        const open = expanded.has(e.elder_id);
        const shown = open ? e.events : e.events.slice(0, FIRST);
        return (
          <div key={e.elder_id} className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 800 }}>{e.name}</div>
            {shown.map((ev) => (
              <div key={ev.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span style={{ fontSize: 26, lineHeight: 1.2 }} aria-hidden="true">{WATCH_EVENT_LABEL[ev.kind].emoji}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: "var(--fs-base)" }}>{watchEventDescription(ev)}</span>
                  <span style={{ display: "block", fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>{taipeiWhen(ev.occurredAt)}</span>
                </span>
              </div>
            ))}
            {e.events.length > FIRST && (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: "var(--fs-sm)", padding: "10px 8px", minHeight: 48 }}
                onClick={() => setExpanded((s) => {
                  const next = new Set(s);
                  if (open) next.delete(e.elder_id);
                  else next.add(e.elder_id);
                  return next;
                })}
              >
                {open ? "收起" : `看全部 ${e.events.length} 筆`}
              </button>
            )}
            <div style={{ padding: 10, borderRadius: "var(--r-md)", background: "var(--surface-warm)", fontSize: "var(--fs-sm)", lineHeight: 1.6 }}>
              可以打個電話關心一下{e.name}。這些是手錶的紀錄，不是診斷；iPhone 鎖著時會晚一點才收到，真的緊急請打 119。
            </div>
          </div>
        );
      })}
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-2)" }}>只顯示最近 {WATCH_EVENT_SHOW_DAYS} 天</div>
    </section>
  );
}
