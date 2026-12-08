"use client";

// ────────────────────────────────────────────────
// 後台：兌換碼（捐款活動等）
// 建活動 → 一次產生一批 8 位數兌換碼 → 下載 CSV（碼＋兌換連結）交給合作的組織 → 組織收到捐款就發一組給捐款人
// App 不經手錢、看不到捐款資料；這裡只看發了幾組、用了幾組。停用＝剩下的碼不能再兌換（已經兌換的照樣有效）
// ────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { api, ApiError, type AdminPromoCampaign } from "@/lib/api-client";
import { PROMO_BATCH_MAX, promoUntilLabel } from "@/lib/promo-codes";

const inputStyle: React.CSSProperties = {
  width: "100%", background: "#0f172a", color: "#fff", border: "1px solid #334155",
  padding: "8px 12px", borderRadius: 6, fontSize: 14, outline: "none",
};
const labelStyle: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#cbd5e1" };
const primaryButton: React.CSSProperties = {
  background: "#3b82f6", color: "#fff", border: "none", padding: "10px 16px", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontSize: 14,
};
const smallButton: React.CSSProperties = {
  padding: "7px 12px", borderRadius: 8, border: "1px solid #334155", background: "transparent", color: "#cbd5e1", cursor: "pointer", fontSize: 13,
  textDecoration: "none", display: "inline-block", textAlign: "center",
};

const EMPTY = { name: "", tier: "pro" as "pro" | "basic", days: "30", count: "100", redeemUntil: "", note: "" };

