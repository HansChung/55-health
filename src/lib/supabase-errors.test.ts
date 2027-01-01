import { describe, expect, it } from "vitest";
import { isCheckViolation, isMissingTable } from "./supabase-errors";

describe("isMissingTable", () => {
  it("認得 Postgres 42P01 與 PostgREST PGRST205", () => {
    expect(isMissingTable({ code: "42P01", message: 'relation "smart_sparks" does not exist' })).toBe(true);
    expect(
      isMissingTable({
        code: "PGRST205",
        message: "Could not find the table 'public.smart_sparks' in the schema cache",
      })
    ).toBe(true);
  });

  it("沒有 code 時看訊息，且可指定表名", () => {
    const err = { message: "Could not find the table 'public.smart_sparks' in the schema cache" };
    expect(isMissingTable(err)).toBe(true);
    expect(isMissingTable(err, "smart_sparks")).toBe(true);
    expect(isMissingTable(err, "other_table")).toBe(false);
    expect(isMissingTable({ message: 'relation "public.smart_sparks" does not exist' }, "smart_sparks")).toBe(true);
  });

  it("check constraint 違反不算表不存在（2026-12-08 正式站的誤判）", () => {
    const err = {
      code: "23514",
      message: 'new row for relation "smart_sparks" violates check constraint "smart_sparks_source_check"',
    };
    expect(isMissingTable(err, "smart_sparks")).toBe(false);
    expect(isCheckViolation(err)).toBe(true);
  });

  it("其他錯誤與空值", () => {
    expect(isMissingTable(null)).toBe(false);
    expect(isMissingTable(undefined)).toBe(false);
    expect(isMissingTable({ code: "42501", message: "permission denied for table smart_sparks" }, "smart_sparks")).toBe(false);
    expect(isCheckViolation({ code: "23505", message: "duplicate key" })).toBe(false);
    expect(isCheckViolation(null)).toBe(false);
  });
});
