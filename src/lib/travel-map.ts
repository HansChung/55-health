// ────────────────────────────────────────────────
// 旅遊地圖（去過的縣市足跡；前後端共用，不需要網路、不花算力）
// 台灣 22 個縣市排成一格一格的地圖（不是真的輪廓：嘉義市、新竹市、基隆在真地圖上小到手指點不到）
// 去過＝自己點的（travel_map_marks）＋從出遊影片的地點、口白找到的；自己點的優先（可以把找錯的關掉）
// ────────────────────────────────────────────────

import { TAIWAN_COUNTIES, type TaiwanCounty } from "./weather";

export const COUNTY_TOTAL = TAIWAN_COUNTIES.length;

/** 地圖上的位置：col 0 是離島那一排，1～3 是本島由西到東；row 由北到南 */
export interface MapTile {
  county: TaiwanCounty;
  /** 格子上的字（「臺」寫成大家習慣的「台」） */
  label: string;
  col: number;
  row: number;
}

export const MAP_COLS = 4;

/** 連江縣大家都叫馬祖 */
const tile = (county: TaiwanCounty, col: number, row: number): MapTile =>
  ({ county, label: county === "連江縣" ? "馬祖" : county.replace("臺", "台"), col, row });

export const MAP_TILES: MapTile[] = [
  tile("連江縣", 0, 0), tile("臺北市", 2, 0), tile("基隆市", 3, 0),
  tile("桃園市", 1, 1), tile("新北市", 2, 1), tile("宜蘭縣", 3, 1),
  tile("金門縣", 0, 2), tile("新竹市", 1, 2), tile("新竹縣", 2, 2),
  tile("苗栗縣", 1, 3), tile("臺中市", 2, 3), tile("花蓮縣", 3, 3),
  tile("澎湖縣", 0, 4), tile("彰化縣", 1, 4), tile("南投縣", 2, 4),
  tile("雲林縣", 1, 5), tile("嘉義縣", 2, 5),
  tile("嘉義市", 1, 6), tile("臺南市", 2, 6), tile("臺東縣", 3, 6),
  tile("高雄市", 2, 7),
  tile("屏東縣", 2, 8),
];

export const MAP_ROWS = Math.max(...MAP_TILES.map((t) => t.row)) + 1;

/** 這個縣市是怎麼算成去過的 */
export type VisitSource = "mark" | "video" | "tour";

/** 一筆去過的證據（影片或研學團） */
export interface VisitItem {
  kind: "video" | "tour";
  title: string;
  /** 台北日期 YYYY-MM-DD */
  date: string;
}

export interface CountyVisit {
  county: TaiwanCounty;
  visited: boolean;
  /** visited 為 true 時：自己點的、影片找到的、研學團找到的；沒去過是 null */
  source: VisitSource | null;
  /** 影片、研學團（新的在前，最多 MAX_ITEMS_PER_COUNTY 筆）；自己關掉的縣市也照樣列，方便知道為什麼原本亮著 */
  items: VisitItem[];
}

export const MAX_ITEMS_PER_COUNTY = 5;

/** 自己點的記號：true＝我去過；false＝我沒去過（把影片找錯的關掉） */
export type CountyMarks = Partial<Record<TaiwanCounty, boolean>>;

/** 把自己點的和自動找到的合起來，22 個縣市都回（照 TAIWAN_COUNTIES 的順序） */
export function mergeVisits(marks: CountyMarks, found: { county: TaiwanCounty; item: VisitItem }[]): CountyVisit[] {
  const byCounty = new Map<TaiwanCounty, VisitItem[]>();
  for (const f of found) {
    const list = byCounty.get(f.county) ?? [];
    list.push(f.item);
    byCounty.set(f.county, list);
  }
  return TAIWAN_COUNTIES.map((county) => {
    const items = (byCounty.get(county) ?? []).sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_ITEMS_PER_COUNTY);
    const mark = marks[county];
    if (mark === true) return { county, visited: true, source: "mark" as const, items };
    if (mark === false) return { county, visited: false, source: null, items };
    if (items.length > 0) return { county, visited: true, source: items[0].kind === "tour" && items.every((i) => i.kind === "tour") ? "tour" as const : "video" as const, items };
    return { county, visited: false, source: null, items };
  });
}

export function visitedCount(visits: CountyVisit[]): number {
  return visits.filter((v) => v.visited).length;
}

/** 進度下面那一句鼓勵 */
export function travelMapCheer(count: number): string {
  if (count <= 0) return "點一個去過的縣市，把它點亮";
  if (count >= COUNTY_TOTAL) return "22 個縣市全部走過了，環島達成 🎉";
  if (count >= 15) return `只差 ${COUNTY_TOTAL - count} 個就全部走過了，加油`;
  if (count >= 8) return "走過好多地方，下一站想去哪裡？";
  return "慢慢走，去過一個點亮一個";
}

/** 分享給家人的文字（不放連結） */
export function travelMapShareText(visits: CountyVisit[]): string {
  const names = visits.filter((v) => v.visited).map((v) => v.county.replace("臺", "台"));
  if (names.length === 0) return "我開始用暖暖的旅遊地圖記錄去過的縣市了！";
  return `我走過台灣 ${names.length}／${COUNTY_TOTAL} 個縣市：${names.join("、")}。（暖暖旅遊地圖）`;
}
