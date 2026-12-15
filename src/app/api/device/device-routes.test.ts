import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// 假的 Supabase：只做這幾個路由用到的（select／eq／is／in／insert／update／single／maybeSingle）
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = { device_tokens: [], profiles: [] };
let currentUser: { id: string } | null = { id: "elder-1" };
let seq = 0;

function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let insertRow: Row | null = null;
  let patch: Row | null = null;
  const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
  const run = (): { data: unknown; error: null } => {
    if (insertRow) {
      const row = { id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, revoked_at: null, ...insertRow };
      tables[table].push(row);
      return { data: [row], error: null };
    }
    if (patch) {
      const hit = rows();
      hit.forEach((r) => Object.assign(r, patch));
      return { data: hit, error: null };
    }
    return { data: rows(), error: null };
  };
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
    is: (k: string, v: unknown) => (filters.push((r) => (r[k] ?? null) === v), q),
    in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
    gte: () => q,
    order: () => q,
    limit: () => q,
    insert: (row: Row) => ((insertRow = row), q),
    update: (p: Row) => ((patch = p), q),
    single: async () => {
      const { data } = run();
      return { data: (data as Row[])[0] ?? null, error: (data as Row[])[0] ? null : { message: "no rows" } };
    },
    maybeSingle: async () => ({ data: (run().data as Row[])[0] ?? null, error: null }),
    then: (f: (v: unknown) => unknown) => Promise.resolve(run()).then(f),
  };
  return q;
}

const checkins: string[] = [];
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({ from: query }),
  createSupabaseServer: async () => ({ auth: { getUser: async () => ({ data: { user: currentUser } }) }, from: query }),
}));
vi.mock("@/lib/daily-checkin-server", () => ({
  todayCheckin: async (_a: unknown, id: string) => (checkins.includes(id) ? "2026-12-15T01:00:00.000Z" : null),
  recordCheckin: async (_a: unknown, id: string) => {
    const first = !checkins.includes(id);
    checkins.push(id);
    return { checkedAt: "2026-12-15T01:00:00.000Z", first };
  },
  notifyFamilyRelieved: async () => 0,
}));
vi.mock("@/lib/clinic-appointments-server", () => ({ upcomingAppointments: async () => [] }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => undefined }));

const tokens = await import("../device-tokens/route");
const tokenById = await import("../device-tokens/[id]/route");
const self = await import("./route");
const summary = await import("./summary/route");
const checkin = await import("./checkin/route");
const take = await import("./medications/take/route");

const url = (p: string) => `https://nuan55.com${p}`;
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });
async function issue(kind = "iphone") {
  const res = await tokens.POST(new NextRequest(url("/api/device-tokens"), { method: "POST", body: JSON.stringify({ kind, label: "媽媽的 iPhone" }) }));
  return (await res.json()) as { token: string; id: string; userId: string };
}

beforeEach(() => {
  tables.device_tokens = [];
  tables.profiles = [
    {
      id: "elder-1",
      updated_at: "2026-12-01T00:00:00.000Z",
      medications: [{ name: "降血壓藥", added_at: "a1", reminder_times: ["00:00", "23:59"] }],
    },
    { id: "elder-2", updated_at: null, medications: [{ name: "別人的藥", reminder_times: ["00:00"] }] },
  ];
  checkins.length = 0;
  currentUser = { id: "elder-1" };
});

