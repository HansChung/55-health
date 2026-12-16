// ────────────────────────────────────────────────
// 家人幫忙設定（前後端共用，純函式）
// 長輩在「家人共享」對某位家人打開「幫我設定」（family_links.permissions.setup = true，沒有這一項＝關）
// → 那位家人可以在「家人狀況」幫長輩設定：健康狀況與用藥、回診提醒、緊急聯絡卡、每日報平安
// 每次家人改了什麼都推播告訴長輩（長輩要知道誰動了他的資料）
// ────────────────────────────────────────────────

import type { ProfileMedication } from "./api-client";
import { sameMedication } from "./medication-utils";
import { checkinSetting, type CheckinDeadline } from "./daily-checkin";

/** 長輩有沒有讓這位家人幫忙設定（預設關：要長輩自己同意） */
export function canFamilySetup(perms: Record<string, unknown> | null | undefined): boolean {
  return perms?.setup === true;
}

/** 家人可以幫忙設定的項目（推播、說明文字用同一套名字） */
export const SETUP_PARTS = {
  health: "健康狀況和用藥",
  appointment: "回診提醒",
  emergency: "緊急聯絡卡",
  checkin: "每日報平安",
} as const;
export type SetupPart = keyof typeof SETUP_PARTS;

/** 給長輩看的「家人可以幫你做什麼」 */
export const SETUP_PERMISSION_HINT = `${SETUP_PARTS.health}、${SETUP_PARTS.appointment}、${SETUP_PARTS.emergency}、${SETUP_PARTS.checkin}`;

/** 家人打開畫面時看到的那份清單（只要認得出是哪顆藥） */
export type MedicationRef = Pick<ProfileMedication, "name" | "added_at">;

/**
 * 家人存回來的用藥清單和伺服器上最新的那份合併（三方：家人打開時看到的 base、家人改好的 incoming、現在的 current）：
 * - 吃藥紀錄一律用伺服器的（家人的畫面可能是幾分鐘前讀的，長輩這段時間按了「已吃」不能被蓋掉；吃藥是長輩自己按的）
 * - 藥袋照片只留原本就有的（家人不能塞一個外面的圖片網址進長輩的畫面）
 * - 家人改的這段時間長輩自己新加的藥（拍藥袋、手動）留著，排在後面；長輩刪掉的藥不會被家人的舊畫面加回來
 *   沒有 base（舊的畫面）就只能照家人送來的整份
 */
export function mergeFamilyMedications(
  current: ProfileMedication[],
  incoming: ProfileMedication[],
  base?: MedicationRef[],
): ProfileMedication[] {
  const inBase = (m: MedicationRef) => base?.some((b) => sameMedication(b, m)) ?? false;
  const kept = base
    // 家人打開時就有、現在伺服器上已經沒有 = 長輩這段時間刪掉了
    ? incoming.filter((m) => !inBase(m) || current.some((c) => sameMedication(c, m)))
    : incoming;
  const merged = kept.map((med) => {
    const { taken_times: _tt, last_taken_at: _lt, taken_today: _td, photo_url: _p, ...rest } = med;
    const old = current.find((m) => sameMedication(m, med));
    if (!old) return rest;
    return {
      ...rest,
      ...(old.photo_url ? { photo_url: old.photo_url } : {}),
      ...(old.taken_times ? { taken_times: old.taken_times } : {}),
      ...(old.last_taken_at ? { last_taken_at: old.last_taken_at } : {}),
      ...(old.taken_today !== undefined ? { taken_today: old.taken_today } : {}),
    };
  });
  if (!base) return merged;
  const addedMeanwhile = current.filter((c) => !inBase(c) && !incoming.some((m) => sameMedication(m, c)));
  return [...merged, ...addedMeanwhile];
}

/** 報平安的新設定：換時間時暫停要留著，關掉就一起清掉（和長輩自己改的規則一樣） */
export function nextCheckinSetting(prevRaw: unknown, value: { on: boolean; deadline: CheckinDeadline }) {
  const pause = value.on ? checkinSetting(prevRaw).pause_until : undefined;
  return { on: value.on, deadline: value.deadline, ...(pause ? { pause_until: pause } : {}) };
}

/** 家人改完 → 告訴長輩 */
export function familySetupPush(opts: { familyName: string; parts: SetupPart[] }): { title: string; body: string } {
  const who = opts.familyName.trim() || "家人";
  const what = opts.parts.map((p) => SETUP_PARTS[p]).join("、") || "設定";
  return {
    title: `${who}幫你設定了${what}`,
    body: "打開暖暖就看得到。有不對的地方，可以自己改，或請家人再改一次。",
  };
}

/** 家人請長輩打開「幫我設定」 */
export function familySetupRequestPush(opts: { familyName: string }): { title: string; body: string } {
  const who = opts.familyName.trim() || "家人";
  return {
    title: `${who}想幫你設定暖暖`,
    body: `像是${SETUP_PERMISSION_HINT}。願意的話，點這則通知，按「讓${who}幫我設定」。`,
  };
}
