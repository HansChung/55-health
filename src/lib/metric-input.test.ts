import { describe, expect, it } from "vitest";
import { checkMetricInput, parseMetricNumber } from "./metric-input";

describe("parseMetricNumber", () => {
  it("空的是 null，全形和小數逗點也看得懂，亂打是 NaN", () => {
    expect(parseMetricNumber("")).toBeNull();
    expect(parseMetricNumber("  ")).toBeNull();
    expect(parseMetricNumber(undefined)).toBeNull();
    expect(parseMetricNumber("１２０")).toBe(120);
    expect(parseMetricNumber(" 65,5 ")).toBe(65.5);
    expect(Number.isNaN(parseMetricNumber("12a") as number)).toBe(true);
    expect(Number.isNaN(parseMetricNumber("-5") as number)).toBe(true);
  });
});

describe("checkMetricInput 血壓", () => {
  it("舒張壓空著（把灰色的提示 80 當成填好了）→ 說是哪一格", () => {
    expect(checkMetricInput("blood_pressure", { systolic: "128", diastolic: "" })).toEqual({
      ok: false, field: "diastolic", message: "請填舒張壓（下面那個數字）。",
    });
    expect(checkMetricInput("blood_pressure", {})).toMatchObject({ ok: false, field: "systolic" });
  });
  it("正常的值，脈搏可空、小數四捨五入成整數", () => {
    expect(checkMetricInput("blood_pressure", { systolic: "128", diastolic: "82" })).toEqual({
      ok: true, values: { systolic: 128, diastolic: 82 },
    });
    expect(checkMetricInput("blood_pressure", { systolic: "128.4", diastolic: "８２", pulse: "71.6" })).toEqual({
      ok: true, values: { systolic: 128, diastolic: 82, pulse: 72 },
    });
  });
  it("超出範圍、填反、脈搏亂打", () => {
    expect(checkMetricInput("blood_pressure", { systolic: "1280", diastolic: "82" })).toMatchObject({ ok: false, field: "systolic" });
    expect(checkMetricInput("blood_pressure", { systolic: "80", diastolic: "128" })).toMatchObject({ ok: false, field: "systolic", message: expect.stringContaining("填反") });
    expect(checkMetricInput("blood_pressure", { systolic: "128", diastolic: "82", pulse: "abc" })).toMatchObject({ ok: false, field: "pulse" });
  });
});

describe("checkMetricInput 體重、血糖", () => {
  it("體重留一位小數，血糖是整數", () => {
    expect(checkMetricInput("weight", { weight: "65.55" })).toEqual({ ok: true, values: { weight_kg: 65.6 } });
    expect(checkMetricInput("weight", { weight: "" })).toMatchObject({ ok: false, field: "weight" });
    expect(checkMetricInput("blood_glucose", { glucose: "105" })).toEqual({ ok: true, values: { glucose_mg_dl: 105 } });
    expect(checkMetricInput("blood_glucose", { glucose: "5" })).toMatchObject({ ok: false, field: "glucose" });
  });
});
