import { describe, expect, it } from "vitest";
import { checkMetricInput } from "./metric-input";

describe("checkMetricInput", () => {
  it("empty required fields get a clear message instead of being sent as 0", () => {
    const r = checkMetricInput("blood_pressure", { systolic: "130", diastolic: "", pulse: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("低壓");
    const w = checkMetricInput("weight", { weight: "  " });
    expect(w.ok).toBe(false);
  });

  it("pulse is optional", () => {
    expect(checkMetricInput("blood_pressure", { systolic: "128", diastolic: "82" })).toEqual({
      ok: true, values: { systolic: 128, diastolic: 82 },
    });
  });

  it("rounds decimals for integer fields and accepts full-width digits", () => {
    expect(checkMetricInput("blood_pressure", { systolic: "１２８", diastolic: "81.6", pulse: "72.0" })).toEqual({
      ok: true, values: { systolic: 128, diastolic: 82, pulse: 72 },
    });
    expect(checkMetricInput("weight", { weight: "65，55" })).toEqual({ ok: true, values: { weight_kg: 65.6 } });
  });

  it("rejects out-of-range and swapped values", () => {
    expect(checkMetricInput("blood_glucose", { glucose: "5" }).ok).toBe(false);
    expect(checkMetricInput("blood_pressure", { systolic: "80", diastolic: "120" }).ok).toBe(false);
    expect(checkMetricInput("blood_pressure", { systolic: "130", diastolic: "80", pulse: "abc" }).ok).toBe(false);
  });
});
