import { describe, it, expect } from "vitest";
import { askNeedsWeather, askWeatherCounty, askWeatherPrompt, isWeatherQuestion, weatherContextText } from "./ask-weather";
import { buildAskSystemPrompt, type AskMessage } from "./ask";
import { buildTodayWeather } from "./today-weather";

const user = (text: string): AskMessage => ({ role: "user", text });
const bot = (text: string): AskMessage => ({ role: "assistant", text });

describe("問暖暖問天氣", () => {
  it("認得長輩問天氣的說法，一般問題不算", () => {
    for (const q of ["今天天氣怎樣", "明天會不會下雨", "要不要帶傘", "外面冷不冷", "今天要穿什麼", "颱風會來嗎", "空氣品質好嗎", "台中幾度"]) {
      expect(isWeatherQuestion(q), q).toBe(true);
    }
    for (const q of ["血壓高要注意什麼", "幫我寫生日祝福", "怎麼用 LINE 傳照片"]) {
      expect(isWeatherQuestion(q), q).toBe(false);
    }
  });

  it("上一句問天氣、這一句只補縣市也要查；沒補縣市的別的問題不查", () => {
    expect(askNeedsWeather([user("今天會下雨嗎"), bot("你在哪個縣市？"), user("我在台南")])).toBe(true);
    expect(askNeedsWeather([user("今天會下雨嗎"), bot("…"), user("那血壓呢")])).toBe(false);
    expect(askNeedsWeather([user("早安")])).toBe(false);
  });

  it("縣市：話裡講的＞這支手機選的＞每天早上天氣存的；台／臺都認得", () => {
    expect(askWeatherCounty([user("台中今天天氣")], "臺北市", "高雄市")).toBe("臺中市");
    expect(askWeatherCounty([user("今天會下雨嗎"), bot("你在哪？"), user("我在礁溪")], "臺北市", null)).toBe("宜蘭縣");
    expect(askWeatherCounty([user("今天天氣")], "台北市", "高雄市")).toBe("臺北市");
    expect(askWeatherCounty([user("今天天氣")], "亂寫", "高雄市")).toBe("高雄市");
    expect(askWeatherCounty([user("今天天氣")], null, null)).toBeNull();
    // 第三輪以後還是剛剛講的縣市，不會換成手機選的
    const thread = [user("台南今天天氣"), bot("…"), user("明天會下雨嗎"), bot("…"), user("要帶傘嗎")];
    expect(askWeatherCounty(thread, "臺北市", null)).toBe("臺南市");
    expect(askWeatherCounty(thread, null, null)).toBe("臺南市");
  });

  it("給模型的預報只有氣象署的數字，系統提示裡會出現；沒有縣市就叫它問，不准猜", () => {
    const now = new Date("2026-12-17T02:00:00Z"); // 台北 10:00
    const w = buildTodayWeather({
      county: "臺北市",
      now,
      periods: [
        { start: "2026-12-17T06:00:00+08:00", end: "2026-12-17T18:00:00+08:00", wx: "陰短暫陣雨", pop: 70, minT: 20, maxT: 22, comfort: null },
        { start: "2026-12-17T18:00:00+08:00", end: "2026-12-18T06:00:00+08:00", wx: "陰天", pop: 40, minT: 18, maxT: 20, comfort: null },
      ],
    })!;
    const text = weatherContextText(w);
    expect(text).toContain("臺北市（中央氣象署預報）");
    expect(text).toContain("陰短暫陣雨，20～22 度，降雨機率 70%");
    expect(text).toContain("18～20 度");

    const prompt = buildAskSystemPrompt({ mode: "chat", weather: { kind: "forecast", text } });
    expect(prompt).toContain("降雨機率 70%");
    expect(prompt).toContain("今天天氣");

    expect(askWeatherPrompt({ kind: "no_county" }).join("")).toMatch(/不要猜天氣.*縣市/);
    expect(askWeatherPrompt({ kind: "unavailable" }).join("")).toContain("不要猜天氣");
    expect(buildAskSystemPrompt({ mode: "chat" })).not.toContain("他問到天氣");
  });
});
