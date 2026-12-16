import { describe, expect, it } from "vitest";
import { alertableReading, buildAppleDays, formatSleep, formatSteps, isManualDuplicate, normalizeAppleImport, sleepMinutesByDay } from "./apple-health";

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
    expect(r.days).toEqual([
      { day: "2026-12-15", steps: 3211, restingHr: null, sleepMinutes: null },
      { day: "2026-12-14", steps: 8123, restingHr: null, sleepMinutes: null },
    ]);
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
    expect(r.days).toEqual([]);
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
    expect(normalizeAppleImport({ bloodPressure: "x", glucose: null, weight: {}, steps: 3 }, NOW)).toEqual({ metrics: [], days: [], dropped: 0 });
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

describe("每天的步數、安靜心率、睡眠", () => {
  it("days 格式：三個都收，超出範圍的那一個當沒有；三個都沒有的天不收", () => {
    const r = normalizeAppleImport({
      days: [
        { day: "2026-12-15", steps: 1200, restingHr: 61.6, sleepMinutes: 412 },
        { day: "2026-12-14", restingHr: 300, sleepMinutes: 2000 },
        { day: "2026-12-13", sleepMinutes: 380 },
      ],
    }, NOW);
    expect(r.days).toEqual([
      { day: "2026-12-15", steps: 1200, restingHr: 62, sleepMinutes: 412 },
      { day: "2026-12-13", steps: null, restingHr: null, sleepMinutes: 380 },
    ]);
    expect(r.dropped).toBe(1);
  });

  // 測試用 UTC 日期（手機上是手機當地的日期）
  const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const at = (s: string) => `2026-12-${s}:00Z`;

  it("iPhone 和手錶重疊的時段只算一次；睡眠算在醒來那天", () => {
    const m = sleepMinutesByDay([
      { start: at("13T22:00"), end: at("14T06:00") }, // iPhone：8 小時
      { start: at("14T01:00"), end: at("14T02:00") }, // 手錶的深層睡眠，包在裡面
      { start: at("14T05:30"), end: at("14T06:30") }, // 手錶多記 30 分鐘
      { start: at("14T13:00"), end: at("14T13:40") }, // 午睡，同一天
    ], utcDay);
    expect(m.get("2026-12-14")).toBe(8 * 60 + 30 + 40);
    expect(m.size).toBe(1);
  });

  it("晚上 11 點半醒一下的那段算明天早上那晚；不合理的時段不收", () => {
    const m = sleepMinutesByDay([
      { start: at("13T22:30"), end: at("13T23:30") },
      { start: at("13T23:45"), end: at("14T06:45") },
      { start: at("14T08:00"), end: at("14T07:00") },
      { start: "昨天", end: at("14T07:00") },
      { start: at("10T00:00"), end: at("12T00:00") },
    ], utcDay);
    expect(Object.fromEntries(m)).toEqual({ "2026-12-14": 60 + 7 * 60 });
  });

  it("buildAppleDays：步數、心率、睡眠併成一天一筆，只留最近幾天，新的在前", () => {
    const days = buildAppleDays({
      steps: [{ day: "2026-12-15", steps: 1500 }, { day: "2026-12-01", steps: 9000 }],
      restingHeartRate: [{ day: "2026-12-14", bpm: 63 }],
      sleep: [{ start: at("14T23:00"), end: at("15T06:00") }],
    }, 7, utcDay, NOW);
    expect(days).toEqual([
      { day: "2026-12-15", steps: 1500, restingHr: null, sleepMinutes: 420 },
      { day: "2026-12-14", steps: null, restingHr: 63, sleepMinutes: null },
    ]);
  });

  it("formatSleep", () => {
    expect(formatSleep(430)).toBe("7 小時 10 分");
    expect(formatSleep(480)).toBe("8 小時");
    expect(formatSleep(45)).toBe("45 分鐘");
  });
});
