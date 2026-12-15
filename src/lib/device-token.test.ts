import { describe, expect, it } from "vitest";
import {
  DEVICE_TOKEN_IDLE_DAYS,
  bearerDeviceToken,
  buildDeviceSummary,
  deviceTokenActive,
  generateDeviceToken,
  hashDeviceToken,
  normalizeDeviceLabel,
  shouldTouch,
  taipeiHhmm,
} from "./device-token";
import type { ProfileMedication } from "./api-client";
import type { ClinicAppointment } from "./clinic-appointments";

describe("裝置權杖", () => {
  it("產生的權杖每次都不一樣，Bearer 認得出來，雜湊固定", () => {
    const a = generateDeviceToken();
    const b = generateDeviceToken();
    expect(a).not.toBe(b);
    expect(a.startsWith("nd1_")).toBe(true);
    expect(bearerDeviceToken(`Bearer ${a}`)).toBe(a);
    expect(bearerDeviceToken(`bearer  ${a}`)).toBe(a);
    expect(hashDeviceToken(a)).toBe(hashDeviceToken(a));
    expect(hashDeviceToken(a)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("格式不對的 Authorization 一律不認", () => {
    expect(bearerDeviceToken(null)).toBeNull();
    expect(bearerDeviceToken("")).toBeNull();
    expect(bearerDeviceToken("Bearer abc")).toBeNull();
    expect(bearerDeviceToken("Bearer eyJhbGciOiJIUzI1NiJ9.e30.x")).toBeNull(); // Supabase 的 JWT 不能拿來用
    expect(bearerDeviceToken(`Basic ${generateDeviceToken()}`)).toBeNull();
    expect(bearerDeviceToken(`Bearer ${generateDeviceToken()} extra`)).toBeNull();
  });

  it("撤銷了、90 天沒用就失效", () => {
    const now = new Date("2026-12-15T00:00:00Z");
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
    expect(deviceTokenActive({ revoked_at: null, last_used_at: daysAgo(1) }, now)).toBe(true);
    expect(deviceTokenActive({ revoked_at: null, last_used_at: daysAgo(DEVICE_TOKEN_IDLE_DAYS - 1) }, now)).toBe(true);
    expect(deviceTokenActive({ revoked_at: null, last_used_at: daysAgo(DEVICE_TOKEN_IDLE_DAYS) }, now)).toBe(false);
    expect(deviceTokenActive({ revoked_at: daysAgo(0), last_used_at: daysAgo(0) }, now)).toBe(false);
    expect(deviceTokenActive({ revoked_at: null, last_used_at: "壞掉" }, now)).toBe(false);
  });

  it("last_used_at 一小時最多更新一次", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(shouldTouch("2026-12-15T09:30:00Z", now)).toBe(false);
    expect(shouldTouch("2026-12-15T09:00:00Z", now)).toBe(true);
  });

  it("裝置名字：去掉控制字元、太長截斷、空的給預設", () => {
    expect(normalizeDeviceLabel("  媽媽的 iPhone\n", "iphone")).toBe("媽媽的 iPhone");
    expect(normalizeDeviceLabel("", "iphone")).toBe("iPhone 小工具");
    expect(normalizeDeviceLabel(undefined, "watch")).toBe("Apple Watch");
    expect(normalizeDeviceLabel("x".repeat(100), "iphone")).toHaveLength(60);
  });
});

describe("今天的摘要", () => {
  // 台北 2026-12-15 13:30
  const now = new Date("2026-12-15T05:30:00Z");
  const meds: ProfileMedication[] = [
    { name: "降血壓藥", added_at: "2026-11-01T00:00:00Z", dose: "1 顆", reminder_times: ["08:00", "20:00"], taken_times: { day: "2026-12-15", times: ["08:00"] } },
    { name: "維他命", reminder_times: ["12:00"] },
    { name: "關掉提醒的藥", reminder_enabled: false, reminder_times: ["09:00"] },
    { name: "昨天吃過的", reminder_times: ["07:00"], taken_times: { day: "2026-12-14", times: ["07:00"] } },
  ];
  const appt = (date: string, extra: Partial<ClinicAppointment> = {}): ClinicAppointment => ({
    id: date, kind: "visit", appt_date: date, appt_time: "09:30", hospital: "台大醫院", department: "心臟科", note: null, notify_family: true, ...extra,
  });

  it("台北時間", () => {
    expect(taipeiHhmm(now)).toBe("13:30");
    expect(taipeiHhmm(new Date("2026-12-15T16:05:00Z"))).toBe("00:05");
  });

  it("還沒吃的藥照時間排，標出時間到了沒；關掉提醒的不算", () => {
    const s = buildDeviceSummary({ checkedAt: null, medications: meds, appointments: [], now });
    expect(s.day).toBe("2026-12-15");
    expect(s.medicines.pending.map((p) => `${p.time} ${p.name} ${p.due}`)).toEqual([
      "07:00 昨天吃過的 true",
      "12:00 維他命 true",
      "20:00 降血壓藥 false",
    ]);
    expect(s.medicines.pending[2]).toMatchObject({ added_at: "2026-11-01T00:00:00Z", dose: "1 顆" });
    expect(s.medicines.pendingCount).toBe(3);
    expect(s.medicines.totalToday).toBe(4);
    expect(s.checkin.checkedAt).toBeNull();
    expect(s.appointment).toBeNull();
  });

  it("回診只帶今天或明天的", () => {
    const today = buildDeviceSummary({ checkedAt: "x", medications: [], appointments: [appt("2026-12-15")], now });
    expect(today.appointment).toEqual({ kind: "visit", date: "2026-12-15", day: "今天", time: "上午 9:30", place: "台大醫院 心臟科" });
    const tomorrow = buildDeviceSummary({
      checkedAt: null, medications: [], now,
      appointments: [appt("2026-12-16", { kind: "refill", hospital: null, department: null, appt_time: null })],
    });
    expect(tomorrow.appointment).toEqual({ kind: "refill", date: "2026-12-16", day: "明天", time: null, place: "領慢箋藥" });
    expect(buildDeviceSummary({ checkedAt: null, medications: [], appointments: [appt("2026-12-17")], now }).appointment).toBeNull();
  });

  it("壞資料不會讓摘要掛掉", () => {
    const s = buildDeviceSummary({ checkedAt: null, medications: null as unknown as ProfileMedication[], appointments: [], now });
    expect(s.medicines).toEqual({ pending: [], pendingCount: 0, totalToday: 0 });
  });
});