export default function PromoCodesPage() {
  const [campaigns, setCampaigns] = useState<AdminPromoCampaign[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const r = await api.adminPromoCampaigns();
      setCampaigns(r.campaigns);
      setNotReady(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 503) setNotReady(true);
      else setError((e as Error).message);
      setCampaigns([]);
    }
  };

  useEffect(() => { void load(); }, []);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      await api.adminCreatePromoCampaign({
        name: form.name, tier: form.tier, days: Number(form.days), count: Number(form.count),
        redeemUntil: form.redeemUntil || null, note: form.note,
      });
      setForm(EMPTY);
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : (e as Error).message);
    }
    setBusy(false);
  };

  const toggle = async (c: AdminPromoCampaign) => {
    if (!c.disabled && !window.confirm(`停用「${c.name}」？還沒用掉的 ${c.issued - c.redeemed} 組碼就不能兌換了（已經兌換的照樣有效）。`)) return;
    try {
      await api.adminSetPromoCampaignDisabled(c.id, !c.disabled);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const totalIssued = (campaigns ?? []).reduce((s, c) => s + c.issued, 0);
  const totalRedeemed = (campaigns ?? []).reduce((s, c) => s + c.redeemed, 0);

  return (
    <div>
      <div className="adm-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "#fff", margin: 0 }}>兌換碼</h1>
        {!notReady && (
          <button onClick={() => setShowForm(!showForm)} style={primaryButton}>{showForm ? "取消" : "+ 新增活動"}</button>
        )}
      </div>
      <p style={{ color: "#94a3b8", fontSize: 14, lineHeight: 1.7, margin: "0 0 20px" }}>
        例如「捐款給合作的公益團體，送一個月專業版」：建一個活動、產生一批碼、下載 CSV 交給組織。組織收到捐款就發一組碼（或兌換連結）給捐款人，
        長輩在「我的 → 輸入兌換碼」或點連結就能兌換。錢由組織收、收據由組織開，這裡看不到捐款資料。
      </p>

      {notReady && (
        <div style={{ background: "#422006", border: "1px solid #a16207", color: "#fde68a", padding: 14, borderRadius: 10, marginBottom: 16 }}>
          還沒跑 <code>supabase/add-promo-codes.sql</code>，跑完重新整理這一頁。
        </div>
      )}
      {error && <div style={{ background: "#450a0a", border: "1px solid #b91c1c", color: "#fecaca", padding: 12, borderRadius: 10, marginBottom: 16 }}>{error}</div>}

      {showForm && (
        <div className="adm-card" style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 18, marginBottom: 20 }}>
          <div className="adm-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <label style={{ ...labelStyle, gridColumn: "span 2" }}>活動名稱（長輩兌換成功時看得到）
              <input style={inputStyle} maxLength={40} value={form.name} placeholder="例如：愛心捐款送一個月專業版" onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label style={labelStyle}>給哪個方案
              <select style={inputStyle} value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value === "basic" ? "basic" : "pro" })}>
                <option value="pro">專業版</option>
                <option value="basic">標準版</option>
              </select>
            </label>
            <label style={labelStyle}>給幾天
              <input style={inputStyle} type="number" min={1} max={366} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} />
            </label>
            <label style={labelStyle}>產生幾組碼（最多 {PROMO_BATCH_MAX}）
              <input style={inputStyle} type="number" min={1} max={PROMO_BATCH_MAX} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
            </label>
            <label style={labelStyle}>最晚兌換日（台北，這天結束前；可以不填）
              <input style={inputStyle} type="date" value={form.redeemUntil} onChange={(e) => setForm({ ...form, redeemUntil: e.target.value })} />
            </label>
            <label style={{ ...labelStyle, gridColumn: "span 2" }}>備註（只有後台看得到，例如合作的組織、捐多少給一組）
              <input style={inputStyle} maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
          </div>
          <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button style={{ ...primaryButton, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={create}>{busy ? "產生中…" : "建立並產生兌換碼"}</button>
            <span style={{ color: "#94a3b8", fontSize: 13 }}>同一個活動每人只能兌換一次；兌換的天數會加在原本的期限後面。</span>
          </div>
        </div>
      )}

      {campaigns && campaigns.length > 0 && (
        <div className="adm-stats" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 16 }}>
          {[["活動", campaigns.length], ["發出的碼", totalIssued], ["已兌換", totalRedeemed]].map(([k, v]) => (
            <div key={k} style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 14 }}>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>{k}</div>
              <div style={{ color: "#fff", fontSize: 26, fontWeight: 700 }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {campaigns === null ? (
        <div style={{ color: "#94a3b8" }}>載入中…</div>
      ) : campaigns.length === 0 && !notReady ? (
        <div style={{ color: "#94a3b8" }}>還沒有活動。按「+ 新增活動」建一個。</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {campaigns.map((c) => {
            const expired = Boolean(c.redeem_until && Date.parse(c.redeem_until) < Date.now());
            const status = c.disabled ? "已停用" : expired ? "已過兌換期限" : "兌換中";
            return (
              <div key={c.id} className="adm-card" style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 12, padding: 18, opacity: c.disabled ? 0.7 : 1 }}>
                <div className="adm-card-row" style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ color: "#fff", fontSize: 17, fontWeight: 700 }}>{c.name}</div>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginTop: 4, lineHeight: 1.6 }}>
                      {c.tier === "pro" ? "專業版" : "標準版"} {c.days} 天・{status}
                      {c.redeem_until ? `・兌換到 ${promoUntilLabel(c.redeem_until)}` : ""}
                      ・建立於 {promoUntilLabel(c.created_at)}
                      {c.note ? <><br />{c.note}</> : null}
                    </div>
                  </div>
                  <div className="adm-card-actions" style={{ textAlign: "right", minWidth: 170, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ color: "#fff", fontSize: 15 }}>
                      已兌換 <b style={{ fontSize: 20 }}>{c.redeemed}</b> ／ {c.issued} 組
                    </div>
                    <a style={smallButton} href={`/api/admin/promo?campaign=${c.id}&format=csv`}>⬇ 下載兌換碼（CSV）</a>
                    <button style={smallButton} onClick={() => toggle(c)}>{c.disabled ? "重新開放" : "停用"}</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
