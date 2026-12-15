/**
 * 刪除帳號：共用的規則（純函式，有測試）。伺服器的步驟在 account-deletion-server.ts。
 *
 * App Store 5.1.1(v)：有帳號的 App 要讓使用者在 App 裡自己刪除帳號，不能只給 Email 申請。
 */

/** 要打這兩個字才刪 */
export const DELETE_ACCOUNT_CONFIRM_WORD = "刪除";

/**
 * 每個人的檔案放在 `{user id}/…` 底下的 bucket。
 * study-tour-photos 是 `{tour}/{user}/…`，另外照資料表的 path 刪。
 */
export const USER_PREFIX_BUCKETS = [
  "meal-photos",
  "user-uploads",
  "travel-videos",
  "life-stories",
  "story-audio",
  "business-cards",
  // 家人語音留言放在 {長輩}/…：長輩刪帳號就整個資料夾刪掉（家人刪帳號另外照資料表刪）
  "family-voice",
] as const;

/** 一個 bucket 最多刪幾個檔案（避免一次跑太久；剩下的檔案帳號刪了也沒人讀得到路徑） */
export const MAX_FILES_PER_BUCKET = 5000;
/** 資料夾最多往下找幾層（目前最深是 travel-videos/{user}/{video}/comments/{id}.m4a） */
export const MAX_FOLDER_DEPTH = 5;

export function isDeleteConfirmed(word: unknown): boolean {
  return typeof word === "string" && word.trim() === DELETE_ACCOUNT_CONFIRM_WORD;
}

/** Storage list() 回來的一筆：id 是 null 的是資料夾 */
export interface StorageEntry {
  name: string;
  id: string | null;
}

/** 某個資料夾底下，哪些是檔案、哪些要再往下找 */
export function splitEntries(prefix: string, entries: StorageEntry[]): { files: string[]; folders: string[] } {
  const files: string[] = [];
  const folders: string[] = [];
  for (const e of entries) {
    if (!e.name || e.name === "." || e.name === ".." || e.name.includes("/")) continue;
    const path = `${prefix}/${e.name}`;
    if (e.id === null) folders.push(path);
    else files.push(path);
  }
  return { files, folders };
}

/** 只刪這個人自己資料夾裡的檔案：路徑一定要是 `{userId}/…` */
export function ownsPath(userId: string, path: string): boolean {
  return Boolean(userId) && path.startsWith(`${userId}/`) && !path.split("/").includes("..");
}

/** Stripe 訂閱：這些狀態還會扣款或之後會扣，要先停掉 */
export const CANCELLABLE_SUBSCRIPTION_STATUSES = ["active", "trialing", "past_due", "unpaid", "incomplete", "paused"];
