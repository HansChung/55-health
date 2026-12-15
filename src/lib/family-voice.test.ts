import { describe, expect, it } from "vitest";
import {
  familyNoteStatus,
  homeVoiceNotes,
  mergeNote,
  newVoiceNotePush,
  noteTimeLabel,
  secondsLabel,
  voiceNoteHeardPush,
  voiceNotePath,
  voiceNoteReplyPush,
  voiceReplyPath,
  type VoiceNote,
} from "./family-voice";
import { MENU_CATEGORIES, MENU_ITEMS } from "./feature-menu";

const note = (over: Partial<VoiceNote> = {}): VoiceNote => ({
  id: "n1",
  who: "小美（女兒）",
  audioUrl: "https://x/a.m4a",
  seconds: 12.4,
  createdAt: "2026-12-15T01:00:00Z",
  heardAt: null,
  replyEmoji: null,
  replyAudioUrl: null,
  replySeconds: null,
  repliedAt: null,
  ...over,
});

// 台北 2026-12-15 10:00
const NOW = new Date("2026-12-15T02:00:00Z");

describe("首頁要提醒的語音留言", () => {
  it("只留三天內、還沒聽、讀得到錄音的，新的在前", () => {
    const list = homeVoiceNotes(
      [
        note({ id: "old", createdAt: "2026-12-11T01:00:00Z" }),
        note({ id: "heard", heardAt: "2026-12-15T01:30:00Z" }),
        note({ id: "nofile", audioUrl: null }),
        note({ id: "a", createdAt: "2026-12-14T01:00:00Z" }),
        note({ id: "b", createdAt: "2026-12-15T01:00:00Z" }),
      ],
      NOW
    );
    expect(list.map((n) => n.id)).toEqual(["b", "a"]);
  });
});

describe("時間和長度", () => {
  it("今天、昨天、更早（台北時間）", () => {
    expect(noteTimeLabel("2026-12-15T01:05:00Z", NOW)).toBe("今天 9:05");
    // 台北 12/14 23:30 → 昨天
    expect(noteTimeLabel("2026-12-14T15:30:00Z", NOW)).toBe("昨天 23:30");
    // UTC 12/14 16:30 是台北 12/15 00:30 → 今天
    expect(noteTimeLabel("2026-12-14T16:30:00Z", NOW)).toBe("今天 0:30");
    expect(noteTimeLabel("2026-12-12T12:00:00Z", NOW)).toBe("12/12 20:00");
  });

  it("秒數", () => {
    expect(secondsLabel(0.4)).toBe("1 秒");
    expect(secondsLabel(12.4)).toBe("12 秒");
    expect(secondsLabel(60)).toBe("1 分");
    expect(secondsLabel(65)).toBe("1 分 5 秒");
  });

  it("家人看到的狀態", () => {
    expect(familyNoteStatus(note({ who: "媽媽" }), NOW)).toBe("還沒聽");
    expect(familyNoteStatus(note({ who: "媽媽", heardAt: "2026-12-15T01:30:00Z" }), NOW)).toBe("媽媽今天 9:30 聽過了");
  });
});

describe("推播文字", () => {
  it("用長輩幫家人取的稱呼；沒有就說家人", () => {
    expect(newVoiceNotePush({ familyName: "小美" }).title).toBe("💌 小美錄了一句話給你");
    expect(newVoiceNotePush({ familyName: "  " }).title).toBe("💌 家人錄了一句話給你");
  });

  it("聽了、回愛心、錄回去", () => {
    expect(voiceNoteHeardPush({ elderName: "王美玉", heardAt: "2026-12-15T01:30:00Z" })).toEqual({
      title: "👂 王美玉聽了你的語音留言",
      body: "9:30 聽的，明天再錄一句吧",
    });
    expect(voiceNoteReplyPush({ elderName: "", kind: "emoji" }).title).toBe("❤️ 長輩回了你一個愛心");
    expect(voiceNoteReplyPush({ elderName: "王美玉", kind: "voice" }).title).toBe("🎙️ 王美玉錄了一句話回你");
  });

  it("推播不出現升級、付費字樣", () => {
    const texts = [
      newVoiceNotePush({ familyName: "小美" }),
      voiceNoteHeardPush({ elderName: "王美玉", heardAt: "2026-12-15T01:30:00Z" }),
      voiceNoteReplyPush({ elderName: "王美玉", kind: "emoji" }),
      voiceNoteReplyPush({ elderName: "王美玉", kind: "voice" }),
    ].flatMap((m) => [m.title, m.body]);
    for (const t of texts) expect(t).not.toMatch(/升級|付費|專業版|標準版|訂閱/);
  });
});

describe("檔案位置", () => {
  it("放在長輩的資料夾，回覆另一個檔名", () => {
    expect(voiceNotePath("elder", "n1")).toBe("elder/n1.m4a");
    expect(voiceReplyPath("elder", "n1", "a1")).toBe("elder/n1-reply-a1.m4a");
  });
});

describe("選單", () => {
  it("「家人的話」在家人朋友這一類的主要項目", () => {
    expect(MENU_ITEMS.voice_notes.label).toBe("家人的話");
    const s = MENU_CATEGORIES.find((c) => c.items.includes("voice_notes"));
    expect(s?.label).toBe("家人朋友");
    expect(s?.items.length).toBeLessThanOrEqual(5);
  });
});

describe("聽過、回覆後換新資料", () => {
  it("錄音網址沿用畫面上的，回覆的錄音第一次出現才用新的", () => {
    const old = note({ audioUrl: "https://x/old" });
    const next = note({ audioUrl: "https://x/new", heardAt: "2026-12-15T02:00:00Z", replyAudioUrl: "https://x/r1", replySeconds: 3 });
    const merged = mergeNote(old, next);
    expect(merged.audioUrl).toBe("https://x/old");
    expect(merged.heardAt).toBe("2026-12-15T02:00:00Z");
    expect(merged.replyAudioUrl).toBe("https://x/r1");
    expect(mergeNote(merged, { ...next, replyAudioUrl: "https://x/r2" }).replyAudioUrl).toBe("https://x/r1");
  });
});
