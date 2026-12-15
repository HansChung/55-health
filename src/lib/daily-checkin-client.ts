import { api, type NotificationSettings, type ProfileData } from "@/lib/api-client";
import { enableWebPush, isWebPushSupported, pushPermissionDenied } from "@/lib/push/client";
import { checkinSetting, type DailyCheckinSetting } from "@/lib/daily-checkin";

/**
 * 存平安打卡的設定。要開的話順便試著打開這台裝置的推播（到時間提醒自己用）；
 * 不允許也照樣存：通知家人不需要長輩這邊收得到推播。
 * notification_settings 是整包覆蓋 → 先讀再合併
 */
export async function saveDailyCheckin(value: DailyCheckinSetting): Promise<{ profile: ProfileData; pushOk: boolean }> {
  let pushOk = true;
  if (value.on) {
    try {
      if (!isWebPushSupported() || pushPermissionDenied()) pushOk = false;
      // 已經訂閱過也再送一次：換帳號登入、伺服器那筆被刪掉時，訂閱才會記在現在這個人身上
      else await enableWebPush();
    } catch (e) {
      console.warn("[checkin] push not enabled:", e);
      pushOk = false;
    }
  }
  const { profile } = await api.getProfile();
  // 換時間的時候暫停要留著（不然出門中改個時間，家人就收到「沒報平安」）；關掉就一起清掉
  const pause = value.on ? checkinSetting(profile.notification_settings?.daily_checkin).pause_until : undefined;
  const ns: NotificationSettings = {
    ...(profile.notification_settings ?? {}),
    daily_checkin: { on: value.on, deadline: value.deadline, ...(pause ? { pause_until: pause } : {}) },
  };
  if (value.on && pushOk) ns.web_push = { on: true };
  const { profile: updated } = await api.updateProfile({ notification_settings: ns });
  return { profile: updated, pushOk };
}

/** 暫停報平安到 until（null＝恢復）；伺服器會告訴家人。回最新的個人資料 */
export async function pauseDailyCheckin(until: string | null): Promise<ProfileData> {
  await api.checkinPause(until);
  const { profile } = await api.getProfile();
  return profile;
}
