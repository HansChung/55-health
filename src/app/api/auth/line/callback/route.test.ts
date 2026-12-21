import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { LINE_STATE_COOKIE, LINE_WEB_RETRY } from "@/lib/line-login";
import { GET as start } from "../start/route";
import { GET as finish } from "./route";
import { GET as status } from "../route";

const calls = vi.hoisted(() => ({ exchange: vi.fn(), verify: vi.fn(), sign: vi.fn() }));
vi.mock("next/server", async orig => ({ ...await orig<typeof import("next/server")>(), after: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdmin: () => ({}), createSupabaseServer: async () => ({auth:{getUser:async()=>({data:{user:null}})}}),
}));
vi.mock("@/lib/line-login-server", () => ({
  exchangeLineCode: calls.exchange, verifyLineIdToken: calls.verify, signInAsUser: calls.sign,
  linkedUserId: async () => "known", recordLineEvent: vi.fn(), createLineUser: vi.fn(),
}));
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://nuan55.com");
  vi.stubEnv("LINE_LOGIN_CHANNEL_ID", "test");
  vi.stubEnv("LINE_LOGIN_CHANNEL_SECRET", "test");
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
function request(path: string, cookies: Record<string,string> = {}) {
  const req = new NextRequest("https://nuan55.com/api/auth/line" + path);
  for (const [key,value] of Object.entries(cookies)) req.cookies.set(key, value);
  return req;
}
it("首次正常跳轉，回來沒有 cookie 就改用網頁，重新驗證後清除偏好", async () => {
  const first = await start(request("/start"));
  expect(new URL(first.headers.get("location")!).searchParams.has("disable_auto_login")).toBe(false);
  const bad = await finish(request("/callback?code=old&state=lost"));
  expect(bad.headers.get("location")).toContain("line_error=other_browser");
  expect(bad.cookies.get(LINE_WEB_RETRY)).toMatchObject({ value:"1",httpOnly:true,secure:true,maxAge:600 });
  expect(calls.exchange).not.toHaveBeenCalled();
  const retry = { [LINE_WEB_RETRY]:"1" };
  expect((await (await status(request("", retry))).json()).retry).toBe(true);
  const second = await start(request("/start",retry));
  const url = new URL(second.headers.get("location")!);
  expect(url.searchParams.get("disable_auto_login")).toBe("true");
  const raw = second.cookies.get(LINE_STATE_COOKIE)!.value;
  const state = JSON.parse(raw);
  expect(state.nonce).not.toBe(JSON.parse(first.cookies.get(LINE_STATE_COOKIE)!.value).nonce);
  calls.exchange.mockResolvedValue("token");
  calls.verify.mockResolvedValue({sub:"verified"});
  const done = await finish(request("/callback?code=new&state="+state.state,{ ...retry,[LINE_STATE_COOKIE]:raw }));
  expect(calls.verify).toHaveBeenCalledWith(expect.anything(),"token",state.nonce);
  expect(calls.sign).toHaveBeenCalledOnce();
  expect(done.cookies.get(LINE_WEB_RETRY)?.maxAge).toBe(0);
  expect(done.cookies.get(LINE_STATE_COOKIE)?.maxAge).toBe(0);
});
it("舊分頁回傳不清除新分頁的登入憑證，也不能完成登入", async () => {
  const res = await finish(request("/callback?code=old&state=wrong",{
    [LINE_STATE_COOKIE]:JSON.stringify({state:"current",nonce:"current"}),[LINE_WEB_RETRY]:"1",
  }));
  expect(res.headers.get("location")).toContain("line_error=expired");
  expect(res.cookies.has(LINE_STATE_COOKIE)).toBe(false);
  expect(calls.exchange).not.toHaveBeenCalled();
});
it("按取消不啟用備援",async()=>{
  const res = await finish(request("/callback?error=access_denied"));
  expect(res.cookies.has(LINE_WEB_RETRY)).toBe(false);
  expect(res.headers.get("location")).toContain("line_error=cancelled");
});
