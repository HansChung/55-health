import { describe, expect, it } from "vitest";
import { canFamilySetup, familySetupPush, familySetupRequestPush, mergeFamilyMedications, nextCheckinSetting } from "./family-setup";

describe("canFamilySetup", () => {
  it("只有長輩明確打開才算", () => {
    expect(canFamilySetup({ setup: true })).toBe(true);
    expect(canFamilySetup({ setup: false })).toBe(false);
    expect(canFamilySetup({ alerts: true })).toBe(false);
    expect(canFamilySetup({ setup: "true" })).toBe(false);
    expect(canFamilySetup(null)).toBe(false);
    expect(canFamilySetup(undefined)).toBe(false);
  });
});

describe("mergeFamilyMedications", () => {
  const taken = { day: "2026-12-15", times: ["08:00"] };
  const current = [
    { name: "降血壓藥", added_at: "a1", reminder_times: ["08:00", "19:00"], taken_times: taken, last_taken_at: "2026-12-15T00:05:00Z", taken_today: false },
    { name: "鈣片", added_at: "a2", reminder_times: ["08:00"] },
  ];

  it("同一顆藥：吃藥紀錄用伺服器上的，其他欄位用家人改的", () => {
    const out = mergeFamilyMedications(current, [{ name: "降血壓藥", added_at: "a1", dose: "飯後一顆", reminder_times: ["08:00"] }]);
    expect(out).toEqual([{ name: "降血壓藥", added_at: "a1", dose: "飯後一顆", reminder_times: ["08:00"], taken_times: taken, last_taken_at: "2026-12-15T00:05:00Z", taken_today: false }]);
  });

  it("家人的畫面帶著舊的吃藥紀錄送回來，也不會蓋掉長輩剛按的", () => {
    const stale = { name: "降血壓藥", added_at: "a1", taken_times: { day: "2026-12-14", times: [] }, last_taken_at: "2026-12-14T00:00:00Z" };
    expect(mergeFamilyMedications(current, [stale])[0].taken_times).toEqual(taken);
  });

  it("新加的藥不能自己帶吃藥紀錄進來", () => {
    const out = mergeFamilyMedications(current, [{ name: "新藥", added_at: "a3", taken_times: taken, last_taken_at: "x", taken_today: true }]);
    expect(out).toEqual([{ name: "新藥", added_at: "a3" }]);
  });

  it("家人改的時候長輩自己新加的藥留著（不會被家人的舊清單刪掉）", () => {
    const base = [{ name: "降血壓藥", added_at: "a1" }, { name: "鈣片", added_at: "a2" }];
    const now = [...current, { name: "長輩剛拍的藥", added_at: "a9", reminder_times: ["21:00"] }];
    const incoming = [{ name: "降血壓藥", added_at: "a1", dose: "飯後一顆" }, { name: "鈣片", added_at: "a2" }];
    expect(mergeFamilyMedications(now, incoming, base).map((m) => m.name)).toEqual(["降血壓藥", "鈣片", "長輩剛拍的藥"]);
  });

  it("家人刪掉的藥就刪掉；長輩這段時間刪掉的，家人的舊畫面也不會加回來", () => {
    const base = [{ name: "降血壓藥", added_at: "a1" }, { name: "鈣片", added_at: "a2" }];
    // 家人刪了鈣片
    expect(mergeFamilyMedications(current, [{ name: "降血壓藥", added_at: "a1" }], base).map((m) => m.name)).toEqual(["降血壓藥"]);
    // 長輩刪了鈣片，家人沒動
    const elderDeleted = [current[0]];
    expect(mergeFamilyMedications(elderDeleted, [{ name: "降血壓藥", added_at: "a1" }, { name: "鈣片", added_at: "a2" }], base).map((m) => m.name))
      .toEqual(["降血壓藥"]);
  });

  it("家人新加的藥照樣加進去", () => {
    const base = [{ name: "降血壓藥", added_at: "a1" }, { name: "鈣片", added_at: "a2" }];
    const incoming = [...base, { name: "新藥", added_at: "a3" }];
    expect(mergeFamilyMedications(current, incoming, base).map((m) => m.name)).toEqual(["降血壓藥", "鈣片", "新藥"]);
  });

  it("藥袋照片只留原本的", () => {
    const withPhoto = [{ name: "鈣片", added_at: "a2", photo_url: "https://x.supabase.co/meal-photos/u/1.jpg" }];
    expect(mergeFamilyMedications(withPhoto, [{ name: "鈣片", added_at: "a2", photo_url: "https://evil.example/t.gif" }])[0].photo_url)
      .toBe("https://x.supabase.co/meal-photos/u/1.jpg");
    expect(mergeFamilyMedications(withPhoto, [{ name: "新藥", added_at: "a9", photo_url: "https://evil.example/t.gif" }])[0].photo_url).toBeUndefined();
  });

  it("刪掉的藥就不在了", () => {
    expect(mergeFamilyMedications(current, [{ name: "鈣片", added_at: "a2" }]).map((m) => m.name)).toEqual(["鈣片"]);
  });
});

describe("nextCheckinSetting", () => {
  it("換時間時暫停留著，關掉就清掉", () => {
    const prev = { on: true, deadline: 12, pause_until: "2026-12-20" };
    expect(nextCheckinSetting(prev, { on: true, deadline: 9 })).toEqual({ on: true, deadline: 9, pause_until: "2026-12-20" });
    expect(nextCheckinSetting(prev, { on: false, deadline: 9 })).toEqual({ on: false, deadline: 9 });
    expect(nextCheckinSetting(undefined, { on: true, deadline: 15 })).toEqual({ on: true, deadline: 15 });
  });
});

describe("推播文字", () => {
  it("說出是誰、改了什麼", () => {
    expect(familySetupPush({ familyName: "小美", parts: ["health", "emergency"] }).title).toBe("小美幫你設定了健康狀況和用藥、緊急聯絡卡");
    expect(familySetupPush({ familyName: " ", parts: ["appointment"] }).title).toBe("家人幫你設定了回診提醒");
    expect(familySetupRequestPush({ familyName: "小美" }).body).toContain("讓小美幫我設定");
  });
});
