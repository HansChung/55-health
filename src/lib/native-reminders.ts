/**
 * iPhone App：吃藥提醒交給手機自己排（本機通知，見 medication-reminders.ts）。
 * 藥單或今天吃過的次數一變就整張重排；登出時全部清掉（共用手機不會響到別人的藥）。
 * 網頁版、Android、還沒有這個外掛的舊版 iPhone App：什麼都不做。
 */
import { useEffect } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { ProfileMedication } from "./api-client";
import { planMedicationReminders, type PlannedReminder } from "./medication-reminders";

interface NuanRemindersPlugin {
  /** 把這個人的吃藥提醒整張換掉（通知權限沒開就什麼都不排） */
  schedule(options: { userId: string; reminders: PlannedReminder[] }): Promise<{ scheduled: number; authorized: boolean }>;
  clear(): Promise<void>;
}

const NuanReminders = registerPlugin<NuanRemindersPlugin>("NuanReminders");

export function isNativeRemindersAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("NuanReminders");
  } catch {
    return false;
  }
}

export async function scheduleMedicationReminders(userId: string, medications: ProfileMedication[] | null | undefined): Promise<void> {
  if (!isNativeRemindersAvailable()) return;
  try {
    await NuanReminders.schedule({ userId, reminders: planMedicationReminders(medications) });
  } catch (e) {
    console.warn("[reminders] schedule failed:", e);
  }
}

/** 登出前：清掉這支手機上所有吃藥提醒 */
export async function clearMedicationReminders(): Promise<void> {
  if (!isNativeRemindersAvailable()) return;
  await NuanReminders.clear().catch(() => undefined);
}

/** page.tsx 用：藥單、今天吃過的次數變了 → 重排；App 回到前景也重排（過了午夜要排新的一天） */
export function useNativeMedicationReminders(userId: string | undefined, medications: ProfileMedication[] | null | undefined): void {
  const signature = JSON.stringify(
    (medications ?? []).map((m) => [m.name, m.added_at ?? null, m.reminder_enabled !== false, m.reminder_times ?? [], m.taken_times ?? null, m.dose ?? null])
  );
  useEffect(() => {
    if (!userId || !isNativeRemindersAvailable()) return;
    void scheduleMedicationReminders(userId, medications);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void scheduleMedicationReminders(userId, medications);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
    // signature 已經涵蓋 medications 裡會影響提醒的欄位
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, signature]);
}
