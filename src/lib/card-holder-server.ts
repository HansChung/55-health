// ────────────────────────────────────────────────
// 名片夾（伺服器）：讀寫 business_card_saves
// 名片內容不存：清單和內容每次都看對方現在的名片（savedCardAvailable：還公開、連結沒換）
// 沒跑 add-business-card-saves.sql：丟 HolderTableMissing，API 回 503（App 就不顯示名片夾）
// ────────────────────────────────────────────────
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { cardTitle, isCardSlug } from "@/lib/business-card";
import { cardPhotoUrl, loadPublicCard } from "@/lib/business-card-server";
import { SAVED_CARDS_MAX, savedCardAvailable, type SavedCard, type SavedCardDetail } from "@/lib/card-holder";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export class HolderTableMissing extends Error {}

interface SaveRow {
  id: string;
  card_user_id: string;
  slug: string;
  saved_name: string;
  met_note: string;
  created_at: string;
}

interface OwnerRow {
  user_id: string;
  slug: string;
  display_name: string;
  nickname: string;
  intro: string;
  photo_path: string | null;
  is_public: boolean;
}

const SAVE_COLUMNS = "id, card_user_id, slug, saved_name, met_note, created_at";
const OWNER_COLUMNS = "user_id, slug, display_name, nickname, intro, photo_path, is_public";

type PgError = { code?: string; message?: string } | null;

/** 資料表不存在（42P01）或 PostgREST 找不到表（PGRST205） */
function isMissingTable(error: PgError): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205"));
}

function fail(what: string, error: PgError): never {
  if (isMissingTable(error)) throw new HolderTableMissing(error?.message ?? "");
  throw new Error(`${what} failed: ${error?.message}`);
}

function toSaved(admin: Admin, row: SaveRow, owner: OwnerRow | undefined): SavedCard {
  const available = savedCardAvailable(row, owner);
  return {
    id: row.id,
    available,
    name: available && owner ? cardTitle(owner) : row.saved_name || "一張名片",
    intro: available && owner ? owner.intro : "",
    photo_url: available && owner ? cardPhotoUrl(admin, owner.photo_path) : null,
    met_note: row.met_note,
    created_at: row.created_at,
  };
}

async function loadOwners(admin: Admin, userIds: string[]): Promise<Map<string, OwnerRow>> {
  if (userIds.length === 0) return new Map();
  const { data, error } = await admin.from("business_cards").select(OWNER_COLUMNS).in("user_id", userIds);
  if (error) throw new Error(`load saved card owners failed: ${error.message}`);
  return new Map(((data ?? []) as OwnerRow[]).map((o) => [o.user_id, o]));
}

/** 名片夾清單：新的在前面 */
export async function listSavedCards(admin: Admin, userId: string): Promise<SavedCard[]> {
  const { data, error } = await admin
    .from("business_card_saves")
    .select(SAVE_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(SAVED_CARDS_MAX);
  if (error) fail("list saved cards", error);
  const rows = (data ?? []) as SaveRow[];
  const owners = await loadOwners(admin, [...new Set(rows.map((r) => r.card_user_id))]);
  return rows.map((r) => toSaved(admin, r, owners.get(r.card_user_id)));
}

export type SaveCardResult =
  | { ok: true; saved: SavedCard; already: boolean }
  | { ok: false; reason: "not_found" | "own" | "full" };

/** 把一張公開的名片收進名片夾；收過了就更新成現在的連結（備註留著） */
export async function saveReceivedCard(admin: Admin, userId: string, slug: string): Promise<SaveCardResult> {
  if (!isCardSlug(slug)) return { ok: false, reason: "not_found" };
  const found = await admin.from("business_cards").select(OWNER_COLUMNS).eq("slug", slug).eq("is_public", true).maybeSingle();
  if (found.error) throw new Error(`find card to save failed: ${found.error.message}`);
  const owner = found.data as OwnerRow | null;
  if (!owner) return { ok: false, reason: "not_found" };
  if (owner.user_id === userId) return { ok: false, reason: "own" };

  const existing = await admin.from("business_card_saves").select("id").eq("user_id", userId).eq("card_user_id", owner.user_id).maybeSingle();
  if (existing.error) fail("check saved card", existing.error);
  const already = Boolean(existing.data);
  if (!already) {
    const { count, error } = await admin.from("business_card_saves").select("id", { count: "exact", head: true }).eq("user_id", userId);
    if (error) fail("count saved cards", error);
    if ((count ?? 0) >= SAVED_CARDS_MAX) return { ok: false, reason: "full" };
  }

  // 沒帶 met_note：第一次收是空的，再收一次不會蓋掉自己寫的備註
  const { data, error } = await admin
    .from("business_card_saves")
    .upsert(
      { user_id: userId, card_user_id: owner.user_id, slug: owner.slug, saved_name: cardTitle(owner), updated_at: new Date().toISOString() },
      { onConflict: "user_id,card_user_id" },
    )
    .select(SAVE_COLUMNS)
    .single();
  if (error || !data) fail("save card", error);
  return { ok: true, saved: toSaved(admin, data as SaveRow, owner), already };
}

async function loadRow(admin: Admin, userId: string, id: string): Promise<SaveRow | null> {
  const { data, error } = await admin.from("business_card_saves").select(SAVE_COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) fail("load saved card", error);
  return (data as SaveRow | null) ?? null;
}

/** 打開名片夾裡的一張：對方還給看才帶名片內容 */
export async function loadSavedCard(admin: Admin, userId: string, id: string): Promise<SavedCardDetail | null> {
  const row = await loadRow(admin, userId, id);
  if (!row) return null;
  const owner = (await loadOwners(admin, [row.card_user_id])).get(row.card_user_id);
  const saved = toSaved(admin, row, owner);
  return { ...saved, card: saved.available ? await loadPublicCard(row.slug) : null };
}

/** 改備註；不是自己的那一筆回 null */
export async function updateSavedNote(admin: Admin, userId: string, id: string, metNote: string): Promise<SavedCard | null> {
  const { data, error } = await admin
    .from("business_card_saves")
    .update({ met_note: metNote, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select(SAVE_COLUMNS)
    .maybeSingle();
  if (error) fail("update saved card note", error);
  const row = data as SaveRow | null;
  if (!row) return null;
  const owner = (await loadOwners(admin, [row.card_user_id])).get(row.card_user_id);
  return toSaved(admin, row, owner);
}

/** 從名片夾拿掉；有拿掉回 true */
export async function deleteSavedCard(admin: Admin, userId: string, id: string): Promise<boolean> {
  const { data, error } = await admin.from("business_card_saves").delete().eq("id", id).eq("user_id", userId).select("id");
  if (error) fail("delete saved card", error);
  return (data ?? []).length > 0;
}
