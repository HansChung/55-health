// ────────────────────────────────────────────────
// 旅遊地圖・世界地圖的圖釘（前後端共用）
// 一個去過的地方＝名字＋經緯度（＋國家、自己寫的一句話）。地圖用開放地圖（OpenStreetMap 資料），
// 地點用打字搜尋：伺服器去問地名服務（Nominatim），這裡整理它回來的結果
// ────────────────────────────────────────────────

export const PINS_MAX = 300;
export const PIN_LIMITS = { name: 40, note: 60, country: 40 } as const;
/** 搜尋的字：太短找不到東西，太長多半是貼錯 */
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 40;
export const SEARCH_RESULTS_MAX = 6;

export interface TravelPin {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country: string;
  note: string;
  created_at: string;
}

/** 搜尋到的一個地方 */
export interface PlaceResult {
  name: string;
  /** 完整一點的說明（哪個城市、哪一國），幫長輩分辨同名的地方 */
  detail: string;
  lat: number;
  lng: number;
  country: string;
}

export type PinInput = Pick<TravelPin, "name" | "lat" | "lng" | "country" | "note">;

export class PinInputError extends Error {}

/**
 * 開放地圖的中文名常是「简;繁」並列（「法国;法國」「法兰西岛大区;法蘭西島大區」）：取最後一個（多半是繁體）。
 * 用在地名服務回來的名字上；長輩自己打的字不處理
 */
export function pickVariant(v: unknown): string {
  if (typeof v !== "string") return "";
  const parts = v.split(";").map((s) => s.trim()).filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

function oneLine(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return [...v.normalize("NFC").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();
}

const coord = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** 檢查要存的圖釘；不對丟 PinInputError（訊息直接給長輩看） */
export function normalizePinInput(raw: unknown): PinInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = oneLine(r.name, PIN_LIMITS.name);
  if (!name) throw new PinInputError("這個地方沒有名字，請重新找一次");
  const lat = coord(r.lat);
  const lng = coord(r.lng);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new PinInputError("這個地方的位置不對，請重新找一次");
  return {
    name,
    // 存到小數 5 位（約 1 公尺）就夠了
    lat: Math.round(lat * 1e5) / 1e5,
    lng: Math.round(lng * 1e5) / 1e5,
    country: oneLine(r.country, PIN_LIMITS.country),
    note: oneLine(r.note, PIN_LIMITS.note),
  };
}

/** 搜尋的字：整理成一行；太短、太長回 null */
export function normalizeSearchQuery(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const q = v.normalize("NFC").replace(/\s+/g, " ").trim();
  const len = [...q].length;
  return len >= SEARCH_MIN && len <= SEARCH_MAX ? q : null;
}

/** 地名服務（Nominatim jsonv2＋addressdetails）回來的東西 → 給畫面用的清單；格式不對的略過 */
export function parseGeocodeResults(json: unknown): PlaceResult[] {
  if (!Array.isArray(json)) return [];
  const out: PlaceResult[] = [];
  for (const item of json) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const display = typeof r.display_name === "string" ? r.display_name : "";
    const name = oneLine(pickVariant(typeof r.name === "string" && r.name.trim() ? r.name : display.split(",")[0] ?? ""), PIN_LIMITS.name);
    if (!name) continue;
    const address = (r.address && typeof r.address === "object" ? r.address : {}) as Record<string, unknown>;
    const country = oneLine(pickVariant(address.country), PIN_LIMITS.country);
    // 說明：哪個城市、哪個州／省、哪一國（用 address 欄位；display_name 前面幾段常是門牌、計程車招呼站之類的小東西）。
    // address 沒東西才退回 display_name 的後面幾段（大的地名在後面）
    const pick = (...keys: string[]) => pickVariant(keys.map((k) => address[k]).find((v): v is string => typeof v === "string" && v.trim() !== ""));
    const fromAddress = [pick("city", "town", "village", "municipality", "city_district", "suburb"), pick("county", "state_district"), pick("state", "province", "region"), country];
    const fallback = display.split(",").map((s) => pickVariant(s)).filter((s) => s && !/^\d{3,6}$/.test(s)).slice(-3);
    const parts = (fromAddress.some(Boolean) ? fromAddress : fallback).map((s) => s.trim()).filter((s, i, a) => s && s !== name && a.indexOf(s) === i);
    const detail = oneLine(parts.join("，"), 60);
    // 同一個地方（座標幾乎一樣、名字一樣）只留一個
    if (out.some((o) => o.name === name && Math.abs(o.lat - lat) < 0.01 && Math.abs(o.lng - lng) < 0.01)) continue;
    out.push({ name, detail, lat, lng, country });
    if (out.length >= SEARCH_RESULTS_MAX) break;
  }
  return out;
}

/** 幾個地方、幾個國家（沒有國家的不算進國家數） */
export function pinsSummary(pins: Pick<TravelPin, "country">[]): { places: number; countries: number } {
  return { places: pins.length, countries: new Set(pins.map((p) => p.country).filter(Boolean)).size };
}

/** 包住所有圖釘的範圍 [[西, 南], [東, 北]]；沒有圖釘回 null */
export function pinsBounds(pins: Pick<TravelPin, "lat" | "lng">[]): [[number, number], [number, number]] | null {
  if (pins.length === 0) return null;
  const lats = pins.map((p) => p.lat);
  const lngs = pins.map((p) => p.lng);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}

/** 分享給家人的文字（不放連結；地方太多只列前 12 個） */
export function pinsShareText(pins: Pick<TravelPin, "name" | "country">[]): string {
  if (pins.length === 0) return "我開始用暖暖的旅遊地圖，把去過的地方一個一個標起來了！";
  const { places, countries } = pinsSummary(pins);
  const names = pins.slice(0, 12).map((p) => p.name);
  const more = pins.length > names.length ? `…等 ${places} 個地方` : "";
  return `我去過 ${places} 個地方${countries > 1 ? `、${countries} 個國家` : ""}：${names.join("、")}${more}。（暖暖旅遊地圖）`;
}
