import { NextResponse } from "next/server";
import { getVapidPublicKey, isWebPushConfigured } from "@/lib/push/send";
import { isApnsConfigured } from "@/lib/push/apns";

/** 瀏覽器用 configured／publicKey（Web Push）；iPhone App 看 apns（原生推播） */
export async function GET() {
  const apns = isApnsConfigured();
  if (!isWebPushConfigured()) {
    return NextResponse.json(
      { configured: false, publicKey: null, apns },
      { status: 200 }
    );
  }
  return NextResponse.json({
    configured: true,
    publicKey: getVapidPublicKey(),
    apns,
  });
}
