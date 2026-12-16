import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// 刪一筆健康紀錄：從 Apple 健康匯入的要記下 HealthKit UUID（health_import_skips），之後同步不會再帶回來
type Row = Record<string, unknown>;
let deleted: Row[] = [];
const skips: Row[] = [];

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServer: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "elder-1" } } }) },
    from: () => {
      const q = {
        delete: () => q,
        eq: () => q,
        select: async () => ({ data: deleted, error: null }),
      };
      return q;
    },
  }),
  createSupabaseAdmin: () => ({
    from: (table: string) => ({
      upsert: async (row: Row) => {
        expect(table).toBe("health_import_skips");
        skips.push(row);
        return { error: null };
      },
    }),
  }),
}));

const { DELETE } = await import("./route");
const del = () => DELETE(new NextRequest("https://nuan55.com/api/health-metrics/m1", { method: "DELETE" }), { params: Promise.resolve({ id: "m1" }) });

beforeEach(() => { skips.length = 0; });

describe("DELETE /api/health-metrics/[id]", () => {
  it("刪掉匯入的那筆 → 記下 UUID", async () => {
    deleted = [{ id: "m1", source: "apple_health", source_id: "ABC" }];
    expect((await del()).status).toBe(200);
    expect(skips).toEqual([{ user_id: "elder-1", source_id: "ABC" }]);
  });

  it("手動記的、或已經不在的 → 不記", async () => {
    deleted = [{ id: "m1", source: null, source_id: null }];
    await del();
    deleted = [];
    await del();
    expect(skips).toEqual([]);
  });
});
