// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · selector «Global / Elegir categorías»
//  Común a todos los juegos. Lógica en data/categoriasJuego.js.
// ════════════════════════════════════════════════════════════════════════════
import { useState } from "react";
import { series as seriesColor } from "../../design/tokens.js";
import { useI18n } from "../../i18n/contexto.js";
import { nombreCategoria, alternarCategoria } from "../../data/categoriasJuego.js";

const chip = (on, color) => ({
  padding:"5px 11px", fontSize:12, fontWeight: on ? 700 : 500, whiteSpace:"nowrap", cursor:"pointer",
  background: on ? "var(--c-surface3)" : "transparent",
  borderStyle:"solid", borderWidth:"1px 1px 1px 3px",
  borderColor: on ? (color || "var(--c-gold)") : "var(--c-line)",
  borderLeftColor: color || (on ? "var(--c-gold)" : "var(--c-line)"),
  color: on ? "var(--c-text)" : "var(--c-textDim)",
});

export default function SelectorCategorias({ disponibles, sel, onCambio }) {
  const { t } = useI18n();
  // El panel de categorías se abre al elegir «Categorías» y se queda abierto
  // mientras haya una selección propia.
  const [abierto, setAbierto] = useState(!!sel);
  const verLista = abierto || !!sel;
  if (disponibles.length < 2) return null;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      <div role="radiogroup" aria-label={t("games.cats.aria")} style={{ display:"flex", gap:7, alignItems:"center", flexWrap:"wrap" }}>
        <button role="radio" aria-checked={!sel} onClick={() => { onCambio(null); setAbierto(false); }} style={chip(!sel)}>
          🌐 {t("games.cats.global")}
        </button>
        <button role="radio" aria-checked={!!sel} onClick={() => setAbierto(true)} style={chip(verLista)}>
          {t("games.cats.pick")}{sel ? ` · ${sel.length}` : ""}
        </button>
        <span style={{ fontSize:11, color:"var(--c-textMuted)" }}>
          {sel ? sel.map(nombreCategoria).join(" · ") : t("games.cats.all", { n: disponibles.length })}
        </span>
      </div>
      {verLista && (
        <div role="group" aria-label={t("games.cats.pick")} style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {disponibles.map(k => {
            const on = !!sel?.includes(k);
            return (
              <button key={k} aria-pressed={on} onClick={() => onCambio(alternarCategoria(sel, k, disponibles))}
                style={{ ...chip(on, seriesColor[k]), padding:"4px 9px", fontSize:11.5 }}>
                {nombreCategoria(k)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
