/**
 * 手錶健康事件通知家人（瀏覽器端）：叫 iPhone 原生（AppleHealth 外掛的 *Events 方法，ios/App/App/HealthEvents.swift）
 * 開始／停止從「健康」讀跌倒、心跳太快／太慢、心律不規則。規則與文字在 watch-health-events.ts。
 *
 * - 要讀：這支 iPhone 連了 Apple 健康，而且至少一位家人的 permissions.watch 打開、健康警示沒關。
 * - 第一次打開（連 Apple 健康後問一次的卡片、或在「家人共享」打開開關）才跟「健康」要權限：會跳授權畫面。
 *   之後打開 App 自動對齊（useWatchEventsSync）時只在問過權限的手機上動，不會無故跳畫面。
 * - 登出、取消連接 Apple 健康、家人全部關掉 → 停掉。
 * 網頁版、Android、還沒有這些方法的舊版 iPhone App：什麼都不做。
 */
import { useEffect } from "react";
import { registerPlugin } from "@capacitor/core";
import { api, type FamilyLink } from "@/lib/api-client";
import { hasAppleHealth, isAppleHealthConnected } from "@/lib/apple-health-client";

interface EventsStatus {
  enabled: boolean;
  asked: boolean;
  linked: boolean;
  userId?: string;
  lastSentAt?: string;
}

interface AppleHealthEventsPlugin {
  eventsStatus(): Promise<EventsStatus>;
  enableEvents(options: { userId: string }): Promise<{ enabled: boolean; linked: boolean }>;
  disableEvents(): Promise<void>;
  checkEventsNow(): Promise<{ enabled: boolean }>;
}

const AppleHealthEvents = registerPlugin<AppleHealthEventsPlugin>("AppleHealth");

/** 改了家人的開關（「家人共享」、問一次的卡片）→ 發這個事件，useWatchEventsSync 重新對齊 */
export const FAMILY_PERMISSIONS_CHANGED_EVENT = "nuannuan:family-permissions-changed";

/** 有沒有家人會收到：已連結、watch 打開、健康警示沒關 */
export function anyWatchRecipient(links: FamilyLink[]): boolean {
  return links.some((l) => l.status === "accepted" && !!l.family_user_id && l.permissions?.watch === true && l.permissions?.alerts !== false);
}

/** 這支手機的 App 有沒有這個功能（舊版沒有 *Events 方法 → 拒絕） */
export async function watchEventsStatus(): Promise<EventsStatus | null> {
  if (!hasAppleHealth()) return null;
  try {
    return await AppleHealthEvents.eventsStatus();
  } catch {
    return null;
  }
}

/** 打開（第一次會跳「健康」的授權畫面）。linked = false 表示這支 iPhone 的裝置連結被取消了，事件送不上去 */
export async function enableWatchEvents(userId: string): Promise<{ linked: boolean } | null> {
  if (!(await watchEventsStatus())) return null;
  const r = await AppleHealthEvents.enableEvents({ userId });
  return { linked: r.linked };
}

export async function disableWatchEvents(): Promise<void> {
  const s = await watchEventsStatus();
  if (!s?.enabled) return;
  await AppleHealthEvents.disableEvents().catch(() => undefined);
}

let aligning: Promise<void> | null = null;

/**
 * 讓這支手機跟家人的開關一致。askIfNeeded = true（使用者剛剛自己打開）時可以跳授權畫面；
 * 自動對齊時只在問過權限的手機上打開。
 */
export function alignWatchEvents(userId: string, opts: { askIfNeeded?: boolean; links?: FamilyLink[] } = {}): Promise<void> {
  if (!hasAppleHealth()) return Promise.resolve();
  aligning ??= (async () => {
    try {
      const status = await watchEventsStatus();
      if (!status) return;
      const connected = isAppleHealthConnected(userId);
      const links = connected ? opts.links ?? (await api.listFamily()).family : [];
      const want = connected && anyWatchRecipient(links);
      if (want) {
        if (status.enabled && status.userId === userId) {
          // 補送鎖著時讀不到的
          await AppleHealthEvents.checkEventsNow().catch(() => undefined);
        } else if (status.asked || opts.askIfNeeded) {
          await AppleHealthEvents.enableEvents({ userId });
        }
      } else if (status.enabled) {
        await AppleHealthEvents.disableEvents();
      }
    } catch (e) {
      console.warn("[watch-events] align failed:", e);
    } finally {
      aligning = null;
    }
  })();
  return aligning;
}

/** page.tsx 用：登入後、回到前景、改了家人開關時對齊一次 */
export function useWatchEventsSync(userId: string | null | undefined): void {
  useEffect(() => {
    if (!userId || !hasAppleHealth()) return;
    void alignWatchEvents(userId);
    const onVisible = () => {
      if (document.visibilityState === "visible") void alignWatchEvents(userId);
    };
    const onChanged = () => void alignWatchEvents(userId, { askIfNeeded: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(FAMILY_PERMISSIONS_CHANGED_EVENT, onChanged);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(FAMILY_PERMISSIONS_CHANGED_EVENT, onChanged);
    };
  }, [userId]);
}
