import { describe, expect, it } from "vitest";
import { PinInputError, pickVariant, normalizePinInput, normalizeSearchQuery, parseGeocodeResults, pinsBounds, pinsShareText, pinsSummary } from "./travel-pins";

describe("normalizePinInput", () => {
  it("整理名字、座標取到小數 5 位", () => {
    expect(normalizePinInput({ name: "  東京\n鐵塔 ", lat: 35.6585805123, lng: 139.7454329, country: "日本", note: " 2019 年跟女兒去 " }))
      .toEqual({ name: "東京 鐵塔", lat: 35.65858, lng: 139.74543, country: "日本", note: "2019 年跟女兒去" });
  });

  it("沒名字、座標不對就擋", () => {
    expect(() => normalizePinInput({ name: "", lat: 1, lng: 1 })).toThrow(PinInputError);
    expect(() => normalizePinInput({ name: "A", lat: 91, lng: 1 })).toThrow(PinInputError);
    expect(() => normalizePinInput({ name: "A", lat: 1, lng: 181 })).toThrow(PinInputError);
    expect(() => normalizePinInput({ name: "A", lat: "25", lng: 121 })).toThrow(PinInputError);
    expect(() => normalizePinInput({ name: "A", lat: Number.NaN, lng: 121 })).toThrow(PinInputError);
    expect(() => normalizePinInput(null)).toThrow(PinInputError);
  });

  it("太長的截掉", () => {
    const p = normalizePinInput({ name: "名".repeat(80), lat: 0, lng: 0, note: "記".repeat(100), country: "國".repeat(60) });
    expect([...p.name].length).toBe(40);
    expect([...p.note].length).toBe(60);
    expect([...p.country].length).toBe(40);
  });
});

describe("normalizeSearchQuery", () => {
  it("2～40 個字", () => {
    expect(normalizeSearchQuery("  巴黎  鐵塔 ")).toBe("巴黎 鐵塔");
    expect(normalizeSearchQuery("巴")).toBeNull();
    expect(normalizeSearchQuery("字".repeat(41))).toBeNull();
    expect(normalizeSearchQuery(123)).toBeNull();
  });
});

describe("parseGeocodeResults", () => {
  const paris = {
    name: "艾菲爾鐵塔", display_name: "艾菲爾鐵塔, 5, Avenue Anatole France, 巴黎, 法蘭西島大區, 75007, 法國", lat: "48.8582599", lon: "2.2945006",
    address: { road: "Avenue Anatole France", city: "巴黎", state: "法蘭西島大區", postcode: "75007", country: "法國" },
  };

  it("說明用城市、州、國家（不放門牌、路名、郵遞區號）", () => {
    expect(parseGeocodeResults([paris])).toEqual([
      { name: "艾菲爾鐵塔", detail: "巴黎，法蘭西島大區，法國", lat: 48.8582599, lng: 2.2945006, country: "法國" },
    ]);
  });

  it("簡繁並列的地名取繁體那一個", () => {
    expect(pickVariant("法国;法國")).toBe("法國");
    expect(pickVariant("日本")).toBe("日本");
    expect(pickVariant(undefined)).toBe("");
    const fr = { name: "艾菲爾鐵塔", display_name: "艾菲爾鐵塔, 巴黎, 法国;法國", lat: "48.85", lon: "2.29",
      address: { city: "巴黎", state: "法兰西岛大区;法蘭西島大區", country: "法国;法國" } };
    expect(parseGeocodeResults([fr])[0]).toMatchObject({ detail: "巴黎，法蘭西島大區，法國", country: "法國" });
  });

  it("說明裡不重複名字和一樣的地名", () => {
    const tokyo = { name: "東京都", display_name: "東京都, 日本", lat: "35.68", lon: "139.76", address: { city: "東京都", state: "東京都", country: "日本" } };
    expect(parseGeocodeResults([tokyo])[0]).toMatchObject({ name: "東京都", detail: "日本", country: "日本" });
  });

  it("沒有 name 用 display_name 的第一段；沒有 address 用 display_name 後面幾段", () => {
    expect(parseGeocodeResults([{ display_name: "日月潭, 水社村, 魚池鄉, 南投縣, 555, 臺灣", lat: "23.857", lon: "120.915" }])[0])
      .toMatchObject({ name: "日月潭", detail: "魚池鄉，南投縣，臺灣", country: "" });
  });

  it("壞掉的資料略過、同一個地方只留一個、最多 6 個", () => {
    expect(parseGeocodeResults("oops")).toEqual([]);
    expect(parseGeocodeResults([null, { name: "x", lat: "abc", lon: "1" }, { name: "", display_name: "", lat: "1", lon: "1" }, { name: "y", lat: "95", lon: "1" }])).toEqual([]);
    expect(parseGeocodeResults([paris, { ...paris, lat: "48.8583" }])).toHaveLength(1);
    const many = Array.from({ length: 10 }, (_, i) => ({ name: `地方${i}`, display_name: `地方${i}, 某國`, lat: String(i), lon: String(i) }));
    expect(parseGeocodeResults(many)).toHaveLength(6);
  });
});

describe("摘要、範圍、分享", () => {
  const pins = [
    { name: "東京鐵塔", country: "日本", lat: 35.66, lng: 139.75 },
    { name: "京都", country: "日本", lat: 35.01, lng: 135.77 },
    { name: "日月潭", country: "臺灣", lat: 23.86, lng: 120.92 },
    { name: "不知道哪裡", country: "", lat: -10, lng: 20 },
  ];

  it("幾個地方、幾個國家", () => {
    expect(pinsSummary(pins)).toEqual({ places: 4, countries: 2 });
    expect(pinsSummary([])).toEqual({ places: 0, countries: 0 });
  });

  it("範圍包住所有圖釘", () => {
    expect(pinsBounds(pins)).toEqual([[20, -10], [139.75, 35.66]]);
    expect(pinsBounds([])).toBeNull();
  });

  it("分享的文字沒有連結；太多只列 12 個", () => {
    expect(pinsShareText(pins)).toBe("我去過 4 個地方、2 個國家：東京鐵塔、京都、日月潭、不知道哪裡。（暖暖旅遊地圖）");
    expect(pinsShareText([{ name: "日月潭", country: "臺灣" }])).toBe("我去過 1 個地方：日月潭。（暖暖旅遊地圖）");
    const many = Array.from({ length: 20 }, (_, i) => ({ name: `地方${i}`, country: "日本" }));
    expect(pinsShareText(many)).toContain("…等 20 個地方");
    expect(pinsShareText(many)).not.toContain("地方12、");
    expect(pinsShareText([])).toContain("開始");
  });
});
