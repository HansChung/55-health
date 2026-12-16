// ────────────────────────────────────────────────
// 用藥清單的單一動作（只在 API route 用）：讀最新的清單再改，只有在這段時間沒人改過（updated_at 沒變）才寫回；
// 被搶先就重讀再做一次。同時按兩個「已吃」、兩支手機（或小工具＋App）同時按，兩次都會留下來，不會互相蓋掉。
// App 裡（/api/profile/medications，用登入者自己的 client）和小工具／Siri（/api/device/medications/take，
// service role＋user_id 條件）都走這裡，規則只有一份。
// ────────────────────────────────────────────────

import type { SupabaseClient } from "@supabase/supabase-js";
import { markDoseTaken, sameMedication } from "@/lib/medication-utils";
import type { ProfileMedication } from "@/lib/api-client";

export type MedicationAction =
  | { action: "take"; name: string; added_at?: string; time?: string }
  | { action: "add"; medications: ProfileMedication[] };

export type MedicationActionResult =
  | { ok: true; profile: Record<string, unknown> }
  | { ok: false; status: 404 | 409 | 500; error: string };

export async function applyMedicationAction(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: SupabaseClient<any, any, any>,
  userId: string,
  body: MedicationAction,
  now: () => Date = () => new Date()
): Promise<MedicationActionResult> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: current, error: readErr } = await client
      .from("profiles").select("medications, updated_at").eq("id", userId).single();
    if (readErr) {
      console.error("[medications] read:", readErr);
      return { ok: false, status: 500, error: "伺服器忙線中，請稍後再試" };
    }
    const meds = (Array.isArray(current?.medications) ? current.medications : []) as ProfileMedication[];

    let next: ProfileMedication[];
    if (body.action === "take") {
      const target = { name: body.name, added_at: body.added_at };
      if (!meds.some((m) => sameMedication(m, target))) {
        return { ok: false, status: 404, error: "找不到這個藥，可能已經從清單刪掉了" };
      }
      const at = now();
      next = meds.map((m) => (sameMedication(m, target) ? markDoseTaken(m, body.time ?? null, at) : m));
    } else {
      next = [...meds, ...body.medications].slice(0, 50);
    }

    const prev = (current?.updated_at as string | null) ?? null;
    // 新的 updated_at 一定要比舊的晚（時鐘差一點也不會寫出一樣的值）
    const stamp = new Date(Math.max(Date.now(), prev ? new Date(prev).getTime() + 1 : 0)).toISOString();
    const update = client
      .from("profiles")
      .update({ medications: next, updated_at: stamp })
      .eq("id", userId);
    const { data, error } = await (prev === null ? update.is("updated_at", null) : update.eq("updated_at", prev))
      .select()
      .maybeSingle();
    if (error) {
      console.error("[medications] update:", error);
      return { ok: false, status: 500, error: "伺服器忙線中，請稍後再試" };
    }
    if (data) return { ok: true, profile: data as Record<string, unknown> };
  }
  return { ok: false, status: 409, error: "現在有點忙，請再按一次" };
}
