import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = [
  { id: "web1", endpoint: "https://web.push.apple.com/abc", p256dh: "k", auth: "a" },
  { id: "ios1", endpoint: "apns:" + "a".repeat(64), p256dh: "", auth: "" },
  { id: "ios2", endpoint: "apns:" + "c".repeat(64), p256dh: "", auth: "" },
  { id: "ios3", endpoint: "apns:broken", p256dh: "", auth: "" },
];
const deleted: string[] = [];

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({
    from: () => ({
      select: () => ({ eq: async () => ({ data: rows, error: null }) }),
      delete: () => ({ eq: async (_col: string, id: string) => { deleted.push(id); return { error: null }; } }),
    }),
  }),
}));

const webSend = vi.fn(async () => ({}));
vi.mock("web-push", () => ({ default: { setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => webSend(...(a as [])) } }));

const apnsSend = vi.fn(async (token: string) => (token.startsWith("c") ? "gone" : "sent"));
vi.mock("@/lib/push/apns", async (orig) => ({
  ...(await orig<typeof import("./apns")>()),
  sendApns: (token: string) => apnsSend(token),
}));

import { sendPushToUser } from "./send";

describe("sendPushToUser", () => {
  beforeEach(() => {
    deleted.length = 0;
    webSend.mockClear();
    apnsSend.mockClear();
    vi.unstubAllEnvs();
  });

  it("瀏覽器走 Web Push，iPhone App 走 APNs；不要的裝置碼刪掉", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubEnv("APNS_KEY_ID", "k");
    vi.stubEnv("APNS_TEAM_ID", "t");
    vi.stubEnv("APNS_KEY_P8", "p");
    const out = await sendPushToUser("u1", { title: "t", body: "b", url: "/?open=x", tag: "x" });
    expect(webSend).toHaveBeenCalledTimes(1);
    expect(apnsSend.mock.calls.map((c) => c[0])).toEqual(["a".repeat(64), "c".repeat(64)]);
    expect(out).toEqual({ sent: 2, removed: 2 });
    expect(deleted.sort()).toEqual(["ios2", "ios3"]);
  });

  it("只有 APNs 金鑰也能送 iPhone，瀏覽器那筆略過", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "");
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    vi.stubEnv("APNS_KEY_ID", "k");
    vi.stubEnv("APNS_TEAM_ID", "t");
    vi.stubEnv("APNS_KEY_P8", "p");
    const out = await sendPushToUser("u1", { title: "t", body: "b" });
    expect(webSend).not.toHaveBeenCalled();
    expect(out.sent).toBe(1);
  });

  it("只有 VAPID：iPhone 那幾筆不動（也不刪）", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubEnv("APNS_KEY_ID", "");
    const out = await sendPushToUser("u1", { title: "t", body: "b" });
    expect(apnsSend).not.toHaveBeenCalled();
    expect(out).toEqual({ sent: 1, removed: 0 });
    expect(deleted).toEqual([]);
  });
});
