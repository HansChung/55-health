import { expect, it } from "vitest";
import { productMetrics } from "./product-metrics";

it("只算 10 分鐘內的完成者，排除管理員及七天未滿的新用戶", () => {
  const start = "2026-12-01T15:59:00Z";
  const event = (name: string, minute: number, user_id = "u") => ({
    name, detail: { id: "ask" }, user_id, kind: "usage",
    created_at: new Date(Date.parse(start) + minute * 60000).toISOString(),
  });
  const rows = [event("ask_sent", 10), event("app_open", 2), event("menu_open", 0), event("menu_open", 0),
    event("ask_sent", 0, "v"), event("menu_open", 1, "v"), event("ask_sent", 12, "v"),
    event("menu_open", 2, "admin"), event("ask_sent", 3, "admin")];
  const profiles = [{ id: "u", created_at: start }, { id: "admin", created_at: start },
    { id: "new", created_at: "2026-12-07T00:00:00Z" }];
  const result = productMetrics(rows, ["admin"], profiles, new Date("2026-12-08T16:00:00Z"));
  expect(result.flows[0]).toMatchObject({ completed: 1, started: 2 });
  expect(result).toMatchObject({ activated: 1, observed: 2, eligible: 1, returned: 1 });
});

it("LINE 網頁登入把啟動和回傳分開，排除綁定及原生 App", async () => {
  const { lineLoginMetrics } = await import("./product-metrics");
  const event = (name: string, extra = {}) => ({ name: "line_login_" + name, detail: { mode: "login", ...extra } });
  expect(lineLoginMetrics([event("start"), event("start"), event("failed", { code: "other_browser" }),
    event("ok", { retry: true, new_account: true }), event("ok", { native: true }), event("ok", { mode: "link" })]))
    .toEqual({ starts: 2, ok: 1, fresh: 1, failed: 1, missing: 1, recovered: 1 });
});
