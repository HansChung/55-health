import { describe, expect, it } from "vitest";
import { TAIWAN_COUNTIES, countiesInText, guessCounty } from "./weather";
import { spokenStrings } from "./travel-map-server";
import { COUNTY_TOTAL, MAP_COLS, MAP_ROWS, MAP_TILES, mergeVisits, travelMapCheer, travelMapShareText, visitedCount } from "./travel-map";

describe("地圖的格子", () => {
  it("22 個縣市各一格，不重疊、不超出", () => {
    expect(COUNTY_TOTAL).toBe(22);
    expect(MAP_TILES.map((t) => t.county).sort()).toEqual([...TAIWAN_COUNTIES].sort());
    expect(new Set(MAP_TILES.map((t) => `${t.col},${t.row}`)).size).toBe(22);
    for (const t of MAP_TILES) {
      expect(t.col).toBeGreaterThanOrEqual(0);
      expect(t.col).toBeLessThan(MAP_COLS);
      expect(t.row).toBeLessThan(MAP_ROWS);
      expect(t.label).not.toContain("臺");
      // 格子很小：字最多三個
      expect([...t.label].length).toBeLessThanOrEqual(3);
    }
  });

  it("方位大致對：北上南下、東邊在右、離島在最左", () => {
    const at = (c: string) => MAP_TILES.find((t) => t.county === c)!;
    expect(at("臺北市").row).toBeLessThan(at("臺中市").row);
    expect(at("臺中市").row).toBeLessThan(at("高雄市").row);
    expect(at("高雄市").row).toBeLessThan(at("屏東縣").row);
    expect(at("花蓮縣").col).toBeGreaterThan(at("臺中市").col);
    expect(at("臺東縣").col).toBeGreaterThan(at("臺南市").col);
    for (const c of ["澎湖縣", "金門縣", "連江縣"]) expect(at(c).col).toBe(0);
  });
});

describe("從文字找縣市", () => {
  it("一段話裡的每個縣市都找到，台／臺都認得", () => {
    expect(countiesInText("先去日月潭，再上阿里山，最後到台南吃小吃")).toEqual(["南投縣", "嘉義縣", "臺南市"]);
    expect(countiesInText("臺東知本泡湯", null, "綠島")).toEqual(["臺東縣"]);
    expect(countiesInText("在家看電視")).toEqual([]);
  });

  it("新北投是臺北市，不會又算成新北市；新竹縣不會又算成新竹市", () => {
    expect(countiesInText("新北投泡溫泉")).toEqual(["臺北市"]);
    expect(countiesInText("新竹縣內灣老街")).toEqual(["新竹縣"]);
    expect(countiesInText("新北投、淡水一日遊")).toEqual(["臺北市", "新北市"]);
  });

  it("加了景點之後，原本猜天氣縣市的結果不變", () => {
    expect(guessCounty("台北車站東三門")).toBe("臺北市");
    expect(guessCounty("", "阿里山看日出")).toBe("嘉義縣");
    expect(guessCounty("礁溪溫泉公園")).toBe("宜蘭縣");
  });
});

describe("mergeVisits", () => {
  const video = (county: (typeof TAIWAN_COUNTIES)[number], title: string, date: string) => ({ county, item: { kind: "video" as const, title, date } });

  it("影片找到的算去過；自己點的優先", () => {
    const visits = mergeVisits(
      { 高雄市: true, 南投縣: false },
      [video("南投縣", "日月潭", "2026-05-01"), video("嘉義縣", "阿里山", "2026-03-01"), video("嘉義縣", "奮起湖", "2026-06-01")],
    );
    const of = (c: string) => visits.find((v) => v.county === c)!;
    expect(visits).toHaveLength(22);
    expect(of("高雄市")).toMatchObject({ visited: true, source: "mark", items: [] });
    // 自己說沒去過：不亮，但影片還是列出來
    expect(of("南投縣")).toMatchObject({ visited: false, source: null });
    expect(of("南投縣").items).toHaveLength(1);
    expect(of("嘉義縣")).toMatchObject({ visited: true, source: "video" });
    expect(of("嘉義縣").items.map((i) => i.title)).toEqual(["奮起湖", "阿里山"]); // 新的在前
    expect(of("臺北市")).toMatchObject({ visited: false, source: null, items: [] });
    expect(visitedCount(visits)).toBe(2);
  });

  it("只有研學團去過的標成研學團", () => {
    const visits = mergeVisits({}, [{ county: "宜蘭縣", item: { kind: "tour", title: "礁溪溫泉研學", date: "2026-04-01" } }]);
    expect(visits.find((v) => v.county === "宜蘭縣")).toMatchObject({ visited: true, source: "tour" });
  });

  it("每個縣市最多列 5 筆", () => {
    const many = Array.from({ length: 8 }, (_, i) => video("臺南市", `第 ${i} 次`, `2026-0${i + 1}-01`));
    expect(mergeVisits({}, many).find((v) => v.county === "臺南市")!.items).toHaveLength(5);
  });
});

describe("文字", () => {
  it("鼓勵的話", () => {
    expect(travelMapCheer(0)).toContain("點亮");
    expect(travelMapCheer(22)).toContain("環島達成");
    expect(travelMapCheer(20)).toContain("只差 2 個");
  });

  it("分享的文字用「台」、沒有連結", () => {
    const visits = mergeVisits({ 臺北市: true, 臺東縣: true }, []);
    const text = travelMapShareText(visits);
    expect(text).toBe("我走過台灣 2／22 個縣市：台北市、台東縣。（暖暖旅遊地圖）");
    expect(text).not.toMatch(/https?:/);
    expect(travelMapShareText(mergeVisits({}, []))).toContain("開始");
  });
});

describe("spokenStrings（影片資料裡像話的字）", () => {
  it("歌詞很長也要看；檔案路徑、網址不要", () => {
    const lyrics = `${"啦".repeat(600)}一起去蘭嶼看海${"啦".repeat(500)}`;
    const strings = spokenStrings({ title: "阿里山", lyrics, photo: "user/abc/photo-1.jpg", url: "https://example.com/a", nested: [{ line: "礁溪泡湯" }] });
    expect(strings).toContain("阿里山");
    expect(strings).toContain("礁溪泡湯");
    expect(strings).toContain(lyrics);
    expect(strings.join("")).not.toContain("photo-1");
    expect(strings.join("")).not.toContain("example.com");
    expect(countiesInText(...strings)).toEqual(["嘉義縣", "宜蘭縣", "臺東縣"]);
  });

  it("太長的字串（不像話）不要", () => {
    expect(spokenStrings({ blob: "A".repeat(5000) })).toEqual([]);
  });
});
