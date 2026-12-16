import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { NextRequest } from "next/server";

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => undefined }));

// ── 假的 Supabase：apple_accounts 一張表＋幾個帳號 ──
type Row = Record<string, unknown>;
const db = { apple: [] as Row[], users: [] as { id: string; email: string }[], signedIn: [] as string[], currentUser: null as string | null };

function table(rows: Row[]) {
  const filters: [string, unknown][] = [];
  let patch: Row | null = null;
  const match = () => rows.filter((r) => filters.every(([k, v]) => r[k] === v));
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => {
      filters.push([k, v]);
      if (patch) {
        for (const r of match()) Object.assign(r, patch);
        return Promise.resolve({ error: null });
      }
      return q;
    },
    maybeSingle: async () => ({ data: match()[0] ?? null, error: null }),
    insert: async (row: Row) => {
      if (rows.some((r) => r.apple_user_id === row.apple_user_id || r.user_id === row.user_id)) {
        return { error: { code: "23505", message: "dup" } };
      }
      rows.push({ refresh_token: null, ...row });
      return { error: null };
    },
    update: (p: Row) => {
      patch = p;
      return q;
    },
  };
  return q;
}

const admin = {
  from: (name: string) => {
    if (name !== "apple_accounts") throw new Error(`unexpected table ${name}`);
    return table(db.apple);
  },
  auth: {
    admin: {
      createUser: async ({ email }: { email: string }) => {
        if (db.users.some((u) => u.email === email)) return { data: null, error: { message: "A user with this email address has already been registered", code: "email_exists" } };
        const user = { id: `u${db.users.length + 1}`, email };
        db.users.push(user);
        return { data: { user }, error: null };
      },
      getUserById: async (id: string) => ({ data: { user: db.users.find((u) => u.id === id) ?? null }, error: null }),
      generateLink: async ({ email }: { email: string }) => {
        const user = db.users.find((u) => u.email === email);
        return { data: { user, properties: { hashed_token: `hash:${user?.id}` } }, error: null };
      },
      deleteUser: async () => ({ error: null }),
    },
  },
};

const server = {
  auth: {
    verifyOtp: async ({ token_hash }: { token_hash: string }) => {
      db.signedIn.push(token_hash.replace("hash:", ""));
      return { error: null };
    },
    getUser: async () => ({ data: { user: db.currentUser ? db.users.find((u) => u.id === db.currentUser) : null } }),
  },
};

vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdmin: () => admin, createSupabaseServer: async () => server }));
vi.mock("@/lib/login-events-server", () => ({ recordLoginEvent: async () => undefined }));

const { GET, POST } = await import("./route");

let privateKey: KeyObject;
let jwk: Record<string, unknown>;
beforeAll(() => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  privateKey = pair.privateKey;
  jwk = { ...pair.publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" };
});

beforeEach(() => {
  db.apple.length = 0;
  db.users.length = 0;
  db.signedIn.length = 0;
  db.currentUser = null;
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })));
});
afterEach(() => vi.unstubAllGlobals());

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function identityToken(claims: Record<string, unknown>) {
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: "RS256", kid: "k1" })}.${b64({
    iss: "https://appleid.apple.com", aud: "com.nuannuan.app", iat: now, exp: now + 600, email_verified: "true", ...claims,
  })}`;
  return `${head}.${sign("RSA-SHA256", Buffer.from(head), privateKey).toString("base64url")}`;
}

async function login(claims: Record<string, unknown>, extra: Record<string, unknown> = {}, nonceOverride?: string) {
  const got = await GET(new NextRequest("https://nuan55.com/api/auth/apple/native"));
  const { nonce } = (await got.json()) as { nonce: string };
  const cookie = got.cookies.get("nuan_apple_native")?.value;
  expect(cookie).toBe(nonce);
  const req = new NextRequest("https://nuan55.com/api/auth/apple/native", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `nuan_apple_native=${nonceOverride ?? nonce}` },
    body: JSON.stringify({ identityToken: identityToken({ nonce, ...claims }), ...extra }),
  });
  const res = await POST(req);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe("POST /api/auth/apple/native", () => {
  it("creates an account on first sign-in, then signs the same Apple ID back in", async () => {
    const first = await login({ sub: "apple-1", email: "mei@example.com" }, { givenName: "美玉", familyName: "王" });
    expect(first).toEqual({ status: 200, body: { ok: true, isNew: true } });
    expect(db.users).toEqual([{ id: "u1", email: "mei@example.com" }]);
    expect(db.apple[0]).toMatchObject({ apple_user_id: "apple-1", user_id: "u1", is_private_email: false });
    expect(db.signedIn).toEqual(["u1"]);

    const again = await login({ sub: "apple-1", email: "mei@example.com" });
    expect(again.body).toEqual({ ok: true, isNew: false });
    expect(db.users).toHaveLength(1);
    expect(db.signedIn).toEqual(["u1", "u1"]);
  });

  it("never merges into an existing account with the same email", async () => {
    db.users.push({ id: "old", email: "mei@example.com" });
    const r = await login({ sub: "apple-2", email: "mei@example.com" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("email_exists");
    expect(db.signedIn).toEqual([]);
    expect(db.apple).toEqual([]);
  });

  it("re-attaches a half-created account on a private relay address", async () => {
    db.users.push({ id: "relay", email: "abc@privaterelay.appleid.com" });
    const r = await login({ sub: "apple-3", email: "abc@privaterelay.appleid.com", is_private_email: "true" });
    expect(r.body).toEqual({ ok: true, isNew: true });
    expect(db.apple[0]).toMatchObject({ apple_user_id: "apple-3", user_id: "relay", is_private_email: true });
    expect(db.signedIn).toEqual(["relay"]);
  });

  it("uses a placeholder address when Apple gives no email", async () => {
    const r = await login({ sub: "000111.abc" });
    expect(r.body.ok).toBe(true);
    expect(db.users[0].email).toBe("apple-000111abc@apple-login.invalid");
  });

  it("rejects a token from another login (nonce mismatch) and a missing nonce cookie", async () => {
    expect((await login({ sub: "apple-4" }, {}, "someone-elses-nonce")).body.error).toBe("failed");
    const req = new NextRequest("https://nuan55.com/api/auth/apple/native", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identityToken: identityToken({ sub: "apple-4", nonce: "x" }) }),
    });
    expect((await (await POST(req)).json()).error).toBe("expired");
    expect(db.users).toEqual([]);
  });

  it("links Apple to the signed-in account, and refuses an Apple ID already used elsewhere", async () => {
    db.users.push({ id: "me", email: "me@example.com" });
    db.currentUser = "me";
    const r = await login({ sub: "apple-5", email: "other@example.com" }, { mode: "link" });
    expect(r.body).toEqual({ ok: true, isNew: false });
    expect(db.apple[0]).toMatchObject({ apple_user_id: "apple-5", user_id: "me" });
    expect(db.signedIn).toEqual([]);

    db.users.push({ id: "you", email: "you@example.com" });
    db.currentUser = "you";
    expect((await login({ sub: "apple-5" }, { mode: "link" })).body.error).toBe("taken");
  });

  it("needs a signed-in user to link", async () => {
    expect((await login({ sub: "apple-6" }, { mode: "link" })).body.error).toBe("need_login");
  });
});
