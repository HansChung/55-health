// iPhone App 的 Apple 推播 token：GET 伺服器有沒有設好、POST 存（綁到現在登入的人）、DELETE 不再送到這台
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdmin, createSupabaseServer } from "@/lib/supabase/server";
import { isApnsConfigured, isApnsToken } from "@/lib/push/apns";

const TokenSchema = z.object({
  token: z.string().trim().toLowerCase().refine(isApnsToken, "token 格式不對"),
});

function missingTable(error: { code?: string; message?: string }): boolean {
  return error.code === "42P01" || error.code === "PGRST205" || /native_push_tokens|schema cache/i.test(error.message ?? "");
}

export async function GET() {
  return NextResponse.json({ configured: isApnsConfigured() });
}

export async function POST(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  let body: z.infer<typeof TokenSchema>;
  try {
    body = TokenSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }

  // 用 service role：同一支手機換人登入時，這台的 token 改綁到現在登入的人（跟網頁推播一樣）。
  // environment 不動：送成功過的環境留著，換人用同一支手機也一樣
  const { error } = await createSupabaseAdmin()
    .from("native_push_tokens")
    .upsert(
      { user_id: user.id, token: body.token, platform: "ios", updated_at: new Date().toISOString() },
      { onConflict: "token" }
    );
  if (error) {
    console.error("[api] native push register:", error);
    if (missingTable(error)) {
      return NextResponse.json({ error: "通知功能還在準備中（請管理員執行 add-native-push-tokens.sql）" }, { status: 503 });
    }
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登入" }, { status: 401 });

  let body: z.infer<typeof TokenSchema>;
  try {
    body = TokenSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "送出的資料格式有誤" }, { status: 400 });
  }

  // 只刪自己那筆（表沒有開放給使用者的 policy，所以用 service role 加上 user_id 條件）
  const { error } = await createSupabaseAdmin()
    .from("native_push_tokens")
    .delete()
    .eq("user_id", user.id)
    .eq("token", body.token);
  if (error && !missingTable(error)) {
    console.error("[api] native push unregister:", error);
    return NextResponse.json({ error: "伺服器忙線中，請稍後再試" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
