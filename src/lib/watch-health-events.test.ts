import { describe, expect, it } from "vitest";
import {
  WATCH_EVENTS_MAX_PER_REQUEST,
  familySeesWatchEvents,
  watchEventDescription,
  isFreshWatchEvent,
  normalizeWatchEvents,
  taipeiWhen,
  watchEventPush,
  watchEventTargets,
} from "./watch-health-events";

const NOW = new Date("2026-12-15T07:00:00.000Z"); // 台北 15:00
const U = (n: number) => `0000000${n}-AAAA-4BBB-8CCC-DDDDDDDDDDDD`.slice(-36);

describe("normalizeWatchEvents", () => {
  it("收四種事件，UUID 轉大寫、門檻只給心跳事件", () => {
    const { events, dropped } = normalizeWatchEvents(
      {
        events: [
          { uuid: U(1).toLowerCase(), kind: "fall", at: "2026-12-15T06:00:00Z", thresholdBpm: 120 },
          { uuid: U(2), kind: "high_heart_rate", at: "2026-12-15T06:10:00Z", thresholdBpm: 120.4 },
          { uuid: U(3), kind: "low_heart_rate", at: "2026-12-15T06:20:00Z" },
          { uuid: U(4), kind: "irregular_rhythm", at: "2026-12-15T06:30:00Z" },
        ],
      },
      NOW
    );
    expect(dropped).toBe(0);
    expect(events.map((e) => e.kind)).toEqual(["fall", "high_heart_rate", "low_heart_rate", "irregular_rhythm"]);
    expect(events[0]).toEqual({ uuid: U(1), kind: "fall", occurredAt: "2026-12-15T06:00:00.000Z" });
    expect(events[1].thresholdBpm).toBe(120);
  });

  it("丟掉格式不對、未來、太舊、重複、不認識的種類", () => {
    const { events, dropped } = normalizeWatchEvents(
      {
        events: [
          { uuid: "not-a-uuid", kind: "fall", at: "2026-12-15T06:00:00Z" },
          { uuid: U(1), kind: "seizure", at: "2026-12-15T06:00:00Z" },
          { uuid: U(2), kind: "fall", at: "2026-12-15T08:00:00Z" },
          { uuid: U(3), kind: "fall", at: "2026-10-01T00:00:00Z" },
          { uuid: U(4), kind: "fall", at: "nope" },
          { uuid: U(5), kind: "fall", at: "2026-12-15T07:05:00Z" },
          { uuid: U(5).toLowerCase(), kind: "fall", at: "2026-12-15T06:00:00Z" },
          { uuid: U(6), kind: "high_heart_rate", at: "2026-12-15T06:00:00Z", thresholdBpm: 900 },
        ],
      },
      NOW
    );
    expect(events.map((e) => e.uuid)).toEqual([U(5), U(6)]);
    expect(events[1].thresholdBpm).toBeUndefined();
    expect(dropped).toBe(6);
  });

  it("一次最多收 50 筆，其他算丟掉；不是陣列就什麼都不收", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ uuid: `${String(i).padStart(8, "0")}-AAAA-4BBB-8CCC-DDDDDDDDDDDD`, kind: "fall", at: "2026-12-15T06:00:00Z" }));
    const r = normalizeWatchEvents({ events: many }, NOW);
    expect(r.events).toHaveLength(WATCH_EVENTS_MAX_PER_REQUEST);
    expect(r.dropped).toBe(10);
    expect(normalizeWatchEvents({ events: "x" }, NOW)).toEqual({ events: [], dropped: 0 });
    expect(normalizeWatchEvents(null, NOW)).toEqual({ events: [], dropped: 0 });
  });
});

describe("isFreshWatchEvent", () => {
  it("24 小時內才通知", () => {
    expect(isFreshWatchEvent("2026-12-14T07:00:00.000Z", NOW)).toBe(true);
    expect(isFreshWatchEvent("2026-12-14T06:59:00.000Z", NOW)).toBe(false);
  });
});

