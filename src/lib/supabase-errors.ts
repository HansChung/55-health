// ────────────────────────────────────────────────
// Supabase／PostgREST 錯誤分類（純函式，可測）
// 只有「資料表真的不存在」才該回「請先執行 SQL」；
// 其他錯誤（例如 check constraint 23514）訊息裡也常帶表名，不能用 includes(表名) 判斷。
// ────────────────────────────────────────────────

export type DbError = { code?: string | null; message?: string | null } | null | undefined;

/**
 * 資料表不存在：Postgres 42P01、PostgREST PGRST205，
 * 或訊息是 "Could not find the table 'public.<table>' in the schema cache"
 * ／ 'relation "public.<table>" does not exist'（舊版 PostgREST 沒給 code 時）。
 */
export function isMissingTable(error: DbError, table?: string): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const msg = error.message ?? "";
  const name = table ? escapeRegExp(table) : "[\\w.]+";
  return (
    new RegExp(`Could not find the table '(?:public\\.)?${name}'`, "i").test(msg) ||
    new RegExp(`relation "(?:public\\.)?${name}" does not exist`, "i").test(msg)
  );
}

/** Postgres check constraint 違反（23514） */
export function isCheckViolation(error: DbError): boolean {
  return Boolean(error && error.code === "23514");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
