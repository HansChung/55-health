import type { Metadata } from "next";
import { headers } from "next/headers";
import { FAQ_INTRO, faqFor, type FaqBlock } from "@/lib/faq";
import { isIosAppUserAgent } from "@/lib/ios-app-ua";
import { FaqDisplaySettings } from "./display-settings";

export const metadata: Metadata = {
  title: "常見問題 · 暖暖",
  description: "暖暖 55+ 怎麼登入、找功能、拍照記餐、和家人連結、用藥提醒、做回憶影片——寫給長輩和家人的常見問題。",
};

// 不用登入就能看（登入有問題的人也看得到），家人可以用 LINE 互傳。
// iPhone App 裡不能提價格／方案／付款，所以依 User-Agent 換成 App 版的內容（faq.ts）。
export default async function FaqPage() {
  const iosApp = isIosAppUserAgent((await headers()).get("user-agent"));
  const sections = faqFor(iosApp);

  return (
    <main style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--ink)", padding: "max(20px, env(safe-area-inset-top)) 18px 64px" }}>
      <FaqDisplaySettings />
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <a href="/" className="faq-back" style={backLink}>← 回到暖暖</a>

        <h1 style={{ fontSize: "var(--fs-2xl)", fontWeight: 800, margin: "20px 0 10px" }}>常見問題</h1>
        <p style={{ fontSize: "var(--fs-base)", lineHeight: 1.6, color: "var(--ink-2)", margin: "0 0 20px" }}>{FAQ_INTRO}</p>

        <nav aria-label="分類" className="faq-toc" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} style={chip}>{s.title}</a>
          ))}
        </nav>

        {sections.map((s) => (
          <section key={s.id} id={s.id} style={{ scrollMarginTop: 16 }}>
            <h2 style={{ fontSize: "var(--fs-xl)", fontWeight: 800, color: "var(--primary-deep)", margin: "36px 0 6px" }}>{s.title}</h2>
            {s.items.map((item) => (
              <div key={item.id} id={item.id} style={card}>
                <h3 style={{ fontSize: "var(--fs-lg)", fontWeight: 700, margin: "0 0 8px", lineHeight: 1.4 }}>{item.q}</h3>
                {item.a.map((b, i) => <Block key={i} block={b} />)}
              </div>
            ))}
          </section>
        ))}

        <a href="/" className="faq-back" style={{ ...backLink, marginTop: 32 }}>← 回到暖暖</a>
      </div>
    </main>
  );
}

function Block({ block }: { block: FaqBlock }) {
  if (block.kind === "p") return <p style={text}>{block.text}</p>;
  if (block.kind === "link") {
    return (
      <p style={text}>
        {block.text}
        <a href={block.href} style={{ color: "var(--primary-deep)", fontWeight: 700, wordBreak: "break-all" }}>{block.label}</a>
      </p>
    );
  }
  if (block.kind === "steps") {
    return (
      <ol style={{ ...text, paddingLeft: "1.4em" }}>
        {block.items.map((s) => <li key={s} style={{ marginBottom: 6 }}>{s}</li>)}
      </ol>
    );
  }
  // 超過兩欄的表在手機上太擠（320 px＋大字要左右滑），改成一列一張小卡：第一格當標題，其他寫成「欄名：內容」
  if (block.head.length > 2) {
    return (
      <div style={{ display: "grid", gap: 10, margin: "8px 0 12px" }}>
        {block.rows.map((r) => (
          <div key={r[0]} style={{ border: "1px solid var(--line)", borderRadius: "var(--r-md)", padding: "12px 14px", background: "var(--bg)" }}>
            <div style={{ fontSize: "var(--fs-base)", fontWeight: 800, marginBottom: 4 }}>{r[0]}</div>
            {r.slice(1).map((c, i) => (
              <div key={i} style={{ fontSize: "var(--fs-sm)", lineHeight: 1.6 }}>
                <span style={{ color: "var(--ink-2)" }}>{block.head[i + 1]}：</span>{c}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ overflowX: "auto", margin: "8px 0 12px" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: "var(--fs-sm)", lineHeight: 1.5 }}>
        <thead>
          <tr>{block.head.map((h) => <th key={h} style={{ ...cell, background: "var(--primary-soft)", textAlign: "left", whiteSpace: "nowrap" }}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {block.rows.map((r) => (
            <tr key={r[0]}>{r.map((c, i) => <td key={i} style={{ ...cell, fontWeight: i === 0 ? 700 : 400, whiteSpace: i === 0 ? "nowrap" : "normal" }}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const text: React.CSSProperties = { fontSize: "var(--fs-base)", lineHeight: 1.7, margin: "0 0 10px", color: "var(--ink)" };
const cell: React.CSSProperties = { border: "1px solid var(--line)", padding: "8px 10px", verticalAlign: "top" };
const card: React.CSSProperties = {
  background: "var(--surface)", border: "1px solid var(--line)", borderRadius: "var(--r-lg)",
  padding: "18px 18px 8px", marginTop: 14, scrollMarginTop: 16,
};
const chip: React.CSSProperties = {
  display: "inline-block", padding: "10px 16px", minHeight: 44, borderRadius: 999,
  background: "var(--surface)", border: "2px solid var(--line)", color: "var(--ink)",
  fontSize: "var(--fs-sm)", fontWeight: 700, textDecoration: "none",
};
const backLink: React.CSSProperties = {
  display: "inline-flex", alignItems: "center", minHeight: 48, padding: "10px 18px", borderRadius: "var(--r-md)",
  background: "var(--primary-soft)", color: "var(--primary-deep)", fontSize: "var(--fs-base)", fontWeight: 700, textDecoration: "none",
};
