// ────────────────────────────────────────────────
// 問暖暖問天氣（2026-12-17：長輩問「今天會下雨嗎」，暖暖說查不到）
// 問題裡有天氣的字 → 伺服器拿氣象署的預報（跟「今天天氣」同一份、同一個快取）交給模型照著回答
// 純函式，伺服器和測試共用
// ────────────────────────────────────────────────
import type { AskMessage } from "./ask";
import { tempText, type TodayWeather, type WeatherSlot } from "./today-weather";
import { countiesInText, isTaiwanCounty, type TaiwanCounty } from "./weather";

const WEATHER_WORDS =
  /天氣|氣象|下雨|會不會雨|有沒有雨|雨傘|帶傘|颱風|氣溫|溫度|幾度|冷不冷|熱不熱|好冷|很冷|會冷|好熱|很熱|會熱|寒流|冷氣團|鋒面|穿什麼|穿多少|穿幾件|加外套|空氣品質|空氣好不好|空汙|空污|紫外線|出太陽|晴天|下雪|降雨|適合出門|能不能出門/;

/** 這段話在問天氣嗎 */
export function isWeatherQuestion(text: string | null | undefined): boolean {
  return WEATHER_WORDS.test(text ?? "");
}

/** 最近兩則使用者的話（第二則常是「我在台南」這種補充） */
function recentUserTexts(messages: AskMessage[]): string[] {
  return messages.filter((m) => m.role === "user").slice(-2).reverse().map((m) => m.text);
}

/** 找縣市時往回看幾則使用者的話（「台南今天天氣」→「明天會下雨嗎」→「要帶傘嗎」還是台南） */
const COUNTY_LOOKBACK = 6;

/** 這一輪要不要給模型天氣：最新一則問天氣，或上一則問天氣、這一則補了縣市 */
export function askNeedsWeather(messages: AskMessage[]): boolean {
  const [latest, previous] = recentUserTexts(messages);
  if (isWeatherQuestion(latest)) return true;
  return Boolean(previous && isWeatherQuestion(previous) && countiesInText(latest).length > 0);
}

/**
 * 查哪個縣市：話裡講到的（最新一則優先）＞這支手機「今天天氣」選的＞「每天早上天氣」存的
 * 話裡講到好幾個縣市就用第一個（模型會說明是哪個縣市的預報）
 */
export function askWeatherCounty(
  messages: AskMessage[],
  deviceCounty: unknown,
  savedCounty: unknown
): TaiwanCounty | null {
  const userTexts = messages
    .filter((m) => m.role === "user")
    .slice(-COUNTY_LOOKBACK)
    .reverse()
    .map((m) => m.text);
  for (const text of userTexts) {
    const found = countiesInText(text);
    if (found.length) return found[0];
  }
  const norm = (v: unknown) => (typeof v === "string" ? v.trim().replace(/台/g, "臺") : null);
  const device = norm(deviceCounty);
  if (isTaiwanCounty(device)) return device;
  const saved = norm(savedCounty);
  return isTaiwanCounty(saved) ? saved : null;
}

function slotLine(s: WeatherSlot): string {
  const parts = [s.wx, tempText(s), s.pop != null ? `降雨機率 ${s.pop}%` : null].filter(Boolean);
  return `・${s.label}：${parts.join("，")}`;
}

/** 給模型看的預報（只放氣象署有的數字） */
export function weatherContextText(w: TodayWeather): string {
  const lines = [`${w.county}（中央氣象署預報）`, slotLine(w.now), ...w.later.map(slotLine)];
  lines.push(`・${w.outing.label}出門：${w.outing.title}`);
  if (w.clothing) lines.push(`・穿衣服：${w.clothing.text}`);
  if (w.healthTip) lines.push(`・健康提醒：${w.healthTip}`);
  if (w.air) lines.push(`・現在空氣：${w.air.label}（AQI ${w.air.aqi}），${w.air.tip}`);
  return lines.join("\n");
}

/** 問暖暖 system prompt 裡的天氣段落 */
export type AskWeather =
  | { kind: "forecast"; text: string }
  /** 不知道他在哪個縣市 */
  | { kind: "no_county" }
  /** 氣象署暫時拿不到 */
  | { kind: "unavailable" };

export function askWeatherPrompt(w: AskWeather): string[] {
  const where = "首頁點『出門運動』，再點『今天天氣』";
  if (w.kind === "forecast") {
    return [
      "",
      "他問到天氣。下面是中央氣象署的預報，照這個回答（說「氣象署預報」，不要加上下面沒有的數字或地區）：",
      w.text,
      `回答完可以提一句：想看更多可以到${where}。`,
    ];
  }
  if (w.kind === "no_county") {
    return [
      "",
      `他問到天氣，但不知道他在哪個縣市：不要猜天氣，請他告訴你縣市（例如「台中今天天氣」），或到${where}選縣市。`,
    ];
  }
  return ["", `他問到天氣，但氣象署的資料現在拿不到：不要猜天氣，請他等一下再問，或到${where}看。`];
}
