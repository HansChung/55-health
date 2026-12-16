"use client";

// ────────────────────────────────────────────────
// 一則在地好康（合作活動）的卡片：好康頁一則一張
// onSeen：卡片真的捲進畫面才算看過（記曝光用）；同一張只叫一次
// ────────────────────────────────────────────────

import { useEffect, useRef } from "react";
import type { PartnerCampaign } from "@/lib/api-client";
import { Icon } from "@/components/icons";

interface PartnerCampaignCardProps {
  campaign: PartnerCampaign;
  onClick: (campaign: PartnerCampaign) => void;
  onSeen?: (campaign: PartnerCampaign) => void;
}

export function PartnerCampaignCard({ campaign, onClick, onSeen }: PartnerCampaignCardProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const seenRef = useRef(onSeen);
  seenRef.current = onSeen;

  useEffect(() => {
    const el = ref.current;
    if (!el || !seenRef.current) return;
    let done = false;
    const seen = () => {
      if (done) return;
      done = true;
      seenRef.current?.(campaign);
    };
    if (typeof IntersectionObserver === "undefined") {
      seen();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen();
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [campaign]);

  return (
    <button
      ref={ref}
      onClick={() => onClick(campaign)}
      style={{
        width: "100%", textAlign: "left",
        background: "linear-gradient(135deg, #F7E6BD 0%, #FFFFFF 100%)",
        borderRadius: "var(--r-lg)", padding: 0,
        border: "1px solid var(--gold-soft)",
        boxShadow: "var(--shadow-sm)",
        overflow: "hidden", display: "block",
        fontFamily: "inherit", cursor: "pointer",
      }}
    >
      {campaign.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={campaign.image_url}
          alt={campaign.title}
          loading="lazy"
          style={{
            display: "block", width: "100%",
            aspectRatio: "16 / 9", objectFit: "cover", background: "var(--surface)",
          }}
        />
      )}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: 18 }}>
        {!campaign.image_url && (
          <div style={{
            width: 48, height: 48, borderRadius: 14,
            background: "var(--surface)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 24, flexShrink: 0,
          }}>
            🤝
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--primary-deep)", fontWeight: 800, marginBottom: 4 }}>
            合作推薦 · {campaign.partner_name}
          </div>
          <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, color: "var(--ink-1)", marginBottom: 4 }}>
            {campaign.title}
          </div>
          <div style={{ fontSize: "var(--fs-sm)", color: "var(--ink-2)", lineHeight: 1.5 }}>
            {campaign.description}
          </div>
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-3)", marginTop: 8 }}>
            {campaign.disclaimer ?? "合作活動資訊，非醫療建議，請自行評估。"}
          </div>
        </div>
        {campaign.cta_url && <Icon name="chevronR" size={22} color="var(--ink-3)" />}
      </div>
    </button>
  );
}
