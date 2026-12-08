// ────────────────────────────────────────────────
// 旅遊地圖 → 一張可以傳 LINE、存相簿的圖（在手機上用 canvas 畫，不經過伺服器、不花錢）
// mapImageSpec：算出要畫什麼（純計算，有測試）；drawMapImage：照著畫；renderMapImage：變成 PNG 檔
// 顏色寫死用一般配色：不管手機開了大字、高對比，傳出去的圖都長一樣
// ────────────────────────────────────────────────

import { COUNTY_TOTAL, MAP_COLS, MAP_ROWS, MAP_TILES, type CountyVisit } from "./travel-map";

/** 4:5 直式：LINE 聊天室裡看起來最大 */
export const MAP_IMAGE = { width: 1080, height: 1350 } as const;

const MARGIN = 80;
const GRID_TOP = 400;
const GRID_BOTTOM = 1235;
const GAP_X = 18;
const GAP_Y = 14;
/** 名字太長圖上放不下 */
const NAME_MAX = 8;

export interface MapImageTile {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  on: boolean;
}

export interface MapImageSpec {
  /** 「美玉的台灣足跡」 */
  title: string;
  count: number;
  total: number;
  tiles: MapImageTile[];
  /** 「暖暖 55+・旅遊地圖　2026 年 12 月」 */
  footer: string;
}

export function mapImageSpec(visits: CountyVisit[], name?: string | null, now: Date = new Date()): MapImageSpec {
  const on = new Set(visits.filter((v) => v.visited).map((v) => v.county));
  const w = (MAP_IMAGE.width - MARGIN * 2 - GAP_X * (MAP_COLS - 1)) / MAP_COLS;
  const h = (GRID_BOTTOM - GRID_TOP - GAP_Y * (MAP_ROWS - 1)) / MAP_ROWS;
  const who = [...(name ?? "").replace(/\s+/g, " ").trim()].slice(0, NAME_MAX).join("");
  const taipei = new Date(now.getTime() + 8 * 3600_000);
  return {
    title: `${who ? `${who}的` : "我的"}台灣足跡`,
    count: on.size,
    total: COUNTY_TOTAL,
    tiles: MAP_TILES.map((t) => ({
      x: Math.round(MARGIN + t.col * (w + GAP_X)),
      y: Math.round(GRID_TOP + t.row * (h + GAP_Y)),
      w: Math.round(w),
      h: Math.round(h),
      label: t.label,
      on: on.has(t.county),
    })),
    footer: `暖暖 55+・旅遊地圖　${taipei.getUTCFullYear()} 年 ${taipei.getUTCMonth() + 1} 月`,
  };
}

/** 傳出去的檔名（不含副檔名） */
export function mapImageName(spec: MapImageSpec): string {
  return `暖暖-${spec.title}-${spec.count}個縣市`;
}

const FONT = '"Noto Sans TC", "PingFang TC", "Heiti TC", "Microsoft JhengHei", sans-serif';
const COLOR = {
  paper: "#FAF5EC", ink: "#3D2E20", soft: "#8A7A66", line: "#E6D8C3",
  primary: "#E8845A", deep: "#C95E36", tile: "#FFFFFF", dash: "#D8C9B0",
};

type Ctx = CanvasRenderingContext2D;

/** 圓角方塊（舊手機的 canvas 沒有 roundRect） */
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 字太寬就縮小到放得下 */
function fitFont(ctx: Ctx, text: string, weight: number, size: number, maxWidth: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 20 && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

export function drawMapImage(ctx: Ctx, spec: MapImageSpec): void {
  const { width: W, height: H } = MAP_IMAGE;
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = COLOR.ink;
  fitFont(ctx, spec.title, 800, 72, W - MARGIN * 2);
  ctx.fillText(spec.title, W / 2, 130);

  // 「8／22 個縣市」：數字大、後面的字小，整串置中
  const big = String(spec.count);
  const rest = `／${spec.total} 個縣市`;
  ctx.font = `900 150px ${FONT}`;
  const bigW = ctx.measureText(big).width;
  ctx.font = `800 58px ${FONT}`;
  const restW = ctx.measureText(rest).width;
  const startX = (W - (bigW + 14 + restW)) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = COLOR.deep;
  ctx.font = `900 150px ${FONT}`;
  ctx.fillText(big, startX, 290);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText(rest, startX + bigW + 14, 290);

  // 進度條
  const barW = W - MARGIN * 2;
  ctx.fillStyle = COLOR.line;
  roundRect(ctx, MARGIN, 325, barW, 26, 13);
  ctx.fill();
  if (spec.count > 0) {
    ctx.fillStyle = COLOR.primary;
    roundRect(ctx, MARGIN, 325, Math.max(26, (barW * spec.count) / spec.total), 26, 13);
    ctx.fill();
  }

  // 格子地圖
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const t of spec.tiles) {
    roundRect(ctx, t.x, t.y, t.w, t.h, 20);
    ctx.fillStyle = t.on ? COLOR.primary : COLOR.tile;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = t.on ? COLOR.deep : COLOR.dash;
    ctx.setLineDash(t.on ? [] : [10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    const text = t.on ? `✓ ${t.label}` : t.label;
    ctx.fillStyle = t.on ? "#FFFFFF" : COLOR.soft;
    fitFont(ctx, text, 800, 42, t.w - 16);
    ctx.fillText(text, t.x + t.w / 2, t.y + t.h / 2 + 2);
  }

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLOR.soft;
  ctx.font = `600 34px ${FONT}`;
  ctx.fillText(spec.footer, W / 2, H - 45);
}

/** 畫成 PNG 檔（只能在瀏覽器用）；字型還在下載就先等它，不然中文字會用到別的字型 */
export async function renderMapImage(spec: MapImageSpec): Promise<File> {
  try {
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* 沒有 document.fonts 的舊瀏覽器：直接畫 */ }
  const canvas = document.createElement("canvas");
  canvas.width = MAP_IMAGE.width;
  canvas.height = MAP_IMAGE.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas not available");
  drawMapImage(ctx, spec);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("canvas toBlob failed");
  return new File([blob], `${mapImageName(spec).replace(/[\\/:*?"<>|\n\r]+/g, " ")}.png`, { type: "image/png" });
}
