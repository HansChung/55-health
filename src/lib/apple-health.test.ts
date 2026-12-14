import { describe, expect, it } from "vitest";
import { alertableReading, formatSteps, isManualDuplicate, normalizeAppleImport } from "./apple-health";

const NOW = Date.parse("2026-12-15T04:00:00Z");
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const U1 = "6F1C2E9A-1111-4A2B-9C3D-0123456789AB";
const U2 = "6F1C2E9A-2222-4A2B-9C3D-0123456789AB";
const U3 = "6f1c2e9a-3333-4a2b-9c3d-0123456789ab";

describe("normalizeAppleImport", () => {
  it("血壓、血糖、體重整理成 health_metrics 的列，標來源和 HealthKit UUID", () => {
    const r = normalizeAppleImport({
      bloodPressure: [{ uuid: U1, date: ago(2), systolic: 132.4, diastolic: 84.6 }],
      glucose: [{ uuid: U2, date: ago(3), mgdl: 108.2, mealTime: "after_meal" }],
      weight: [{ uuid: U3, date: ago(5), kg: 61.27 }],
      steps: [{ day: "2026-12-15", steps: 3210.6 }, { day: "2026-12-14", steps: 8123 }],
    }, NOW);
    expect(r.dropped).toBe(0);
    expect(r.metrics).toEqual([
      expect.objectContaining({ metric_type: "blood_pressure", systolic: 132, diastolic: 85, source: "apple_health", source_id: U1, measured_at: ago(2) }),
      expect.objectContaining({ metric_type: "blood_glucose", glucose_mg_dl: 108, glucose_context: "after_meal", source_id: U2 }),
      expect.objectContaining({ metric_type: "weight", weight_kg: 61.3, source_id: U3.toUpperCase() }),
    ]);
    expect(r.steps).toEqual([{ day: "2026-12-15", steps: 3211 }, { day: "2026-12-14", steps: 8123 }]);
  });

  it("超出手動記錄的範圍、格式不對、太舊、未來時間的都不收", () => {
    const r = normalizeAppleImport({
      bloodPressure: [
        { uuid: U1, date: ago(1), systolic: 400, diastolic: 80 },
        { uuid: "not-a-uuid", date: ago(1), systolic: 120, diastolic: 80 },
        { uuid: U2, date: ago(24 * 40), systolic: 120, diastolic: 80 },
        { uuid: U3, date: new Date(NOW + 3600_000).toISOString(), systolic: 120, diastolic: 80 },
      ],
      glucose: [{ uuid: U1, date: "昨天", mgdl: 100 }, { uuid: U2, date: ago(1), mgdl: 5 }],
      weight: [{ uuid: U1, date: ago(1), kg: "60" }],
      steps: [{ day: "2026-10-01", steps: 100 }, { day: "2026-12-15", steps: -1 }, { day: "12/15", steps: 10 }],
    }, NOW);
    expect(r.metrics).toEqual([]);
    expect(r.steps).toEqual([]);
    expect(r.dropped).toBe(10);
  });

  it("同一個 UUID 送兩次只留一筆；不認得的飯前飯後當沒有", () => {
    const r = normalizeAppleImport({
      glucose: [{ uuid: U1, date: ago(1), mgdl: 100, mealTime: "fasting" }, { uuid: U1, date: ago(1), mgdl: 100 }],
    }, NOW);
    expect(r.metrics).toHaveLength(1);
    expect(r.metrics[0].glucose_context).toBeNull();
    expect(r.dropped).toBe(1);
  });

  it("不是陣列就當沒有", () => {
    expect(normalizeAppleImport({ bloodPressure: "x", glucose: null, weight: {}, steps: 3 }, NOW)).toEqual({ metrics: [], steps: [], dropped: 0 });
  });
});

describe("isManualDuplicate", () => {
  const bp = normalizeAppleImport({ bloodPressure: [{ uuid: U1, date: ago(2), systolic: 130, diastolic: 80 }] }, NOW).metrics[0];
  const manual = (o: Partial<{ metric_type: string; measured_at: string; systolic: number; diastolic: number; weight_kg: number; glucose_mg_dl: number }>) => ({
    metric_type: "blood_pressure", measured_at: ago(2), systolic: null, diastolic: null, weight_kg: null, glucose_mg_dl: null, ...o,
  });

  it("同類型、同數值、15 分鐘內 → 同一次量測", () => {
    expect(isManualDuplicate(bp, [manual({ systolic: 130, diastolic: 80, measured_at: new Date(Date.parse(ago(2)) + 10 * 60_000).toISOString() })])).toBe(true);
  });
  it("數值不同或隔太久 → 不算", () => {
    expect(isManualDuplicate(bp, [manual({ systolic: 131, diastolic: 80 })])).toBe(false);
    expect(isManualDuplicate(bp, [manual({ systolic: 130, diastolic: 80, measured_at: ago(3) })])).toBe(false);
  });
  it("體重差 0.1 公斤以內算同一次", () => {
    const w = normalizeAppleImport({ weight: [{ uuid: U2, date: ago(2), kg: 60.05 }] }, NOW).metrics[0];
    expect(isManualDuplicate(w, [manual({ metric_type: "weight", weight_kg: 60 })])).toBe(true);
    expect(isManualDuplicate(w, [manual({ metric_type: "weight", weight_kg: 60.5 })])).toBe(false);
  });
});

describe("alertableReading", () => {
  it("手動記的不管多舊都照舊；匯入的只看 48 小時內", () => {
    expect(alertableReading({ source: null, measured_at: ago(24 * 10) }, NOW)).toBe(true);
    expect(alertableReading({ measured_at: ago(24 * 10) }, NOW)).toBe(true);
    expect(alertableReading({ source: "apple_health", measured_at: ago(47) }, NOW)).toBe(true);
    expect(alertableReading({ source: "apple_health", measured_at: ago(49) }, NOW)).toBe(false);
    expect(alertableReading({ source: "apple_health", measured_at: null }, NOW)).toBe(false);
  });
});

it("formatSteps 加千分位", () => {
  expect(formatSteps(8123.4)).toBe("8,123");
});
