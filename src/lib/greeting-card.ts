// ────────────────────────────────────────────────
// 祝福卡片：一張可以傳 LINE、存相簿的圖（在手機上用 canvas 畫，不經過伺服器、不花錢、不存檔）
// cardSpec：算出要畫什麼（純計算，有測試）；drawCard：照著畫；renderCard：變成 PNG 檔
// 顏色寫死：不管手機開了大字、高對比，傳出去的圖都長一樣
// 場合、預設祝福沿用祝福影片（GREETING_OCCASIONS），再多早安、早日康復
// ────────────────────────────────────────────────

import { GREETING_OCCASIONS, sanitizeGreetingName } from "./greeting-video";

/** 4:5 直式：LINE 聊天室裡看起來最大 */
export const CARD_IMAGE = { width: 1080, height: 1350 } as const;
/** 大字祝福最多幾個字 */
export const CARD_WISH_MAX = 16;
/** 一行最多幾個字（大字） */
const WISH_PER_LINE = 6;

export type CardOccasion =
  | "birthday" | "new_year" | "mother" | "father" | "mid_autumn" | "morning" | "thanks" | "cheer" | "get_well" | "other";

export interface CardTheme {
  paper: string;
  border: string;
  ink: string;
  accent: string;
  /** 角落的裝飾 */
  deco: string;
}

export interface CardOccasionMeta {
  id: CardOccasion;
  label: string;
  emoji: string;
  /** 預設的大字祝福（可以點換一句） */
  wishes: string[];
  theme: CardTheme;
}

const fromVideo = (id: string) => GREETING_OCCASIONS.find((o) => o.id === id);

const THEMES: Record<CardOccasion, CardTheme> = {
  birthday: { paper: "#FFF4E8", border: "#E8845A", ink: "#3D2E20", accent: "#C95E36", deco: "🎂" },
  new_year: { paper: "#FFF1E6", border: "#C8102E", ink: "#7A0A1C", accent: "#C8102E", deco: "🧧" },
  mother: { paper: "#FFF0F3", border: "#D9667F", ink: "#4A2430", accent: "#B23A57", deco: "💐" },
  father: { paper: "#EEF4FA", border: "#3F6E9A", ink: "#1F3347", accent: "#2E5A84", deco: "👔" },
  mid_autumn: { paper: "#FBF3DC", border: "#C99A2E", ink: "#4A3A12", accent: "#9A6F12", deco: "🥮" },
  morning: { paper: "#FFFBE6", border: "#E9B400", ink: "#3D3410", accent: "#A87F00", deco: "🌞" },
  thanks: { paper: "#F2F7EC", border: "#6E9A4A", ink: "#2C3D1E", accent: "#4F7A2E", deco: "🙏" },
  cheer: { paper: "#FFF3E0", border: "#F08A24", ink: "#3D2A12", accent: "#B85F0A", deco: "💪" },
  get_well: { paper: "#ECF6F4", border: "#3E9A8A", ink: "#1E3D38", accent: "#2A7A6C", deco: "🍀" },
  other: { paper: "#FAF5EC", border: "#E8845A", ink: "#3D2E20", accent: "#C95E36", deco: "🎁" },
};

const video = (id: CardOccasion, fallback: string[]) => fromVideo(id)?.lines ?? fallback;

export const CARD_OCCASIONS: CardOccasionMeta[] = [
  { id: "birthday", label: "生日", emoji: "🎂", wishes: video("birthday", ["生日快樂"]), theme: THEMES.birthday },
  { id: "new_year", label: "新年", emoji: "🧧", wishes: video("new_year", ["新年快樂"]), theme: THEMES.new_year },
  { id: "mother", label: "母親節", emoji: "💐", wishes: video("mother", ["母親節快樂"]), theme: THEMES.mother },
  { id: "father", label: "父親節", emoji: "👔", wishes: video("father", ["父親節快樂"]), theme: THEMES.father },
  { id: "mid_autumn", label: "中秋節", emoji: "🥮", wishes: video("mid_autumn", ["中秋節快樂"]), theme: THEMES.mid_autumn },
  { id: "morning", label: "早安", emoji: "🌞", wishes: ["早安", "今天也要開心", "出門多穿一件", "平安健康"], theme: THEMES.morning },
  { id: "thanks", label: "謝謝你", emoji: "🙏", wishes: video("thanks", ["謝謝你"]), theme: THEMES.thanks },
  { id: "cheer", label: "加油", emoji: "💪", wishes: video("cheer", ["加油"]), theme: THEMES.cheer },
  { id: "get_well", label: "早日康復", emoji: "🍀", wishes: ["早日康復", "好好休息", "身體要顧好", "等你好起來"], theme: THEMES.get_well },
  { id: "other", label: "其他", emoji: "🎁", wishes: video("other", ["祝福你"]), theme: THEMES.other },
];

export function cardOccasion(id: unknown): CardOccasionMeta {
  return CARD_OCCASIONS.find((o) => o.id === id) ?? CARD_OCCASIONS[CARD_OCCASIONS.length - 1];
}

