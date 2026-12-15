"use client";

import { useAuth } from "@/hooks/use-auth";
import { useDisplaySettings } from "@/hooks/use-display-settings";

/**
 * 字級（超大）和高對比只在 App 主畫面（page.tsx）套用；/faq 是另一個頁面，
 * 登入的人從「我的 → 常見問題」過來時要照樣用自己的設定，不然最需要大字的人反而看到小字。
 */
export function FaqDisplaySettings() {
  const { profile } = useAuth();
  useDisplaySettings(profile);
  return null;
}
