// ────────────────────────────────────────────────
// 家人幫忙設定（只在 API route 用；service role）
// 每個 /api/family/setup/[elderId]/… 都先過 loadSetupAccess：
//   登入 → 我是這位長輩「已接受」的家人 → 長輩對我打開了「幫我設定」（permissions.setup）
// 規則見 family-setup.ts
// ────────────────────────────────────────────────

import { NextResponse } from "next/server";
import { createSupabaseServer, createSupabaseAdmin } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push/send";
import { canFamilySetup, familySetupPush, type SetupPart } from "@/lib/family-setup";

type Admin = ReturnType<typeof createSupabaseAdmin>;

const UUID = /^[0-9a-f-]{36}$/i;

export interface SetupAccess {
  admin: Admin;
  /** 家人（登入的人） */
  userId: string;
  elderId: string;
  /** 長輩邀請時幫這位家人取的稱呼（推播給長輩用，長輩認得） */
  familyName: string;
  canSetup: boolean;
}

/**
 * 確認登入的人是這位長輩已接受的家人；needSetup＝還要長輩打開「幫我設定」
 * 不是家人一律 404（不透露這個 id 是不是一位使用者）；是家人但沒打開 → 403 + needPermission
 */
export async function loadSetupAccess(
  elderId: string,
  opts: { needSetup?: boolean } = {}
): Promise<{ ok: true; access: SetupAccess } | { ok: false; res: NextResponse }> {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, res: NextResponse.json({ error: "未登入" }, { status: 401 }) };
  const notFound = { ok: false as const, res: NextResponse.json({ error: "找不到這位長輩" }, { status: 404 }) };
  if (!UUID.test(elderId) || elderId === user.id) return notFound;

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("family_links")
    .select("family_name, permissions")
    .eq("owner_id", elderId)
    .eq("family_user_id", user.id)
    .eq("status", "accepted")
    .limit(1);
  if (error) {
    console.error("[family-setup] link read:", error);
    return { ok: false, res: NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }) };
  }
  const link = (data ?? [])[0] as { family_name: string | null; permissions: Record<string, unknown> | null } | undefined;
  if (!link) return notFound;
  const canSetup = canFamilySetup(link.permissions);
  if (opts.needSetup !== false && !canSetup) {
    return {
      ok: false,
      res: NextResponse.json({ error: "長輩還沒讓你幫忙設定", needPermission: true }, { status: 403 }),
    };
  }
  return { ok: true, access: { admin, userId: user.id, elderId, familyName: link.family_name ?? "", canSetup } };
}

/** 家人改完 → 推播告訴長輩（失敗只記 log，不影響已經存好的資料） */
export async function notifyElderOfSetup(access: SetupAccess, parts: SetupPart[]): Promise<void> {
  if (parts.length === 0) return;
  const msg = familySetupPush({ familyName: access.familyName, parts });
  await sendPushToUser(access.elderId, { ...msg, url: "/", tag: `family-setup-${access.elderId}` })
    .catch((e) => console.warn("[family-setup] push failed:", e));
}