/** 大字祝福：去掉換行、多餘空白，最多 CARD_WISH_MAX 個字 */
export function sanitizeWish(text: string | null | undefined): string {
  const clean = (text ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  return [...clean].slice(0, CARD_WISH_MAX).join("");
}

/** 大字分行：有空白就照空白分，太長再每 WISH_PER_LINE 個字切；最多 3 行 */
export function wishLines(wish: string): string[] {
  const lines: string[] = [];
  for (const part of sanitizeWish(wish).split(" ").filter(Boolean)) {
    const chars = [...part];
    for (let i = 0; i < chars.length; i += WISH_PER_LINE) lines.push(chars.slice(i, i + WISH_PER_LINE).join(""));
  }
  if (lines.length <= 3) return lines;
  return [...lines.slice(0, 2), lines.slice(2).join("")];
}

export interface Box { x: number; y: number; w: number; h: number }

export interface CardSpec {
  theme: CardTheme;
  /** 「給 小美」；沒填就空字串 */
  toLine: string;
  wish: string[];
  /** 大字的字級（照行數、有沒有照片） */
  wishSize: number;
  /** 大字第一行的基線 y */
  wishTop: number;
  /** 照片的框；沒有照片就 null */
  photo: Box | null;
  /** 「愛你的 阿嬤」；沒填就空字串 */
  fromLine: string;
  footer: string;
}

const MARGIN = 90;

export function cardSpec(input: {
  occasion: CardOccasion;
  wish: string;
  to?: string | null;
  from?: string | null;
  hasPhoto: boolean;
}): CardSpec {
  const meta = cardOccasion(input.occasion);
  const wish = wishLines(input.wish).length ? wishLines(input.wish) : [meta.wishes[0]];
  const to = sanitizeGreetingName(input.to);
  const from = sanitizeGreetingName(input.from);
  const { width: W, height: H } = CARD_IMAGE;
  const photo = input.hasPhoto ? { x: MARGIN + 20, y: 250, w: W - (MARGIN + 20) * 2, h: 480 } : null;
  // 大字：有照片放照片下面（字小一點），沒照片放在中間（字大）
  const wishSize = photo ? (wish.length >= 3 ? 80 : wish.length === 2 ? 100 : 112) : wish.length >= 3 ? 130 : 160;
  const lineGap = Math.round(wishSize * 1.25);
  const blockH = wishSize + lineGap * (wish.length - 1);
  const top = photo ? photo.y + photo.h + 60 : 260;
  const bottom = H - 260;
  const wishTop = Math.round(top + (bottom - top - blockH) / 2 + wishSize * 0.85);
  return {
    theme: meta.theme,
    toLine: to ? `給 ${to}` : "",
    wish,
    wishSize,
    wishTop,
    photo,
    fromLine: from ? `愛你的 ${from}` : "",
    footer: "暖暖 55+・祝福卡片",
  };
}

/** 傳出去的檔名（不含副檔名） */
export function cardImageName(spec: CardSpec): string {
  return `暖暖祝福卡片-${spec.wish.join("")}`;
}

const FONT = '"Noto Sans TC", "PingFang TC", "Heiti TC", "Microsoft JhengHei", sans-serif';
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
  while (s > 24 && ctx.measureText(text).width > maxWidth) {
    s -= 4;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

/** 照片裁成框的比例（cover），畫在圓角框裡 */
function drawPhoto(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, box: Box, border: string) {
  const scale = Math.max(box.w / img.width, box.h / img.height);
  const sw = box.w / scale;
  const sh = box.h / scale;
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 28);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, box.x, box.y, box.w, box.h);
  ctx.restore();
  roundRect(ctx, box.x, box.y, box.w, box.h, 28);
  ctx.lineWidth = 8;
  ctx.strokeStyle = border;
  ctx.stroke();
}

export function drawCard(ctx: Ctx, spec: CardSpec, photo?: (CanvasImageSource & { width: number; height: number }) | null): void {
  const { width: W, height: H } = CARD_IMAGE;
  const t = spec.theme;
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, W, H);
  // 雙框
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 16;
  roundRect(ctx, 36, 36, W - 72, H - 72, 40);
  ctx.stroke();
  ctx.lineWidth = 4;
  roundRect(ctx, 64, 64, W - 128, H - 128, 28);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // 角落裝飾：左上、左下（右下是「愛你的 ○○」）
  ctx.font = `90px ${FONT}`;
  ctx.fillText(t.deco, 150, 190);
  ctx.fillText(t.deco, 150, H - 120);

  if (spec.toLine) {
    ctx.fillStyle = t.ink;
    fitFont(ctx, spec.toLine, 800, 64, W - 420);
    ctx.fillText(spec.toLine, W / 2, 180);
  }

  if (spec.photo && photo) drawPhoto(ctx, photo, spec.photo, t.border);

  ctx.fillStyle = t.accent;
  const gap = Math.round(spec.wishSize * 1.25);
  spec.wish.forEach((line, i) => {
    fitFont(ctx, line, 900, spec.wishSize, W - MARGIN * 2 - 40);
    ctx.fillText(line, W / 2, spec.wishTop + i * gap);
  });

  if (spec.fromLine) {
    ctx.fillStyle = t.ink;
    ctx.textAlign = "right";
    fitFont(ctx, spec.fromLine, 800, 60, W - 420);
    ctx.fillText(spec.fromLine, W - 150, H - 200);
    ctx.textAlign = "center";
  }

  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText(spec.footer, W / 2, H - 92);
  ctx.globalAlpha = 1;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("photo load failed"));
    img.src = src;
  });
}

/** 畫成 PNG 檔（只能在瀏覽器用）；photoSrc＝compressImage 給的 data URL（不上傳） */
export async function renderCard(spec: CardSpec, photoSrc?: string | null): Promise<File> {
  try {
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* 沒有 document.fonts 的舊瀏覽器：直接畫 */ }
  const img = spec.photo && photoSrc ? await loadImage(photoSrc).catch(() => null) : null;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_IMAGE.width;
  canvas.height = CARD_IMAGE.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas not available");
  drawCard(ctx, spec, img);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("canvas toBlob failed");
  return new File([blob], `${cardImageName(spec).replace(/[\\/:*?"<>|\n\r]+/g, " ")}.png`, { type: "image/png" });
}
