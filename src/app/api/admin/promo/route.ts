// ────────────────────────────────────────────────
// 管理員：兌換碼活動
// GET                         → { campaigns: [{ …, issued, redeemed }] }
// GET ?campaign=<id>&format=csv → 那個活動的碼（CSV：兌換碼、兌換連結、已兌換），交給合作的組織
// POST { name, tier, days, count, redeemUntil, note } → { campaign }：建活動＋一次產生 count 組碼
// PATCH { id, disabled }      → 停用／重新開放（已經兌換的照樣有效）
// ────────────────────────────────────────────────
import { randomInt } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { publicAppOrigin } from "@/lib/study-tours";
import { CampaignInputError, generatePromoCodes, normalizeCampaignInput, promoCodesCsv, taipeiDayEndIso } from "@/lib/promo-codes";

type PgError = { code?: string; message?: string } | null;
const missing = (e: PgError) => Boolean(e && (e.code === "42P01" || e.code === "PGRST205"));
const notReady = () => NextResponse.json({ error: "還沒跑 add-promo-codes.sql" }, { status: 503 });

interface CampaignRow {
  id: string;
  name: string;
  tier: string;
  days: number;
  redeem_until: string | null;
  note: string;
  disabled: boolean;
  created_at: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 一個活動的碼（分頁讀完：Supabase 一次最多回 1000 筆） */
async function loadCodes(admin: ReturnType<typeof createSupabaseAdmin>, campaignId: string) {
  const rows: { code: string; redeemed_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("promo_codes").select("code, redeemed_at").eq("campaign_id", campaignId).order("created_at").order("code").range(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as typeof rows));
    if ((data ?? []).length < 1000) break;
  }
  return rows;
}

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "權限不足" }, { status: 403 });
  const admin = createSupabaseAdmin();
  const campaignId = req.nextUrl.searchParams.get("campaign");

  if (campaignId) {
    if (!UUID.test(campaignId)) return NextResponse.json({ error: "找不到活動" }, { status: 404 });
    const { data: c } = await admin.from("promo_campaigns").select("name").eq("id", campaignId).maybeSingle();
    if (!c) return NextResponse.json({ error: "找不到活動" }, { status: 404 });
    try {
      const rows = await loadCodes(admin, campaignId);
      const csv = promoCodesCsv(rows, publicAppOrigin(process.env.NEXT_PUBLIC_APP_URL, req.nextUrl.origin));
      const name = `兌換碼-${(c as { name: string }).name}`.replace(/[\\/:*?"<>|]/g, " ");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="promo-codes.csv"; filename*=UTF-8''${encodeURIComponent(name)}.csv`,
          "Cache-Control": "no-store",
        },
      });
    } catch (e) {
      console.error("[admin/promo] csv:", e);
      return NextResponse.json({ error: "讀不到兌換碼" }, { status: 500 });
    }
  }

  const { data, error } = await admin.from("promo_campaigns").select("*").order("created_at", { ascending: false });
  if (error) {
    if (missing(error)) return notReady();
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const campaigns = (data ?? []) as CampaignRow[];
  // 每個活動發了幾組、用了幾組（數量用 count，不把碼全部讀出來）
  const counted = await Promise.all(
    campaigns.map(async (c) => {
      const [issued, redeemed] = await Promise.all([
        admin.from("promo_codes").select("code", { count: "exact", head: true }).eq("campaign_id", c.id),
        // 用過＝redeemed_at 有值（兌換的人刪帳號後 redeemed_by 會變 null）
        admin.from("promo_codes").select("code", { count: "exact", head: true }).eq("campaign_id", c.id).not("redeemed_at", "is", null),
      ]);
      return { ...c, issued: issued.count ?? 0, redeemed: redeemed.count ?? 0 };
    })
  );
  return NextResponse.json({ campaigns: counted });
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "權限不足" }, { status: 403 });
  let input;
  try {
    input = normalizeCampaignInput(await req.json().catch(() => null));
  } catch (e) {
    if (e instanceof CampaignInputError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  const admin = createSupabaseAdmin();
  const { data: campaign, error } = await admin
    .from("promo_campaigns")
    .insert({ name: input.name, tier: input.tier, days: input.days, note: input.note, redeem_until: input.redeemUntil ? taipeiDayEndIso(input.redeemUntil) : null })
    .select("*")
    .single();
  if (error || !campaign) {
    if (missing(error)) return notReady();
    return NextResponse.json({ error: error?.message ?? "建立失敗" }, { status: 500 });
  }
  // 產生碼：撞到別的活動已經有的碼就略過，再補產生，直到數量夠（最多試 5 輪）
  let made = 0;
  for (let round = 0; round < 5 && made < input.count; round++) {
    const codes = generatePromoCodes(input.count - made, randomInt);
    for (let i = 0; i < codes.length; i += 500) {
      const { data: inserted, error: insErr } = await admin
        .from("promo_codes")
        .upsert(codes.slice(i, i + 500).map((code) => ({ code, campaign_id: (campaign as CampaignRow).id })), { onConflict: "code", ignoreDuplicates: true })
        .select("code");
      if (insErr) {
        console.error("[admin/promo] insert codes:", insErr.message);
        return NextResponse.json({ error: "碼沒有全部產生，請到活動列表看數量", campaign }, { status: 500 });
      }
      made += (inserted ?? []).length;
    }
  }
  return NextResponse.json({ campaign: { ...(campaign as CampaignRow), issued: made, redeemed: 0 } });
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "權限不足" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { id?: unknown; disabled?: unknown } | null;
  if (typeof body?.id !== "string" || !UUID.test(body.id) || typeof body.disabled !== "boolean") {
    return NextResponse.json({ error: "格式不對" }, { status: 400 });
  }
  const { error } = await createSupabaseAdmin().from("promo_campaigns").update({ disabled: body.disabled }).eq("id", body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
