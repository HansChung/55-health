// ────────────────────────────────────────────────
// 旅遊地圖・世界地圖的圖釘（伺服器）：讀寫 travel_map_pins、幫長輩找地方
// 找地方：問 OpenStreetMap 的地名服務 Nominatim（免費、不用金鑰）。它的使用規定：一秒最多一次、
//   要有 User-Agent、不能拿來做「邊打邊跳建議」→ 這裡排隊一次問一個、同樣的字記 6 小時，畫面按「找」才問
//   只送長輩打的地名，不送帳號資料；GEOCODER_BASE 只給本機測試換成假的服務
// 沒跑 add-travel-pins.sql：丟 PinsTableMissing，API 回 503
// ────────────────────────────────────────────────
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { PINS_MAX, parseGeocodeResults, type PinInput, type PlaceResult, type TravelPin } from "@/lib/travel-pins";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export class PinsTableMissing extends Error {}

type PgError = { code?: string; message?: string } | null;
function fail(what: string, error: PgError): never {
  if (error && (error.code === "42P01" || error.code === "PGRST205")) throw new PinsTableMissing(error.message ?? "");
  throw new Error(`${what} failed: ${error?.message}`);
}

const COLUMNS = "id, name, lat, lng, country, note, created_at";

export async function listPins(admin: Admin, userId: string): Promise<TravelPin[]> {
  const { data, error } = await admin
    .from("travel_map_pins")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PINS_MAX);
  if (error) fail("list travel pins", error);
  return (data ?? []) as TravelPin[];
}

/** 加一個圖釘；滿了回 "full" */
export async function addPin(admin: Admin, userId: string, input: PinInput): Promise<TravelPin | "full"> {
  const { count, error: countErr } = await admin.from("travel_map_pins").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (countErr) fail("count travel pins", countErr);
  if ((count ?? 0) >= PINS_MAX) return "full";
  const { data, error } = await admin.from("travel_map_pins").insert({ user_id: userId, ...input }).select(COLUMNS).single();
  if (error || !data) fail("add travel pin", error);
  return data as TravelPin;
}

/** 拿掉一個圖釘；有拿掉回 true */
export async function deletePin(admin: Admin, userId: string, id: string): Promise<boolean> {
  const { data, error } = await admin.from("travel_map_pins").delete().eq("id", id).eq("user_id", userId).select("id");
  if (error) fail("delete travel pin", error);
  return (data ?? []).length > 0;
}

// ── 找地方 ──

const CACHE_MS = 6 * 3600_000;
const CACHE_MAX = 500;
const MIN_GAP_MS = 1100;
const TIMEOUT_MS = 8000;

const cache = new Map<string, { at: number; results: PlaceResult[] }>();
let queue: Promise<unknown> = Promise.resolve();
let lastCallAt = 0;

export class GeocoderError extends Error {}

async function askGeocoder(q: string): Promise<PlaceResult[]> {
  const base = process.env.GEOCODER_BASE || "https://nominatim.openstreetmap.org";
  const url = `${base}/search?${new URLSearchParams({ q, format: "jsonv2", addressdetails: "1", limit: "8", "accept-language": "zh-Hant,zh-TW,zh,en" })}`;
  const wait = lastCallAt + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCallAt = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { "User-Agent": "nuannuan-travel-map/1.0", Accept: "application/json" }, signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new GeocoderError(`geocoder HTTP ${res.status}`);
    return parseGeocodeResults(await res.json());
  } catch (e) {
    if (e instanceof GeocoderError) throw e;
    throw new GeocoderError(e instanceof Error ? e.message : "geocoder failed");
  } finally {
    clearTimeout(timer);
  }
}

/** 找地方（q 已經整理過）。同樣的字 6 小時內不重問；一次只問一個、間隔至少 1.1 秒 */
export async function searchPlaces(q: string): Promise<PlaceResult[]> {
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.results;
  const run = queue.then(() => askGeocoder(q));
  queue = run.catch(() => undefined);
  const results = await run;
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), results });
  return results;
}
