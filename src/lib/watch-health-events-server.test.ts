import { beforeEach, describe, expect, it, vi } from "vitest";

const pushes: { uid: string; title: string; tag?: string }[] = [];
vi.mock("@/lib/push/send", () => ({
  sendPushToUser: async (uid: string, p: { title: string; tag?: string }) => {
    pushes.push({ uid, title: p.title, tag: p.tag });
    return { sent: 1, removed: 0 };
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdmin: () => ({}) }));

import { notifyFamilyWatchEvents } from "./watch-health-events-server";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;

/** 假的 Supabase：select／eq／in／is／update／maybeSingle */
function fakeAdmin() {
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    const run = () => {
      const hit = tables[table].filter((r) => filters.every((f) => f(r)));
      if (patch) hit.forEach((r) => Object.assign(r, patch));
      return { data: hit, error: null };
    };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
      is: (k: string, v: unknown) => (filters.push((r) => (r[k] ?? null) === v), q),
      update: (p: Row) => ((patch = p), q),
      maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
      then: (f: (v: unknown) => unknown) => Promise.resolve(run()).then(f),
    };
    return q;
  };
  return { from } as never;
}

const NOW = new Date("2026-12-15T07:00:00.000Z");
const ev = (id: string, kind: string, occurred_at: string) => ({ id, source_uuid: id.toUpperCase(), kind, occurred_at, threshold_bpm: null, notified_at: null, user_id: "elder" });

beforeEach(() => {
  pushes.length = 0;
  tables = {
    family_links: [
      { owner_id: "elder", family_user_id: "daughter", status: "accepted", permissions: { watch: true, alerts: true } },
      { owner_id: "elder", family_user_id: "son", status: "accepted", permissions: { watch: true, alerts: false } },
      { owner_id: "elder", family_user_id: "grandson", status: "accepted", permissions: { alerts: true } },
    ],
    profiles: [{ id: "elder", display_name: "王美玉" }],
    watch_health_events: [ev("e1", "fall", "2026-12-15T06:00:00.000Z"), ev("e2", "fall", "2026-12-10T06:00:00.000Z")],
  };
});

describe("notifyFamilyWatchEvents", () => {
  it("只推 24 小時內的、只推給同意且健康警示沒關的家人，並記下通知時間", async () => {
    const rows = tables.watch_health_events.map((r) => ({ ...r })) as never[];
    const n = await notifyFamilyWatchEvents(fakeAdmin(), "elder", rows, NOW);
    expect(n).toBe(1);
    expect(pushes).toEqual([{ uid: "daughter", title: "⚠️ 王美玉的手錶記錄到跌倒", tag: "watch-health-fall-elder" }]);
    expect(tables.watch_health_events[0].notified_at).toBe(NOW.toISOString());
    expect(tables.watch_health_events[1].notified_at).toBeNull();
  });

  it("已經通知過的不再推（重送、同時兩個請求）", async () => {
    const rows = tables.watch_health_events.map((r) => ({ ...r })) as never[];
    await notifyFamilyWatchEvents(fakeAdmin(), "elder", rows, NOW);
    pushes.length = 0;
    expect(await notifyFamilyWatchEvents(fakeAdmin(), "elder", rows, NOW)).toBe(0);
    expect(pushes).toEqual([]);
  });

  it("沒有家人打開：不推，也不標成通知過", async () => {
    tables.family_links = tables.family_links.map((l) => ({ ...l, permissions: { alerts: true } }));
    const rows = tables.watch_health_events.map((r) => ({ ...r })) as never[];
    expect(await notifyFamilyWatchEvents(fakeAdmin(), "elder", rows, NOW)).toBe(0);
    expect(tables.watch_health_events[0].notified_at).toBeNull();
  });
});
