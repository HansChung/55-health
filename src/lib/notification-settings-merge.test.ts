import { describe, expect, it } from "vitest";
import { mergeNotificationSettings } from "./notification-settings-merge";

describe("mergeNotificationSettings", () => {
  it("keeps settings the request did not send (stale screen saving one switch)", () => {
    const current = { daily_checkin: { on: true, deadline: 12 }, daily_weather: { on: true, county: "新北市" }, walk: { on: false } };
    expect(mergeNotificationSettings(current, { walk: { on: true, time: "15:00" } })).toEqual({
      daily_checkin: { on: true, deadline: 12 },
      daily_weather: { on: true, county: "新北市" },
      walk: { on: true, time: "15:00" },
    });
  });

  it("replaces a sent item as a whole (clearing a pause drops pause_until)", () => {
    const current = { daily_checkin: { on: true, deadline: 9, pause_until: "2026-12-25" } };
    expect(mergeNotificationSettings(current, { daily_checkin: { on: true, deadline: 9 } })).toEqual({
      daily_checkin: { on: true, deadline: 9 },
    });
  });

  it("treats a missing or malformed current value as empty", () => {
    expect(mergeNotificationSettings(null, { web_push: { on: true } })).toEqual({ web_push: { on: true } });
    expect(mergeNotificationSettings([1, 2], { web_push: { on: true } })).toEqual({ web_push: { on: true } });
  });
});
