"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Subpage } from "@/lib/types";
import { useAuth } from "@/hooks/use-auth";
import { tierLabel } from "@/lib/feature-gates";
import { promoUntilLabel } from "@/lib/promo-codes";
import { lineAutoLoginLeavesThisBrowser, lineStartPath, placeholderLoginLabel } from "@/lib/line-login";
import { nativeAppleLogin, nativeLineLogin, useHasNativeAuth, type NativeLoginResult } from "@/lib/native-auth";
import { useIsIosApp, usePaymentsHidden } from "@/lib/native-app";
import { isAppleHealthConnected, useHasAppleHealth } from "@/lib/apple-health-client";
import { openAiConsentManager, useAiConsentState } from "@/lib/ai-consent-client";
import { DeleteAccountSheet } from "@/components/delete-account-sheet";
import { api, type LinkedDevice } from "@/lib/api-client";
import {
  deviceLinkTurnedOff,
  forgetThisDevice,
  forgetThisWatch,
  isDeviceLinkAvailable,
  syncDeviceLink,
  syncWatchLink,
  thisDeviceTokenId,
  watchLinkTurnedOff,
  watchState,
  type WatchState,
} from "@/lib/device-link";
import { LineOfficialCard } from "@/components/line-official-card";

interface ProfileScreenProps {
  onSubpage: (page: Subpage) => void;
  /** 現在的方案（含兌換碼換來的）；沒給就用個人資料上的付費方案 */
  tier?: "free" | "basic" | "pro";
  /** 兌換碼換來的方案到哪天 */
  promoUntil?: string | null;
  onRedeem?: () => void;
  onOnboarding: () => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: "24px 24px 0" }}>
      <div style={{ fontSize: "var(--fs-sm)", fontWeight: 700, color: "var(--ink-2)", marginBottom: 10, padding: "0 4px", letterSpacing: "0.5px" }}>
        {title}
      </div>
      <div style={{
        background: "var(--surface)",
        borderRadius: "var(--r-lg)",
        border: "1px solid var(--line)",
        overflow: "hidden",
        boxShadow: "var(--shadow-sm)",
      }}>
        {children}
      </div>
    </div>
  );
}

function Row({ icon, iconColor, label, value, arrow, onClick }: {
  icon: string; iconColor: string; label: string; value: string; arrow?: boolean; onClick?: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      width: "100%", textAlign: "left",
      padding: "16px 18px",
      display: "flex", alignItems: "center", gap: 14,
      borderBottom: "1px solid var(--line)",
      background: "transparent",
    }}>
      <div style={{
        width: 44, height: 44, borderRadius: 12,
        background: iconColor + "22",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0,
      }}>
        <Icon name={icon} size={24} color={iconColor} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "var(--fs-base)", fontWeight: 600 }}>{label}</div>
        {value && <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", marginTop: 2 }}>{value}</div>}
      </div>
      {arrow && <Icon name="chevronR" size={22} color="var(--ink-3)" />}
    </button>
  );
}

