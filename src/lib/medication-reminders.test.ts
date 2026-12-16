import { describe, expect, it } from "vitest";
import type { ProfileMedication } from "./api-client";
import { medicineKey, planMedicationReminders, reminderId, REMINDER_MAX } from "./medication-reminders";

// 台北 2026-12-15 10:00
const NOW = new Date("2026-12-15T02:00:00Z");

const med = (over: Partial<ProfileMedication>): ProfileMedication => ({ name: "降血壓藥", reminder_times: ["08:00", "20:00"], ...over });

describe("planMedicationReminders", () => {
  it("今天已經過了的時間不排，接下來 7 天每天都排", () => {
    const plan = planMedicationReminders([med({})], NOW);
    expect(plan[0]).toMatchObject({ day: "2026-12-15", time: "20:00", fireAt: "2026-12-15T12:00:00.000Z", name: "降血壓藥" });
    expect(plan.filter((r) => r.day === "2026-12-15")).toHaveLength(1);
    expect(plan.map((r) => r.day).at(-1)).toBe("2026-12-21");
    expect(plan).toHaveLength(1 + 6 * 2);
  });

  it("今天已經吃過的那一次不排（明天照排）", () => {
    const plan = planMedicationReminders([med({ taken_times: { day: "2026-12-15", times: ["20:00"] } })], NOW);
    expect(plan.some((r) => r.day === "2026-12-15")).toBe(false);
    expect(plan.some((r) => r.day === "2026-12-16" && r.time === "20:00")).toBe(true);
  });

  it("昨天的 taken_times 不算今天", () => {
    const plan = planMedicationReminders([med({ taken_times: { day: "2026-12-14", times: ["20:00"] } })], NOW);
    expect(plan[0].day).toBe("2026-12-15");
  });

  it("關掉提醒、沒有時間、時間格式不對的不排", () => {
    expect(planMedicationReminders([med({ reminder_enabled: false })], NOW)).toEqual([]);
    expect(planMedicationReminders([med({ reminder_times: [] })], NOW)).toEqual([]);
    expect(planMedicationReminders([med({ reminder_times: ["8點", "25:00"] })], NOW)).toEqual([]);
    expect(planMedicationReminders(null, NOW)).toEqual([]);
  });

  it("依時間排序，最多 60 則", () => {
    const many = Array.from({ length: 6 }, (_, i) => med({ name: `藥${i}`, reminder_times: ["07:00", "12:00", "18:00", "21:00"] }));
    const plan = planMedicationReminders(many, NOW);
    expect(plan).toHaveLength(REMINDER_MAX);
    const times = plan.map((r) => r.fireAt);
    expect([...times].sort()).toEqual(times);
  });

  it("台北半夜：日期跟著台北走", () => {
    // 台北 2026-12-16 00:30 = UTC 12-15 16:30
    const plan = planMedicationReminders([med({ reminder_times: ["08:00"] })], new Date("2026-12-15T16:30:00Z"));
    expect(plan[0]).toMatchObject({ day: "2026-12-16", fireAt: "2026-12-16T00:00:00.000Z" });
  });

  it("識別碼固定、同名不同時間加入的藥不會撞", () => {
    expect(reminderId("2026-12-15", "20:00", "降血壓藥", null)).toBe(`nuan.med.2026-12-15.20:00.${medicineKey("降血壓藥", null)}`);
    expect(medicineKey("降血壓藥", "2026-01-01")).not.toBe(medicineKey("降血壓藥", "2026-02-01"));
    expect(medicineKey("降血壓藥", null)).toMatch(/^[0-9a-f]{8}$/);
    // 跟 Swift 的 FNV-1a 對照用的固定值
    expect(medicineKey("a", null)).toBe("4f2508f0"); // python 算的 FNV-1a("a|")
  });
});