describe("裝置權杖 API", () => {
  it("沒登入不能發；發了之後資料庫只有雜湊", async () => {
    currentUser = null;
    const denied = await tokens.POST(new NextRequest(url("/api/device-tokens"), { method: "POST", body: JSON.stringify({ kind: "iphone" }) }));
    expect(denied.status).toBe(401);
    currentUser = { id: "elder-1" };
    const { token, userId } = await issue();
    expect(userId).toBe("elder-1");
    expect(JSON.stringify(tables.device_tokens)).not.toContain(token);
    expect(tables.device_tokens[0]).toMatchObject({ user_id: "elder-1", kind: "iphone", label: "媽媽的 iPhone" });
  });

  it("權杖：讀摘要、報平安、標記吃藥，只動到自己", async () => {
    const { token } = await issue();
    const s = await summary.GET(new NextRequest(url("/api/device/summary"), { headers: bearer(token) }));
    expect(s.status).toBe(200);
    const body = await s.json();
    expect(body.medicines.pending.map((p: { time: string }) => p.time)).toEqual(["00:00", "23:59"]);
    expect(body.checkin.checkedAt).toBeNull();

    const c = await checkin.POST(new NextRequest(url("/api/device/checkin"), { method: "POST", headers: bearer(token) }));
    expect(await c.json()).toMatchObject({ first: true });
    expect(checkins).toEqual(["elder-1"]);

    const t = await take.POST(new NextRequest(url("/api/device/medications/take"), {
      method: "POST", headers: bearer(token), body: JSON.stringify({ name: "降血壓藥", added_at: "a1", time: "00:00" }),
    }));
    expect(t.status).toBe(200);
    const meds = tables.profiles[0].medications as { taken_times?: { times: string[] } }[];
    expect(meds[0].taken_times?.times).toEqual(["00:00"]);
    expect((tables.profiles[1].medications as Row[])[0].taken_times).toBeUndefined();

    const missing = await take.POST(new NextRequest(url("/api/device/medications/take"), {
      method: "POST", headers: bearer(token), body: JSON.stringify({ name: "別人的藥" }),
    }));
    expect(missing.status).toBe(404);
  });

  it("沒有權杖、假的、Supabase 的 JWT 都不行", async () => {
    for (const headers of [{}, bearer("nd1_" + "x".repeat(43)), { authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.e30.sig" }]) {
      const res = await summary.GET(new NextRequest(url("/api/device/summary"), { headers }));
      expect(res.status).toBe(401);
    }
  });

  it("90 天沒用就失效", async () => {
    const { token } = await issue();
    tables.device_tokens[0].last_used_at = new Date(Date.now() - 91 * 86_400_000).toISOString();
    const res = await summary.GET(new NextRequest(url("/api/device/summary"), { headers: bearer(token) }));
    expect(res.status).toBe(401);
  });

  it("我的 → 已連結的裝置：列出、一個一個取消；不能取消別人的", async () => {
    const a = await issue();
    const b = await issue();
    const list = await (await tokens.GET()).json();
    expect(list.devices).toHaveLength(2);
    expect(JSON.stringify(list)).not.toContain(a.token);

    currentUser = { id: "elder-2" };
    const other = await tokenById.DELETE(new NextRequest(url(`/api/device-tokens/${a.id}`), { method: "DELETE" }), { params: Promise.resolve({ id: a.id }) });
    expect(other.status).toBe(404);

    currentUser = { id: "elder-1" };
    const ok = await tokenById.DELETE(new NextRequest(url(`/api/device-tokens/${a.id}`), { method: "DELETE" }), { params: Promise.resolve({ id: a.id }) });
    expect(ok.status).toBe(200);
    expect((await summary.GET(new NextRequest(url("/api/device/summary"), { headers: bearer(a.token) }))).status).toBe(401);
    expect((await summary.GET(new NextRequest(url("/api/device/summary"), { headers: bearer(b.token) }))).status).toBe(200);
    expect((await (await tokens.GET()).json()).devices).toHaveLength(1);
  });

  it("登出／換人：權杖自己撤銷自己；已經失效的也回成功", async () => {
    const { token } = await issue();
    const res = await self.DELETE(new NextRequest(url("/api/device"), { method: "DELETE", headers: bearer(token) }));
    expect(res.status).toBe(200);
    expect(tables.device_tokens[0].revoked_at).toBeTruthy();
    expect((await summary.GET(new NextRequest(url("/api/device/summary"), { headers: bearer(token) }))).status).toBe(401);
    const again = await self.DELETE(new NextRequest(url("/api/device"), { method: "DELETE", headers: bearer(token) }));
    expect(again.status).toBe(200);
  });

  it("超過 10 個有效的，最舊的自動撤銷", async () => {
    for (let i = 0; i < 12; i++) await issue();
    expect(tables.device_tokens.filter((r) => !r.revoked_at)).toHaveLength(10);
  });
});
