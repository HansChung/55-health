import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => undefined }));

const signedIn: string[] = [];
const lineRows: Record<string, unknown>[] = [];
const admin = {
  from: () => {
    const filters: [string, unknown][] = [];
    const q = {
      select: () => q,
      update: () => q,
      eq: (k: string, v: unknown) => (filters.push([k, v]), q),
      maybeSingle: async () => ({ data: lineRows.find((r) => filters.every(([k, v]) => r[k] === v)) ?? null, error: null }),
      insert: async (row: Record<string, unknown>) => (lineRows.push(row), { error: null }),
      then: (f: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(f),
    };
    return q;
  },
  auth: {
    admin: {
      createUser: async ({ email }: { email: string }) => ({ data: { user: { id: "new-user", email } }, error: null }),
      getUserById: async (id: string) => ({ data: { user: { id, email: "x@line-login.invalid" } }, error: null }),
      generateLink: async () => ({ data: { properties: { hashed_token: "h" } }, error: null }),
    },
  },
};
const server = {
  auth: {
    verifyOtp: async () => (signedIn.push("ok"), { error: null }),
    getUser: async () => ({ data: { user: null } }),
  },
};
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdmin: () => admin, createSupabaseServer: async () => server }));
vi.mock("@/lib/login-events-server", () => ({ recordLoginEvent: async () => undefined }));

const { GET, POST } = await import("./route");

const verifyBodies: URLSearchParams[] = [];
beforeEach(() => {
  vi.stubEnv("LINE_LOGIN_CHANNEL_ID", "1650000000");
  vi.stubEnv("LINE_LOGIN_CHANNEL_SECRET", "secret");
  signedIn.length = 0;
  lineRows.length = 0;
  verifyBodies.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: { body: URLSearchParams }) => {
      verifyBodies.push(init.body);
      return new Response(JSON.stringify({ sub: "U123", aud: "1650000000", nonce: init.body.get("nonce"), name: "阿嬤" }), { status: 200 });
    })
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("/api/auth/line/native", () => {
  it("hands out the channel id and a nonce, then signs in with a token bound to that nonce", async () => {
    const got = await GET(new NextRequest("https://nuan55.com/api/auth/line/native"));
    const setup = (await got.json()) as { channelId: string; nonce: string; email: boolean };
    expect(setup.channelId).toBe("1650000000");
    expect(got.cookies.get("nuan_line_native")?.value).toBe(setup.nonce);

    const res = await POST(
      new NextRequest("https://nuan55.com/api/auth/line/native", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `nuan_line_native=${setup.nonce}` },
        body: JSON.stringify({ idToken: "x".repeat(40) }),
      })
    );
    expect(await res.json()).toEqual({ ok: true, isNew: true });
    expect(verifyBodies[0].get("nonce")).toBe(setup.nonce);
    expect(verifyBodies[0].get("client_id")).toBe("1650000000");
    expect(lineRows[0]).toMatchObject({ line_user_id: "U123", user_id: "new-user" });
    expect(signedIn).toEqual(["ok"]);
    // nonce 用過就清掉
    expect(res.cookies.get("nuan_line_native")?.value).toBe("");
  });

  it("refuses without the nonce cookie", async () => {
    const res = await POST(
      new NextRequest("https://nuan55.com/api/auth/line/native", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken: "x".repeat(40) }),
      })
    );
    expect((await res.json()).error).toBe("expired");
    expect(verifyBodies).toEqual([]);
  });

  it("is hidden when LINE login is not configured", async () => {
    vi.stubEnv("LINE_LOGIN_CHANNEL_ID", "");
    expect((await GET(new NextRequest("https://nuan55.com/api/auth/line/native"))).status).toBe(404);
  });
});