export function ProfileScreen({ onSubpage, onOnboarding, tier: effectiveTier, promoUntil, onRedeem }: ProfileScreenProps) {
  const aiAgreed = useAiConsentState().agreed;
  const { user, profile, signOut } = useAuth();
  // iPhone App 裡：不放付款頁、兌換碼、LINE 連結（App Store 3.1.1／4.8）
  const iosApp = useIsIosApp();
  const noPay = usePaymentsHidden();
  // 有 Apple 健康外掛的 iPhone App 才有「Apple 健康」這一列（App 審查 2.5.1：畫面上要找得到 HealthKit 功能）
  const appleHealth = useHasAppleHealth();
  const [deleting, setDeleting] = useState(false);

  const name = profile?.display_name ?? user?.email?.split("@")[0] ?? "用戶";
  const initial = name.charAt(0).toUpperCase();
  const subtitle = [
    profile?.age ? `${profile.age} 歲` : null,
    profile?.gender === "male" ? "男性" : profile?.gender === "female" ? "女性" : null,
  ].filter(Boolean).join("　·　");

  const memberDays = user?.created_at
    ? Math.max(1, Math.floor((Date.now() - new Date(user.created_at).getTime()) / 86400000))
    : 0;

  const conditions = profile?.chronic_conditions ?? [];
  const conditionLabel = conditions.length > 0
    ? conditions.map(labelCondition).join("、")
    : "尚未設定";

  const tier = effectiveTier ?? profile?.subscription_tier ?? "free";
  const currentTierLabel = promoUntil ? `${tierLabel(tier)}（兌換到 ${promoUntilLabel(promoUntil)}）` : tierLabel(tier);

  return (
    <div className="scroll-area" style={{ flex: 1, overflowY: "auto", paddingBottom: 120 }}>
      <div style={{ padding: "8px 24px 16px" }}>
        <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: 0, letterSpacing: "-0.5px" }}>
          我的
        </h1>
      </div>

      <div style={{ padding: "0 24px" }}>
        <div className="card" style={{
          padding: 20,
          background: "linear-gradient(135deg, #FFF9EF 0%, #FBE6D4 100%)",
          border: "1px solid var(--gold-soft)",
          display: "flex", alignItems: "center", gap: 16,
        }}>
          <div style={{
            width: 72, height: 72, borderRadius: "50%",
            background: "var(--primary-soft)",
            border: "3px solid var(--surface)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 38, fontWeight: 700, color: "var(--primary-deep)",
            boxShadow: "var(--shadow-sm)",
          }}>{initial}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "var(--fs-lg)", fontWeight: 700 }}>{name}</div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {placeholderLoginLabel(user?.email) ?? user?.email}
            </div>
            <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)" }}>
              {subtitle || "尚未設定個人資料"}　·　已使用 {memberDays} 天
            </div>
          </div>
          <button style={{ padding: 10 }} onClick={() => onSubpage("edit-profile")}>
            <Icon name="pencil" size={26} color="var(--ink-2)" />
          </button>
        </div>
      </div>

      {/* 功能入口都在首頁的生活羅盤；這裡只放自己的資料和設定 */}
      <Section title="我的資料">
        <Row icon="heart" iconColor="var(--berry)" label="慢性病與用藥" value={conditionLabel} arrow onClick={() => onSubpage("chronic")} />
        <Row icon="target" iconColor="var(--primary)" label="今日目標" value={`${profile?.calorie_goal ?? 1800} 大卡`} arrow />
        <Row icon="book" iconColor="var(--primary-deep)" label="每週健康報告" value="查看本週摘要" arrow onClick={() => onSubpage("weekly-report")} />
      </Section>

      <LoginMethodsSection iosApp={iosApp} />

      <LinkedDevicesSection />

      <Section title={noPay ? "方案" : "訂閱方案"}>
        <Row icon="sparkle" iconColor="var(--primary)" label="目前方案" value={currentTierLabel} arrow={!iosApp} onClick={iosApp ? undefined : () => window.location.href = "/pricing"} />
        {onRedeem && !iosApp && <Row icon="gift" iconColor="var(--berry)" label="輸入兌換碼" value="參加活動拿到的碼" arrow onClick={onRedeem} />}
      </Section>

      <Section title="使用設定">
        <Row icon="sun" iconColor="var(--gold)" label="字級大小" value={profile?.font_scale === "lg" ? "超大" : "加大"} arrow onClick={() => onSubpage("font")} />
        <Row icon="bell" iconColor="var(--primary)" label="提醒通知" value="設定提醒" arrow onClick={() => onSubpage("notif")} />
        <Row icon="user" iconColor="var(--sage)" label="家人共享" value="邀請家人" arrow onClick={() => onSubpage("family")} />
        {appleHealth && (
          <Row icon="heart" iconColor="#E0475B" label="Apple 健康" value={isAppleHealthConnected(user?.id) ? "已連接・血壓、步數、睡眠" : "連接 iPhone「健康」App"} arrow onClick={() => onSubpage("health-metrics")} />
        )}
        <Row icon="sparkle" iconColor="var(--primary)" label="AI 功能的資料" value={aiAgreed ? "已同意・可以取消" : "還沒同意・看說明"} arrow onClick={openAiConsentManager} />
        <Row icon="book" iconColor="var(--gold)" label="重新看教學" value="熟悉新功能" arrow onClick={onOnboarding} />
        <Row icon="chat" iconColor="var(--sage)" label="常見問題" value="怎麼用、找不到的時候" arrow onClick={() => window.location.href = "/faq"} />
        {profile?.is_admin && (
          <Row icon="settings" iconColor="var(--ink-2)" label="管理後台" value="Admin Dashboard" arrow onClick={() => window.location.href = "/admin"} />
        )}
      </Section>

      {/* 暖暖的 LINE 官方帳號（加好友；跟上面的 LINE 登入無關） */}
      <div style={{ padding: "20px 24px 0" }}>
        <LineOfficialCard from="profile" />
      </div>

      <div style={{ padding: "24px 24px 0" }}>
        <button
          onClick={async () => { if (confirm("確定要登出？")) { await signOut(); window.location.reload(); } }}
          style={{
            width: "100%", padding: "14px",
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderRadius: "var(--r-lg)",
            color: "var(--berry)",
            fontSize: "var(--fs-base)", fontWeight: 600,
          }}
        >登出</button>
      </div>

      {/* 刪除帳號：App Store 規定 App 裡要能自己刪（網頁版也一樣） */}
      <div style={{ padding: "12px 24px 0", textAlign: "center" }}>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          style={{
            background: "none", border: "none", padding: "10px 16px", minHeight: 44,
            color: "var(--ink-3)", fontSize: "var(--fs-sm)", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit",
          }}
        >刪除帳號</button>
      </div>
      {deleting && (
        <DeleteAccountSheet
          onClose={() => setDeleting(false)}
          onDeleted={async () => {
            // 帳號已經不在了：清掉這台手機的登入，回到登入畫面
            await signOut().catch(() => undefined);
            window.location.href = "/";
          }}
        />
      )}

      <div style={{ padding: "16px 24px 0", fontSize: "var(--fs-xs)", color: "var(--ink-3)", textAlign: "center" }}>
        暖暖 v1.0
      </div>
    </div>
  );
}

