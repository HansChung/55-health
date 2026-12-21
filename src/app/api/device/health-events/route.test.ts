import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

let kind: "iphone" | "watch" = "iphone";
let authorized = true;
const recorded: unknown[][] = [];
const notified: unknown[] = [];
let recordError: Error | null = null;

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (f: () => unknown) => void f() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdmin: () => ({}) }));
vi.mock("@/lib/device-token-server", () => ({
  authenticateDevice: async () =>
    authorized
      ? { ok: true, auth: { userId: "elder", tokenId: "t1", kind } }
      : { ok: false, response: NextResponse.json({ error: "請打開暖暖 App 重新連結" }, { status: 401 }) },
}));
vi.mock("@/lib/watch-health-events-server", async (orig) => ({
  ...(await orig<typeof import("@/lib/watch-health-events-server")>()),
  recordWatchEvents: async (_a: unknown, _u: string, events: { uuid: string }[]) => {
    if (recordError) throw recordError;
    recorded.push(events);
    return events.map((e, i) => ({ id: `r${i}`, source_uuid: e.uuid }));
  },
  notifyFamilyWatchEvents: async (_a: unknown, _u: string, rows: unknown[]) => {
    notified.push(rows);
    return 1;
  },
}));

import { POST } from "./route";

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/device/health-events", { method: "POST", headers: { authorization: "Bearer nd1_x" }, body: JSON.stringify(body) }));
const recent = new Date(Date.now() - 60_000).toISOString();
const UUID = "11111111-2222-4333-8444-555555555555";

beforeEach(() => {
  kind = "iphone";
  authorized = true;
  recordError = null;
  recorded.length = 0;
  notified.length = 0;
});

describe("POST /api/device/health-events", () => {
  it("iPhone 送來的存起來並通知", async () => {
    const res = await post({ events: [{ uuid: UUID, kind: "fall", at: recent }, { uuid: "bad", kind: "fall", at: recent }] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, inserted: 1, dropped: 1 });
    expect(recorded[0]).toHaveLength(1);
    expect(notified).toHaveLength(1);
  });

  it("手錶的權杖不收（只讓 iPhone 讀）", async () => {
    kind = "watch";
    const res = await post({ events: [{ uuid: UUID, kind: "fall", at: recent }] });
    expect(res.status).toBe(403);
    expect(recorded).toHaveLength(0);
  });

  it("沒權杖 401、壞 JSON 400", async () => {
    authorized = false;
    expect((await post({ events: [] })).status).toBe(401);
    authorized = true;
    const bad = await POST(new NextRequest("http://localhost/api/device/health-events", { method: "POST", headers: { authorization: "Bearer nd1_x" }, body: "{" }));
    expect(bad.status).toBe(400);
  });

  it("表還沒建回 503", async () => {
    recordError = Object.assign(new Error("x"), { cause: { code: "42P01", message: "relation watch_health_events does not exist" } });
    const res = await post({ events: [{ uuid: UUID, kind: "fall", at: recent }] });
    expect(res.status).toBe(503);
  });
});
