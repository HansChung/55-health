import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
let user: { id: string } | null;
let eventsError: { message: string } | null;

function from(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const run = () => (table === "watch_health_events" && eventsError ? { data: null, error: eventsError } : { data: tables[table].filter((r) => filters.every((f) => f(r))), error: null });
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
    in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
    gte: (k: string, v: string) => (filters.push((r) => String(r[k]) >= v), q),
    order: () => q,
    limit: () => q,
    then: (f: (v: unknown) => unknown) => Promise.resolve(run()).then(f),
  };
  return q;
}

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({ from }),
  createSupabaseServer: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }),
}));

import { GET } from "./route";

const recent = new Date(Date.now() - 3600_000).toISOString();
const old = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();

beforeEach(() => {
  user = { id: "daughter" };
  eventsError = null;
  tables = {
    family_links: [
      { owner_id: "mom", family_user_id: "daughter", status: "accepted", permissions: { watch: true } },
      { owner_id: "dad", family_user_id: "daughter", status: "accepted", permissions: { alerts: true } },
      { owner_id: "aunt", family_user_id: "daughter", status: "accepted", permissions: { watch: true, alerts: false } },
    ],
    profiles: [{ id: "mom", display_name: "王美玉" }],
    watch_health_events: [
      { id: "1", user_id: "mom", kind: "fall", occurred_at: recent, threshold_bpm: null },
      { id: "2", user_id: "mom", kind: "high_heart_rate", occurred_at: old, threshold_bpm: 120 },
      { id: "3", user_id: "dad", kind: "fall", occurred_at: recent, threshold_bpm: null },
      { id: "4", user_id: "aunt", kind: "fall", occurred_at: recent, threshold_bpm: null },
    ],
  };
});

describe("GET /api/family/watch-events", () => {
  it("只給長輩同意、健康警示沒關的家人看，只看最近 14 天", async () => {
    const body = await (await GET()).json();
    expect(body).toEqual({ elders: [{ elder_id: "mom", name: "王美玉", events: [{ id: "1", kind: "fall", occurredAt: recent }] }] });
  });

  it("沒登入 401；表還沒建回空的", async () => {
    user = null;
    expect((await GET()).status).toBe(401);
    user = { id: "daughter" };
    eventsError = { message: "relation watch_health_events does not exist" };
    expect(await (await GET()).json()).toEqual({ elders: [] });
  });
});
