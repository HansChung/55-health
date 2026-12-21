import type { createSupabaseAdmin } from "./supabase/server";
type Admin = ReturnType<typeof createSupabaseAdmin>;

export async function blockedPeers(admin: Admin, user: string): Promise<Set<string>> {
  const peers = new Set<string>();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await admin.from("comment_blocks").select("blocker,blocked")
      .or(`blocker.eq.${user},blocked.eq.${user}`).order("blocker").order("blocked").range(offset, offset + 499);
    if (error || !data) throw new Error("讀不到互動封鎖設定");
    for (const row of data) peers.add(row.blocker === user ? row.blocked : row.blocker);
    if (data.length < 500) return peers;
  }
}
