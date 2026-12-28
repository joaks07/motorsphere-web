// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla TV — Fase 5 (guía de televisión)
//  Selector de país → dónde ver cada categoría (directo / pago / nota). tv.js
// ════════════════════════════════════════════════════════════════════════════
import { useState } from "react";
import Flag from "../components/Flag.jsx";
import { COUNTRIES_TV, CH_COLOR, BROADCAST, countryTvName } from "../../data/tv.js";
import { series as seriesColor } from "../../design/tokens.js";
import { useI18n } from "../../i18n/contexto.js";

export default function TV() {
  const { t, lang } = useI18n();
  const [cc, setCc] = useState("ES");
  const country = COUNTRIES_TV.find(c => c.code === cc) || COUNTRIES_TV[0];
  const countryName = countryTvName(country, lang);
  const cats = BROADCAST[cc] || {};
  const entries = Object.entries(cats);

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"18px 28px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("tv.guide", { country:countryName })}</div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.tv")}</h1>
        {/* Selector de país */}
        <div role="tablist" aria-label={t("tv.countryAria")} style={{ display:"flex", gap:6, marginTop:14, paddingBottom:12, overflowX:"auto" }}>
          {COUNTRIES_TV.map(c => {
            const on = c.code === cc;
            return (
              <button key={c.code} role="tab" aria-selected={on} onClick={()=>setCc(c.code)} title={countryTvName(c, lang)}
                style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 11px", flexShrink:0,
                  background:on?"var(--c-surface3)":"transparent", border:"1px solid",
                  borderColor:on?"var(--c-gold)":"var(--c-line)", cursor:"pointer", color:on?"var(--c-text)":"var(--c-textDim)" }}>
                <Flag emoji={c.flag} size={16} />
                <span style={{ fontSize:12, fontWeight:on?700:500, whiteSpace:"nowrap" }}>{c.code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Categorías */}
      <div style={{ flex:1, overflowY:"auto", padding:"18px 24px" }}>
        {entries.length === 0 && (
          <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
            {t("tv.noData", { country:countryName })}
          </div>
        )}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(360px,1fr))", gap:12 }}>
          {entries.map(([cat, channels]) => (
            <div key={cat} className="ms-xhair" style={{ position:"relative", background:"var(--c-surface2)",
              border:"1px solid var(--c-line)", borderLeft:`3px solid ${seriesColor[cat]||"var(--c-textMuted)"}`,
              padding:"14px 16px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
                <span className="ms-display" style={{ fontSize:16, fontWeight:700 }}>{cat}</span>
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {channels.map((b, i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <span style={{ width:9, height:9, flexShrink:0, background:CH_COLOR[b.ch] || "var(--c-textMuted)" }} />
                    <span style={{ fontSize:13, fontWeight:500 }}>{b.ch}</span>
                    {b.live
                      ? <span className="ms-label" style={{ color:"var(--c-green)", display:"inline-flex", alignItems:"center", gap:5 }}>
                          <span className="ms-pulse" style={{ width:5, height:5, background:"var(--c-green)" }} /> {t("tv.live")}
                        </span>
                      : <span className="ms-label" style={{ color:"var(--c-textMuted)" }}>{t("tv.delayed")}</span>}
                    {b.sub && <span className="ms-label" style={{ color:"var(--c-gold)" }}>{t("tv.paid")}</span>}
                    {b.note && <span style={{ fontSize:11, color:"var(--c-textDim)", marginLeft:"auto" }}>{b.note}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