/**
 * 登入方式：連結 LINE／Apple 之後就能直接用它登入（沒設定好的不顯示）。
 * iPhone App 裡用原生登入（LINE App、Face ID）；舊版 App 沒有原生外掛就整段不顯示。
 * 網頁版沒有「用 Apple 登入」，只在已經連結時顯示（可以解除）
 */
function LoginMethodsSection({ iosApp }: { iosApp: boolean }) {
  const nativeAuth = useHasNativeAuth();
  const [line, setLine] = useState<{ configured: boolean; linked: boolean; name?: string | null; canUnlink?: boolean } | null>(null);
  const [apple, setApple] = useState<{ configured: boolean; linked: boolean; email?: string | null; canUnlink?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    fetch("/api/auth/line", { credentials: "same-origin" })
      .then((r) => r.json())
      .then(setLine)
      .catch(() => setLine(null));
    fetch("/api/auth/apple", { credentials: "same-origin" })
      .then((r) => r.json())
      .then(setApple)
      .catch(() => setApple(null));
  };

  useEffect(() => {
    load();
  }, []);

  const native = iosApp && nativeAuth;
  // App 裡有 LINE 就一定要有 Apple（App Store 4.8）
  const appleAvailable = native && Boolean(apple?.configured);
  const showLine = Boolean(line?.configured) && (!iosApp || appleAvailable);
  const showApple = appleAvailable || Boolean(apple?.linked);
  if (!showLine && !showApple) return null;

  const afterNative = async (r: NativeLoginResult, what: string) => {
    if (r.ok) alert(`連好了！之後可以直接${what}。`);
    else if (!r.cancelled) alert(r.message);
    load();
    setBusy(false);
  };

  const onLine = async () => {
    if (busy || !line) return;
    if (!line.linked) {
      if (native) {
        setBusy(true);
        await afterNative(await nativeLineLogin("link"), "用 LINE 登入");
      } else {
        window.location.href = lineStartPath("link", "/", lineAutoLoginLeavesThisBrowser());
      }
      return;
    }
    if (!line.canUnlink) {
      alert("這個帳號是用 LINE 登入的，所以不能解除連結。");
      return;
    }
    if (!confirm("要解除和 LINE 的連結嗎？之後就要用其他方式登入。")) return;
    setBusy(true);
    const res = await fetch("/api/auth/line", { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    if (!res?.ok) alert("沒有解除成功，請再試一次。");
    load();
    setBusy(false);
  };

  const onApple = async () => {
    if (busy || !apple) return;
    if (!apple.linked) {
      if (!native) return;
      setBusy(true);
      await afterNative(await nativeAppleLogin("link"), "用 Apple 登入");
      return;
    }
    if (!apple.canUnlink) {
      alert("這個帳號是用 Apple 登入的，所以不能解除連結。");
      return;
    }
    if (!confirm("要解除和 Apple 的連結嗎？之後就要用其他方式登入。")) return;
    setBusy(true);
    const res = await fetch("/api/auth/apple", { method: "DELETE", credentials: "same-origin" }).catch(() => null);
    if (!res?.ok) alert("沒有解除成功，請再試一次。");
    load();
    setBusy(false);
  };

  return (
    <Section title="登入方式">
      {showLine && line && (
        <Row
          icon="user"
          iconColor="#06C755"
          label="LINE 帳號"
          value={
            line.linked
              ? `已連結${line.name ? `：${line.name}` : ""}${line.canUnlink ? "（按這裡可以解除）" : ""}`
              : "還沒連結，連好之後就能用 LINE 登入"
          }
          arrow
          onClick={onLine}
        />
      )}
      {showApple && apple && (
        <Row
          icon="user"
          iconColor="#000"
          label="Apple ID"
          value={
            apple.linked
              ? `已連結${apple.email ? `：${apple.email}` : ""}${apple.canUnlink ? "（按這裡可以解除）" : ""}`
              : "還沒連結，連好之後就能用 Apple 登入"
          }
          arrow
          onClick={onApple}
        />
      )}
    </Section>
  );
}

/**
 * 已連結的裝置：iPhone 主畫面小工具、Siri、Apple Watch 用的裝置權杖，一個一個取消。
 * 只放資料和設定，不放功能入口。沒有任何裝置、也不在 iPhone App 裡就整段不顯示。
 */
function LinkedDevicesSection() {
  const { user } = useAuth();
  const [devices, setDevices] = useState<LinkedDevice[] | null>(null);
  const [thisId, setThisId] = useState<string | null>(null);
  const [watch, setWatch] = useState<WatchState | null>(null);
  const [busy, setBusy] = useState(false);
  const canLink = isDeviceLinkAvailable();

  const load = async () => {
    const [list, mine, w] = await Promise.all([
      api.linkedDevices().then((r) => r.devices).catch(() => null),
      thisDeviceTokenId(),
      watchState(),
    ]);
    setDevices(list);
    setThisId(mine);
    setWatch(w);
  };

  useEffect(() => {
    void load();
  }, []);

  if (!user || devices === null) return null; // 還沒跑 SQL、讀不到：不顯示
  const offHere = canLink && !thisId && deviceLinkTurnedOff(user.id);
  // 這支 iPhone 配對的手錶有裝暖暖，但被取消了（之後不會自動連）
  const watchOff = Boolean(watch?.paired && watch.installed && !watch.linked && watchLinkTurnedOff(user.id));
  const myWatchId = watch?.linked && watch.userId === user.id ? watch.tokenId ?? null : null;
  if (devices.length === 0 && !offHere && !watchOff) return null;

  const onCancel = async (d: LinkedDevice) => {
    if (busy) return;
    const here = d.id === thisId;
    const what = d.kind === "watch" ? "這支手錶" : here ? "這支 iPhone 的小工具和 Siri" : `「${d.label}」`;
    if (!confirm(`要取消${what}的連結嗎？取消之後它就看不到你的資料，也不能幫你報平安、記吃藥。`)) return;
    setBusy(true);
    try {
      await api.unlinkDevice(d.id);
      if (here) await forgetThisDevice(user.id);
      if (d.id === myWatchId) await forgetThisWatch(user.id);
    } catch {
      alert("沒有取消成功，請再試一次。");
    }
    await load();
    setBusy(false);
  };

  const onRelink = async () => {
    if (busy) return;
    setBusy(true);
    await syncDeviceLink(user.id, true);
    await load();
    setBusy(false);
  };

  const onRelinkWatch = async () => {
    if (busy) return;
    setBusy(true);
    await syncWatchLink(user.id, true);
    await load();
    setBusy(false);
  };

  return (
    <Section title="已連結的裝置">
      {devices.map((d) => (
        <Row
          key={d.id}
          icon={d.kind === "watch" ? "bell" : "phone"}
          iconColor="var(--ink-2)"
          label={d.id === thisId ? `${d.label}（這支手機）` : d.id === myWatchId ? `${d.label}（這支手機的手錶）` : d.label}
          value={`上次用：${new Date(d.lastUsedAt).toLocaleDateString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric" })}　按這裡可以取消`}
          arrow
          onClick={() => onCancel(d)}
        />
      ))}
      {offHere && (
        <Row
          icon="phone"
          iconColor="var(--primary)"
          label="這支 iPhone 的小工具和 Siri"
          value="目前沒有連結，按這裡讓它們能用"
          arrow
          onClick={onRelink}
        />
      )}
      {watchOff && (
        <Row
          icon="bell"
          iconColor="var(--primary)"
          label="Apple Watch"
          value="目前沒有連結，按這裡讓手錶能用"
          arrow
          onClick={onRelinkWatch}
        />
      )}
    </Section>
  );
}

function labelCondition(id: string): string {
  const map: Record<string, string> = {
    hypertension: "高血壓",
    diabetes: "糖尿病",
    prediabetes: "糖尿病前期",
    cholesterol: "高血脂",
    gout: "痛風",
    kidney: "腎臟病",
    osteoporosis: "骨質疏鬆",
    none: "無",
  };
  return map[id] ?? id;
}
