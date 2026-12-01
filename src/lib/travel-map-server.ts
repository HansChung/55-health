// ────────────────────────────────────────────────
// 旅遊地圖（伺服器）：自己點的記號（travel_map_marks）＋從出遊影片、研學團找到的縣市
// 影片：地點、口白、遊記每張照片的話、年度回憶的字幕裡提到的縣市和景點（countiesInText）
// 研學團：有報到的團（後台填的天氣縣市，沒填就從集合地點、名稱猜）
// 沒跑 add-travel-map.sql：canMark = false，照樣回影片找到的
// ────────────────────────────────────────────────
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { toClientVideo, type TravelVideoRow } from "@/lib/ai/travel-video-server";
import { videoShareMeta } from "@/lib/travel-video";
import { countiesInText, guessCounty, isTaiwanCounty, type TaiwanCounty } from "@/lib/weather";
import { mergeVisits, type CountyMarks, type CountyVisit, type VisitItem } from "@/lib/travel-map";

type Admin = ReturnType<typeof createSupabaseAdmin>;

const VIDEOS_MAX = 200;
const TOURS_MAX = 100;

type PgError = { code?: string; message?: string } | null;
const isMissingTable = (e: PgError) => Boolean(e && (e.code === "42P01" || e.code === "PGRST205"));

const taipeiDay = (iso: string) => new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 10);

/** JSON 裡所有像「話」的字串（檔案路徑、網址、很長的不要） */
export function spokenStrings(value: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 6 || out.length > 400) return out;
  if (typeof value === "string") {
    if (value.length <= 200 && !value.includes("/") && !/\.(jpe?g|png|webp|mp4|m4a|wav|mp3)$/i.test(value)) out.push(value);
  } else if (Array.isArray(value)) {
    for (const v of value) spokenStrings(v, out, depth + 1);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) spokenStrings(v, out, depth + 1);
  }
  return out;
}

async function loadMarks(admin: Admin, userId: string): Promise<{ marks: CountyMarks; canMark: boolean }> {
  const { data, error } = await admin.from("travel_map_marks").select("county, visited").eq("user_id", userId);
  if (error) {
    if (!isMissingTable(error)) console.warn("[travel-map] load marks:", error.message);
    return { marks: {}, canMark: false };
  }
  const marks: CountyMarks = {};
  for (const r of (data ?? []) as { county: string; visited: boolean }[]) {
    if (isTaiwanCounty(r.county)) marks[r.county] = r.visited === true;
  }
  return { marks, canMark: true };
}

type Found = { county: TaiwanCounty; item: VisitItem };

async function fromVideos(admin: Admin, userId: string): Promise<Found[]> {
  const { data, error } = await admin
    .from("travel_videos")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "succeeded")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(VIDEOS_MAX);
  if (error) {
    console.warn("[travel-map] load videos:", error.message);
    return [];
  }
  const found: Found[] = [];
  for (const row of (data ?? []) as TravelVideoRow[]) {
    const r = row as TravelVideoRow & Record<string, unknown>;
    const counties = countiesInText(row.place, row.narration_text, ...spokenStrings([r.montage, r.yearly, r.mv]));
    if (counties.length === 0) continue;
    let title = row.place?.trim() || "出遊影片";
    try {
      title = videoShareMeta(toClientVideo(admin, row)).title || title;
    } catch { /* 用地點當名字 */ }
    const item: VisitItem = { kind: "video", title: title.slice(0, 40), date: taipeiDay(row.created_at) };
    for (const county of counties) found.push({ county, item });
  }
  return found;
}

async function fromTours(admin: Admin, userId: string): Promise<Found[]> {
  // 有報到（蓋過章）才算去過；沒跑 add-study-tour-day-ops.sql 就沒有這一欄 → 當作沒有
  const regs = await admin
    .from("study_tour_registrations")
    .select("tour_id")
    .eq("user_id", userId)
    .not("checked_in_at", "is", null)
    .limit(TOURS_MAX);
  if (regs.error) return [];
  const ids = [...new Set(((regs.data ?? []) as { tour_id: string }[]).map((r) => r.tour_id))];
  if (ids.length === 0) return [];
  const tours = await admin.from("study_tours").select("*").in("id", ids);
  if (tours.error) return [];
  const found: Found[] = [];
  for (const t of (tours.data ?? []) as { title: string; meeting_point?: string | null; weather_county?: string | null; starts_at: string }[]) {
    const county = isTaiwanCounty(t.weather_county) ? t.weather_county : guessCounty(t.meeting_point, t.title);
    if (county) found.push({ county, item: { kind: "tour", title: t.title.slice(0, 40), date: taipeiDay(t.starts_at) } });
  }
  return found;
}

export async function loadTravelMap(admin: Admin, userId: string): Promise<{ visits: CountyVisit[]; canMark: boolean }> {
  const [{ marks, canMark }, videos, tours] = await Promise.all([loadMarks(admin, userId), fromVideos(admin, userId), fromTours(admin, userId)]);
  return { visits: mergeVisits(marks, [...videos, ...tours]), canMark };
}

export class TravelMapNotReady extends Error {}

/** 自己點：我去過／我沒去過 */
export async function setCountyMark(admin: Admin, userId: string, county: TaiwanCounty, visited: boolean): Promise<void> {
  const { error } = await admin
    .from("travel_map_marks")
    .upsert({ user_id: userId, county, visited, updated_at: new Date().toISOString() }, { onConflict: "user_id,county" });
  if (error) {
    if (isMissingTable(error)) throw new TravelMapNotReady(error.message);
    throw new Error(`save travel map mark failed: ${error.message}`);
  }
}
