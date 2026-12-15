import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PARTNER_DEALS_MAX, sortDeals } from "@/lib/partner-deals";

// 在地好康：好康頁列全部（最多 PARTNER_DEALS_MAX 則），首頁從裡面挑一則推薦（dailyHighlight）

export async function GET() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ campaigns: [] });

  const { data: profile } = await supabase
    .from("profiles")
    .select("chronic_conditions")
    .eq("id", user.id)
    .single();

  const tags = profile?.chronic_conditions ?? [];
  const { data, error } = await supabase
    .from("partner_campaigns")
    .select("id, title, description, partner_name, cta_label, cta_url, image_url, tags, disclaimer")
    .eq("active", true)
    .lte("starts_at", new Date().toISOString())
    .or(`ends_at.is.null,ends_at.gte.${new Date().toISOString()}`)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(PARTNER_DEALS_MAX);

  if (error) { console.error("[api] DB error:", error); return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 }); }

  return NextResponse.json({ campaigns: sortDeals(data ?? [], tags) });
}
