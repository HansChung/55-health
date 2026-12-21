import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// 假的 Supabase：health_metrics 照 (user_id, source_id) 唯一、upsert ignoreDuplicates = on conflict do nothing；
// daily_steps 照 (user_id, day) 覆蓋
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = { health_metrics: [], daily_steps: [], health_import_skips: [] };
let currentUser: { id: string } | null = { id: "elder-1" };

function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let pending: Row[] | null = null;
  let mode: "select" | "delete" = "select";
  const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
    is: (k: string, v: unknown) => (filters.push((r) => (r[k] ?? null) === v), q),
    gte: (k: string, v: string) => (filters.push((r) => String(r[k]) >= v), q),
    lte: (k: string, v: string) => (filters.push((r) => String(r[k]) <= v), q),
    order: () => q,
    limit: () => q,
    delete: () => ((mode = "delete"), q),
    upsert: (input: Row[], opts: { onConflict: string; ignoreDuplicates?: boolean }) => {
      const keys = opts.onConflict.split(",");
      pending = [];
      for (const row of input) {
        const hit = tables[table].find((r) => keys.every((k) => r[k] === row[k]));
        if (hit && opts.ignoreDuplicates) continue;
        if (hit) Object.assign(hit, row);
        else tables[table].push({ id: `id-${tables[table].length}`, ...row });
        pending.push(row);
      }
      return q;
    },
    then: (f: (v: unknown) => unknown) => {
      if (pending) return Promise.resolve({ data: pending, error: null }).then(f);
      if (mode === "delete") {
        const gone = rows();
        tables[table] = tables[table].filter((r) => !gone.includes(r));
        return Promise.resolve({ error: null, count: gone.length }).then(f);
      }
      return Promise.resolve({ data: rows(), error: null }).then(f);
    },
  };
  return q;
}

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({ from: query }),
  createSupabaseServer: async () => ({ auth: { getUser: async () => ({ data: { user: currentUser } }) } }),
}));

const { GET, POST, DELETE } = await import("./route");

const U = (n: number) => `6F1C2E9A-${String(n).padStart(4, "0")}-4A2B-9C3D-0123456789AB`;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const post = (body: unknown) =>
  POST(new NextRequest("https://nuan55.com/api/health-metrics/apple", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  tables.health_metrics = [];
  tables.daily_steps = [];
  tables.health_import_skips = [];
  currentUser = { id: "elder-1" };
});

describe("POST /api/health-metrics/apple", () => {
  it("匯入血壓血糖體重和步數；同一份再送一次不會重複", async () => {
    const body = {
      bloodPressure: [{ uuid: U(1), date: hoursAgo(5), systolic: 128, diastolic: 82 }],
      glucose: [{ uuid: U(2), date: hoursAgo(6), mgdl: 112 }],
      weight: [{ uuid: U(3), date: hoursAgo(30), kg: 58.4 }],
      steps: [{ day: "2026-12-14", steps: 6000 }],
    };
    const first = await (await post(body)).json();
    expect(first).toMatchObject({ ok: true, inserted: 3, alreadyImported: 0, stepsDays: 1 });
    expect(tables.health_metrics.every((r) => r.user_id === "elder-1" && r.source === "apple_health")).toBe(true);

    const again = await (await post({ ...body, steps: [{ day: "2026-12-14", steps: 6500 }] })).json();
    expect(again).toMatchObject({ inserted: 0, alreadyImported: 3 });
    expect(tables.health_metrics).toHaveLength(3);
    // 步數整天覆蓋
    expect(tables.daily_steps).toEqual([expect.objectContaining({ user_id: "elder-1", day: "2026-12-14", steps: 6500 })]);
  });

  it("長輩手動記過的同一次量測不再匯入", async () => {
    const at = hoursAgo(5);
    tables.health_metrics.push({ id: "m1", user_id: "elder-1", metric_type: "blood_pressure", measured_at: at, systolic: 128, diastolic: 82, source: null });
    const res = await (await post({ bloodPressure: [{ uuid: U(1), date: at, systolic: 128, diastolic: 82 }, { uuid: U(2), date: hoursAgo(2), systolic: 140, diastolic: 90 }] })).json();
    expect(res).toMatchObject({ inserted: 1, manualDuplicates: 1 });
  });

  it("在暖暖刪過的（health_import_skips）不再匯入", async () => {
    tables.health_import_skips.push({ user_id: "elder-1", source_id: U(1) });
    tables.health_import_skips.push({ user_id: "someone-else", source_id: U(2) });
    const res = await (await post({ weight: [{ uuid: U(1), date: hoursAgo(1), kg: 60 }, { uuid: U(2), date: hoursAgo(1), kg: 61 }] })).json();
    expect(res).toMatchObject({ inserted: 1, skipped: 1 });
    expect(tables.health_metrics.map((r) => r.source_id)).toEqual([U(2)]);
  });

  it("每天的步數、安靜心率、睡眠存成一列，再送一次整列覆蓋", async () => {
    await post({ days: [{ day: "2026-12-14", steps: 3000, restingHr: 64, sleepMinutes: 400 }] });
    await post({ days: [{ day: "2026-12-14", steps: 5200, sleepMinutes: 410 }] });
    expect(tables.daily_steps).toEqual([expect.objectContaining({ user_id: "elder-1", day: "2026-12-14", steps: 5200, resting_hr: null, sleep_minutes: 410 })]);
  });

  it("別人的同一個 UUID 不影響（去重是每個人自己的）", async () => {
    tables.health_metrics.push({ id: "x", user_id: "someone-else", metric_type: "weight", measured_at: hoursAgo(1), weight_kg: 70, source: "apple_health", source_id: U(9) });
    const res = await (await post({ weight: [{ uuid: U(9), date: hoursAgo(1), kg: 70 }] })).json();
    expect(res.inserted).toBe(1);
  });

  it("沒登入 401；格式不對 400", async () => {
    currentUser = null;
    expect((await post({})).status).toBe(401);
    currentUser = { id: "elder-1" };
    const bad = await POST(new NextRequest("https://nuan55.com/api/health-metrics/apple", { method: "POST", body: "not json" }));
    expect(bad.status).toBe(400);
  });
});

describe("GET / DELETE", () => {
  it("GET 回自己最近的步數；DELETE 只刪匯入的，手動記的留著", async () => {
    const today = new Date().toISOString().slice(0, 10);
    await post({
      weight: [{ uuid: U(3), date: hoursAgo(3), kg: 58 }],
      steps: [{ day: today, steps: 4321 }],
    });
    tables.health_metrics.push({ id: "manual", user_id: "elder-1", metric_type: "weight", measured_at: hoursAgo(1), weight_kg: 58, source: null });
    tables.daily_steps.push({ user_id: "someone-else", day: today, steps: 1 });

    const got = await (await GET(new NextRequest("https://nuan55.com/api/health-metrics/apple?days=7"))).json();
    expect(got.steps).toEqual([expect.objectContaining({ day: today, steps: 4321 })]);

    const del = await (await DELETE()).json();
    expect(del).toMatchObject({ ok: true, metrics: 1, steps: 1 });
    expect(tables.health_metrics.map((r) => r.id)).toEqual(["manual"]);
    expect(tables.daily_steps).toEqual([expect.objectContaining({ user_id: "someone-else" })]);
  });
});