describe("watchEventTargets", () => {
  it("只給已連結、watch 打開、健康警示沒關的家人（沒設定 alerts＝開）", () => {
    expect(
      watchEventTargets([
        { family_user_id: "a", status: "accepted", permissions: { watch: true } },
        { family_user_id: "b", status: "accepted", permissions: { watch: true, alerts: true } },
        { family_user_id: "c", status: "accepted", permissions: { watch: true, alerts: false } },
        { family_user_id: "d", status: "accepted", permissions: { alerts: true } },
        { family_user_id: "e", status: "pending", permissions: { watch: true } },
        { family_user_id: null, status: "accepted", permissions: { watch: true } },
        { family_user_id: "a", status: "accepted", permissions: { watch: true } },
        { family_user_id: "f", status: "accepted", permissions: null },
      ])
    ).toEqual(["a", "b"]);
  });
});

describe("taipeiWhen", () => {
  it("今天／昨天／日期，台北時間", () => {
    expect(taipeiWhen("2026-12-15T06:05:00.000Z", NOW)).toBe("今天下午 2:05");
    expect(taipeiWhen("2026-12-14T15:40:00.000Z", NOW)).toBe("昨天晚上 11:40");
    expect(taipeiWhen("2026-12-14T17:10:00.000Z", NOW)).toBe("今天凌晨 1:10");
    expect(taipeiWhen("2026-12-15T04:00:00.000Z", NOW)).toBe("今天中午 12:00");
    expect(taipeiWhen("2026-12-12T01:00:00.000Z", NOW)).toBe("12/12 上午 9:00");
  });
});

describe("watchEventPush", () => {
  it("跌倒排最前面，提醒不是緊急求救，其他的算筆數", () => {
    const p = watchEventPush(
      "王美玉",
      [
        { uuid: U(1), kind: "high_heart_rate", occurredAt: "2026-12-15T06:00:00.000Z", thresholdBpm: 120 },
        { uuid: U(2), kind: "fall", occurredAt: "2026-12-15T06:05:00.000Z" },
      ],
      NOW
    );
    expect(p).toEqual({
      title: "王美玉的手錶記錄到一次跌倒",
      body: "今天下午 2:05，手錶偵測到跌倒，可以打個電話關心一下。（這不是緊急求救；真的緊急請打 119）（另外還有 1 筆手錶紀錄，在「家人狀況」看得到）",
      tag: "watch-health-fall",
    });
  });

  it("心跳有門檻就寫出來；沒有名字用「家人」；沒有事件不推", () => {
    expect(watchEventPush("", [{ uuid: U(1), kind: "high_heart_rate", occurredAt: "2026-12-15T06:00:00.000Z", thresholdBpm: 120 }], NOW)?.body).toBe(
      "今天下午 2:00，沒在活動時心跳超過每分鐘 120 下，可以打個電話關心一下。"
    );
    expect(watchEventPush("", [{ uuid: U(1), kind: "low_heart_rate", occurredAt: "2026-12-15T06:00:00.000Z" }], NOW)?.title).toBe("家人的手錶記錄到心跳比較慢");
    const irregular = watchEventPush("阿嬤", [{ uuid: U(1), kind: "irregular_rhythm", occurredAt: "2026-12-15T06:00:00.000Z" }], NOW);
    expect(irregular?.body).toContain("不是診斷");
    expect(watchEventPush("阿嬤", [], NOW)).toBeNull();
  });
});

describe("家人狀況的說明", () => {
  it("白話、帶門檻", () => {
    expect(watchEventDescription({ kind: "high_heart_rate", thresholdBpm: 120 })).toBe("沒在活動時心跳比較快（超過每分鐘 120 下）");
    expect(watchEventDescription({ kind: "low_heart_rate" })).toBe("心跳比較慢");
    expect(watchEventDescription({ kind: "fall" })).toBe("手錶偵測到一次跌倒");
  });
  it("看得到＝watch 打開、健康警示沒關", () => {
    expect(familySeesWatchEvents({ watch: true })).toBe(true);
    expect(familySeesWatchEvents({ watch: true, alerts: false })).toBe(false);
    expect(familySeesWatchEvents({ alerts: true })).toBe(false);
    expect(familySeesWatchEvents(null)).toBe(false);
  });
});
