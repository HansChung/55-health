import { describe, expect, it } from "vitest";
import {
  checkinFamilyAlertPush,
  checkinFamilyRelievedPush,
  checkinSetting,
  checkinState,
  deadlineLabel,
  parseCheckinCronParams,
  taipeiClock,
  taipeiDay,
  CHECKIN_PAUSE_MAX_DAYS,
  addDays,
  checkinFamilyPausedPush,
  checkinFamilyResumedPush,
  checkinPausedUntil,
  dayLabel,
  isDay,
  isValidPauseUntil,
  pauseUntilDay,
  splitCheckinSlot,
} from "./daily-checkin";

describe("每日平安打卡", () => {
  it("設定：沒有或不對就用預設（關、中午 12 點）", () => {
    expect(checkinSetting(undefined)).toEqual({ on: false, deadline: 12 });
    expect(checkinSetting({ on: true, deadline: 9 })).toEqual({ on: true, deadline: 9 });
    expect(checkinSetting({ on: true, deadline: "15" })).toEqual({ on: true, deadline: 15 });
    expect(checkinSetting({ on: "yes", deadline: 7 })).toEqual({ on: false, deadline: 12 });
  });

  it("台北日期、時間（UTC 16:00 已經是台北隔天 0 點）", () => {
    expect(taipeiDay(new Date("2026-10-12T16:30:00Z"))).toBe("2026-10-13");
    expect(taipeiClock("2026-10-13T00:15:00Z")).toBe("8:15");
    expect(deadlineLabel(9)).toBe("早上 9 點");
    expect(deadlineLabel(12)).toBe("中午 12 點");
    expect(deadlineLabel(15)).toBe("下午 3 點");
    expect(deadlineLabel(18)).toBe("晚上 6 點");
  });

  it("今天的狀態", () => {
    const on = { on: true, deadline: 12 as const };
    expect(checkinState(on, "2026-10-13T00:15:00Z")).toBe("done");
    expect(checkinState(on, null, new Date("2026-10-13T03:59:00Z"))).toBe("waiting"); // 台北 11:59
    expect(checkinState(on, null, new Date("2026-10-13T04:00:00Z"))).toBe("late"); // 台北 12:00
    expect(checkinState({ on: false, deadline: 12 }, null, new Date("2026-10-13T10:00:00Z"))).toBe("waiting");
  });

  it("推播文字", () => {
    expect(checkinFamilyAlertPush({ elderName: "王阿嬤", deadline: 12 }).body).toContain("中午 12 點");
    expect(checkinFamilyRelievedPush({ elderName: "王阿嬤", checkedAt: "2026-10-13T05:20:00Z" }).body).toContain("13:20");
  });

  it("排程參數", () => {
    expect(parseCheckinCronParams("remind", "9")).toEqual({ step: "remind", slot: 9 });
    expect(parseCheckinCronParams("alert", "18")).toEqual({ step: "alert", slot: 18 });
    expect(parseCheckinCronParams("alert", "10")).toBeNull();
    expect(parseCheckinCronParams("boom", "12")).toBeNull();
  });

  describe("暫停幾天", () => {
    // 台北 2026-12-01（二）早上 10 點
    const now = new Date("2026-12-01T02:00:00Z");

    it("日期工具", () => {
      expect(isDay("2026-12-05")).toBe(true);
      expect(isDay("2026-02-30")).toBe(false);
      expect(isDay("2026-12-5")).toBe(false);
      expect(isDay(20261205)).toBe(false);
      expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
      expect(dayLabel("2026-12-05")).toBe("12/5（六）");
      expect(dayLabel("2026-12-01")).toBe("12/1（二）");
    });

    it("設定裡的暫停日：格式不對就當沒有", () => {
      expect(checkinSetting({ on: true, deadline: 9, pause_until: "2026-12-05" })).toEqual({ on: true, deadline: 9, pause_until: "2026-12-05" });
      expect(checkinSetting({ on: true, deadline: 9, pause_until: "forever" })).toEqual({ on: true, deadline: 9 });
      expect(checkinSetting({ on: true, deadline: 9, pause_until: null })).toEqual({ on: true, deadline: 9 });
    });

    it("暫停到最後一天為止，隔天自己恢復", () => {
      const s = { on: true, deadline: 12 as const, pause_until: "2026-12-03" };
      expect(checkinPausedUntil(s, now)).toBe("2026-12-03");
      expect(checkinPausedUntil(s, new Date("2026-12-03T15:59:00Z"))).toBe("2026-12-03"); // 台北 12/3 23:59
      expect(checkinPausedUntil(s, new Date("2026-12-03T16:00:00Z"))).toBeNull(); // 台北 12/4 0:00
      // 沒開的不算暫停
      expect(checkinPausedUntil({ ...s, on: false }, now)).toBeNull();
    });

    it("亂填很久以後的日期不算暫停（不能讓人永遠沒人看）", () => {
      const far = { on: true, deadline: 12 as const, pause_until: "2099-01-01" };
      expect(checkinPausedUntil(far, now)).toBeNull();
      expect(checkinState(far, null, new Date("2026-12-01T05:00:00Z"))).toBe("late");
      const edge = { on: true, deadline: 12 as const, pause_until: addDays("2026-12-01", CHECKIN_PAUSE_MAX_DAYS) };
      expect(checkinPausedUntil(edge, now)).toBe(edge.pause_until);
      expect(checkinPausedUntil({ ...edge, pause_until: addDays(edge.pause_until, 1) }, now)).toBeNull();
    });

    it("暫停中的狀態：不會變成沒報平安；今天按過了還是算報過", () => {
      const s = { on: true, deadline: 12 as const, pause_until: "2026-12-03" };
      const afternoon = new Date("2026-12-02T07:00:00Z"); // 台北 15:00，過了截止時間
      expect(checkinState(s, null, afternoon)).toBe("paused");
      expect(checkinState(s, "2026-12-02T01:00:00Z", afternoon)).toBe("done");
      expect(checkinState(s, null, new Date("2026-12-04T07:00:00Z"))).toBe("late"); // 恢復後照常
    });

    it("「暫停 N 天」：今天報過了從明天算，還沒報從今天算", () => {
      expect(pauseUntilDay(3, false, now)).toBe("2026-12-03");
      expect(pauseUntilDay(3, true, now)).toBe("2026-12-04");
      expect(pauseUntilDay(1, false, now)).toBe("2026-12-01");
      expect(pauseUntilDay(999, false, now)).toBe(addDays("2026-12-01", CHECKIN_PAUSE_MAX_DAYS - 1));
      // 算出來的一定可以存
      for (const n of [1, 3, 7, 14, CHECKIN_PAUSE_MAX_DAYS]) {
        expect(isValidPauseUntil(pauseUntilDay(n, true, now), now)).toBe(true);
        expect(isValidPauseUntil(pauseUntilDay(n, false, now), now)).toBe(true);
      }
    });

    it("可以暫停到的日期：今天到上限", () => {
      expect(isValidPauseUntil("2026-12-01", now)).toBe(true);
      expect(isValidPauseUntil("2026-11-30", now)).toBe(false);
      expect(isValidPauseUntil(addDays("2026-12-01", CHECKIN_PAUSE_MAX_DAYS + 1), now)).toBe(false);
      expect(isValidPauseUntil("2026-13-01", now)).toBe(false);
      expect(isValidPauseUntil(null, now)).toBe(false);
    });

    it("排程：暫停中的人不提醒也不通知家人，最後一天過了就恢復", () => {
      const p = (id: string, daily_checkin: unknown) => ({ id, notification_settings: daily_checkin === undefined ? null : { daily_checkin } });
      const profiles = [
        p("normal", { on: true, deadline: 12 }),
        p("paused", { on: true, deadline: 12, pause_until: "2026-12-03" }),
        p("expired", { on: true, deadline: 12, pause_until: "2026-11-30" }),
        p("bogus", { on: true, deadline: 12, pause_until: "2099-01-01" }),
        p("other-slot", { on: true, deadline: 9, pause_until: "2026-12-03" }),
        p("no-deadline", { on: true }), // 沒存時間算 12 點
        p("off", { on: false, deadline: 12 }),
        p("none", undefined),
      ];
      const today = splitCheckinSlot(profiles, 12, now);
      expect(today.due.map((x) => x.id)).toEqual(["normal", "expired", "bogus", "no-deadline"]);
      expect(today.paused).toBe(1);
      // 12/4：暫停結束，照常
      const after = splitCheckinSlot(profiles, 12, new Date("2026-12-04T02:00:00Z"));
      expect(after.due.map((x) => x.id)).toContain("paused");
      expect(after.paused).toBe(0);
    });

    it("給家人的推播寫清楚到哪一天、哪一天恢復", () => {
      const p = checkinFamilyPausedPush({ elderName: "王阿嬤", until: "2026-12-05" });
      expect(p.title).toBe("⏸️ 王阿嬤暫停報平安到 12/5（六）");
      expect(p.body).toContain("12/6（日）起恢復");
      expect(checkinFamilyResumedPush({ elderName: "王阿嬤", deadline: 9 }).body).toContain("早上 9 點");
    });
  });
});
