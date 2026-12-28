// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos — menú de minijuegos
//  Cada juego vive en app/games/ y se carga solo al abrirlo.
// ════════════════════════════════════════════════════════════════════════════
import { useState, lazy, Suspense } from "react";
import { useI18n } from "../../i18n/contexto.js";

const JUEGOS = [
  { id: "piloto",    componente: lazy(() => import("../games/AdivinaPiloto.jsx")) },
  { id: "circuito",  componente: lazy(() => import("../games/AdivinaCircuito.jsx")) },
  { id: "masomenos", componente: lazy(() => import("../games/MasOMenos.jsx")) },
  { id: "ganador",   componente: lazy(() => import("../games/QuienGano.jsx")) },
  { id: "semaforo",  componente: lazy(() => import("../games/Semaforo.jsx")) },
  { id: "porra",     componente: lazy(() => import("../games/Porra.jsx")) },
];

const CLAVE = "ms_juego_v1";
const inicial = () => {
  try { const v = localStorage.getItem(CLAVE); return JUEGOS.some(j => j.id === v) ? v : "piloto"; }
  catch { return "piloto"; }
};

export default function Games() {
  const { t } = useI18n();
  const [juego, setJuego] = useState(inicial);
  const elegir = (id) => {
    setJuego(id);
    try { localStorage.setItem(CLAVE, id); } catch { /* modo privado */ }
  };
  const Juego = JUEGOS.find(j => j.id === juego).componente;

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"18px 24px 0", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("games.kicker")}</div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.games")}</h1>
        <div role="tablist" aria-label={t("games.pickGame")}
          style={{ display:"flex", gap:8, marginTop:12, overflowX:"auto", paddingBottom:10 }}>
          {JUEGOS.map(j => {
            const on = juego === j.id;
            return (
              <button key={j.id} role="tab" aria-selected={on} onClick={() => elegir(j.id)}
                style={{ display:"flex", flexDirection:"column", alignItems:"flex-start", gap:2,
                  padding:"7px 13px", cursor:"pointer", whiteSpace:"nowrap", textAlign:"left",
                  background: on ? "var(--c-surface3)" : "transparent",
                  border:"1px solid", borderColor: on ? "var(--c-gold)" : "var(--c-line)",
                  color: on ? "var(--c-text)" : "var(--c-textDim)" }}>
                <span style={{ fontSize:12.5, fontWeight: on ? 700 : 500 }}>{t(`games.${j.id}.name`)}</span>
                <span style={{ fontSize:9.5, color:"var(--c-textMuted)" }}>{t(`games.${j.id}.sub`)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ flex:1, minHeight:0 }}>
        <Suspense fallback={<div style={{ padding:24, color:"var(--c-textDim)" }}>{t("common.loading")}</div>}>
          <Juego />
        </Suspense>
      </div>
    </section>
  );
}
