// ────────────────────────────────────────────────
// 裝置權杖（只在 API route 用；service role）。規則見 device-token.ts 和 supabase/add-device-tokens.sql
// ────────────────────────────────────────────────

import { NextResponse } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  DEVICE_TOKENS_MAX_ACTIVE,
  bearerDeviceToken,
  deviceTokenActive,
  generateDeviceToken,
  hashDeviceToken,
  shouldTouch,
  type DeviceKind,
} from "@/lib/device-token";

type Admin = ReturnType<typeof createSupabaseAdmin>;

export interface DeviceTokenRow {
  id: string;
  user_id: string;
  kind: DeviceKind;
  label: string;
  created_at: string;
  last_used_at: string;
  revoked_at: string | null;
}

export interface LinkedDevice {
  id: string;
  kind: DeviceKind;
  label: string;
  createdAt: string;
  lastUsedAt: string;
}

const COLUMNS = "id, user_id, kind, label, created_at, last_used_at, revoked_at";

export function missingDeviceTable(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /device_tokens|schema cache/i.test(error.message ?? ""));
}

export const NOT_READY = () =>
  NextResponse.json({ error: "這個功能還在準備中（請管理員執行 add-device-tokens.sql）" }, { status: 503 });

/** 發一個新權杖（明碼只在這裡出現一次）；超過上限就把最舊的撤銷 */
export async function issueDeviceToken(
  admin: Admin,
  userId: string,
  kind: DeviceKind,
  label: string,
  now = new Date()
): Promise<{ token: string; id: string }> {
  const token = generateDeviceToken();
  const { data, error } = await admin
    .from("device_tokens")
    .insert({ user_id: userId, token_hash: hashDeviceToken(token), kind, label, created_at: now.toISOString(), last_used_at: now.toISOString() })
    .select("id")
    .single();
  if (error) throw Object.assign(new Error(`issue device token failed: ${error.message}`), { cause: error });

  // 超過上限：最舊的幾個撤銷（只動自己的）
  const { data: active } = await admin
    .from("device_tokens")
    .select("id")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  const extra = ((active ?? []) as { id: string }[]).slice(DEVICE_TOKENS_MAX_ACTIVE).map((r) => r.id);
  if (extra.length) {
    await admin.from("device_tokens").update({ revoked_at: now.toISOString() }).eq("user_id", userId).in("id", extra);
  }
  return { token, id: (data as { id: string }).id };
}

/** 「我的 → 已連結的裝置」：還能用的（沒撤銷、90 天內用過） */
export async function listDeviceTokens(admin: Admin, userId: string, now = new Date()): Promise<LinkedDevice[]> {
  const { data, error } = await admin
    .from("device_tokens")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("last_used_at", { ascending: false })
    .limit(50);
  if (error) throw Object.assign(new Error(`list device tokens failed: ${error.message}`), { cause: error });
  return ((data ?? []) as DeviceTokenRow[])
    .filter((r) => deviceTokenActive(r, now))
    .map((r) => ({ id: r.id, kind: r.kind, label: r.label, createdAt: r.created_at, lastUsedAt: r.last_used_at }));
}

/** 撤銷自己的某一個；回傳有沒有真的撤銷到 */
export async function revokeDeviceToken(admin: Admin, userId: string, id: string, now = new Date()): Promise<boolean> {
  const { data, error } = await admin
    .from("device_tokens")
    .update({ revoked_at: now.toISOString() })
    .eq("user_id", userId)
    .eq("id", id)
    .is("revoked_at", null)
    .select("id");
  if (error) throw Object.assign(new Error(`revoke device token failed: ${error.message}`), { cause: error });
  return (data ?? []).length > 0;
}

export type DeviceAuth = { userId: string; tokenId: string; kind: DeviceKind };

/**
 * 小工具／Siri 的請求：Authorization: Bearer nd1_… → 誰。
 * 撤銷了、90 天沒用、格式不對都回 401（App 收到 401 就把權杖清掉，等下次打開 App 重新連結）。
 */
export async function authenticateDevice(
  admin: Admin,
  authorization: string | null,
  now = new Date()
): Promise<{ ok: true; auth: DeviceAuth } | { ok: false; response: NextResponse }> {
  const token = bearerDeviceToken(authorization);
  if (!token) return { ok: false, response: NextResponse.json({ error: "請打開暖暖 App 重新連結" }, { status: 401 }) };
  const { data, error } = await admin
    .from("device_tokens")
    .select(COLUMNS)
    .eq("token_hash", hashDeviceToken(token))
    .maybeSingle();
  if (error) {
    if (missingDeviceTable(error)) return { ok: false, response: NOT_READY() };
    console.error("[device] auth:", error);
    return { ok: false, response: NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }) };
  }
  const row = data as DeviceTokenRow | null;
  if (!row || !deviceTokenActive(row, now)) {
    return { ok: false, response: NextResponse.json({ error: "請打開暖暖 App 重新連結" }, { status: 401 }) };
  }
  if (shouldTouch(row.last_used_at, now)) {
    // 不擋請求：更新失敗只是下次再更新
    await admin.from("device_tokens").update({ last_used_at: now.toISOString() }).eq("id", row.id).is("revoked_at", null);
  }
  return { ok: true, auth: { userId: row.user_id, tokenId: row.id, kind: row.kind } };
}
