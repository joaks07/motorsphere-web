// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · ¿Más o menos?
//  Dos pilotos de la misma categoría: ¿quién lleva más puntos este año? Se
//  juega a racha; la mejor se guarda en el dispositivo.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import { poolMasOMenos, nuevaPareja, aciertaMasOMenos, SERIES_MAS_O_MENOS } from "../../data/juegosExtra.js";
import { SERIES_KEY } from "../../data/seriesKeys.js";
import { useI18n } from "../../i18n/contexto.js";
import SelectorCategorias from "./SelectorCategorias.jsx";
import { useCategoriasJuego } from "./useCategoriasJuego.js";

const UI_DE = Object.fromEntries(Object.entries(SERIES_KEY).map(([ui, k]) => [k, ui]));
const DISPONIBLES = SERIES_MAS_O_MENOS.map(k => UI_DE[k]).filter(Boolean);

// La mejor racha va por selección: la global (la de antes) en `mejor`, y cada
// combinación de categorías en `porSeleccion`.
const KEY = "ms_masomenos_v1";
const leerTodo = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
};
const mejorDe = (todo, clave) => Number(clave === "global" ? todo.mejor : todo.porSeleccion?.[clave]) || 0;

const btn = {
  padding:"8px 14px", fontSize:12.5, fontWeight:600, background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

export default function MasOMenos() {
  const { t } = useI18n();
  const cats = useCategoriasJuego("masomenos", DISPONIBLES);
  const pool = useMemo(() => poolMasOMenos(cats.activas.map(k => SERIES_KEY[k])), [cats.activas]);
  const [pareja, setPareja] = useState(() => nuevaPareja(pool));
  const [elegido, setElegido] = useState(null);
  const [racha, setRacha] = useState(0);
  const [todo, setTodo] = useState(leerTodo);
  const mejor = mejorDe(todo, cats.clave);
  // Otra selección es otra partida: racha a cero y pareja del pool nuevo.
  const [clavePrevia, setClavePrevia] = useState(cats.clave);
  if (clavePrevia !== cats.clave) {
    setClavePrevia(cats.clave);
    setPareja(nuevaPareja(pool));
    setElegido(null);
    setRacha(0);
  }
  const fmt = new Intl.NumberFormat(t("common.locale"), { maximumFractionDigits: 1 });

  const acierto = elegido ? aciertaMasOMenos(pareja, elegido) : null;
  const elegir = (p) => {
    if (elegido) return;
    setElegido(p);
    if (aciertaMasOMenos(pareja, p)) {
      const r = racha + 1;
      setRacha(r);
      if (r > mejor) {
        const next = cats.clave === "global"
          ? { ...todo, mejor: r }
          : { ...todo, porSeleccion: { ...todo.porSeleccion, [cats.clave]: r } };
        setTodo(next);
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* modo privado */ }
      }
    }
  };
  const siguiente = () => {
    if (!acierto) setRacha(0);
    setElegido(null);
    setPareja(nuevaPareja(pool));
  };

  return (
    <div style={{ height:"100%", overflowY:"auto", padding:"16px 24px 22px", display:"flex", flexDirection:"column", gap:16,
      borderTop:"1px solid var(--c-line)" }}>
      <SelectorCategorias disponibles={DISPONIBLES} sel={cats.sel} onCambio={cats.cambiar} />
      {!pareja ? <p style={{ margin:0, color:"var(--c-textDim)" }}>{t("games.masomenos.empty")}</p> : <>
      <p style={{ margin:0, fontSize:15, fontWeight:600 }}>
        {t("games.masomenos.question", { serie: pareja[0].serieNombre })}
      </p>

      <div style={{ display:"grid", gap:12, gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))" }}>
        {pareja.map(p => {
          const ganador = elegido && p.pts === Math.max(pareja[0].pts, pareja[1].pts);
          return (
            <button key={p.id} onClick={() => elegir(p)} disabled={!!elegido}
              aria-label={t("games.masomenos.pickAria", { nombre: p.nombre })}
              style={{ display:"flex", flexDirection:"column", alignItems:"flex-start", gap:6, padding:"16px 16px",
                textAlign:"left", cursor: elegido ? "default" : "pointer", color:"var(--c-text)",
                background:"var(--c-surface2)", border:"1px solid",
                borderColor: !elegido ? "var(--c-line)" : ganador ? "var(--c-green)" : "var(--c-red)" }}>
              <span style={{ fontSize:26 }}>{p.bandera}</span>
              <span style={{ fontSize:16, fontWeight:700 }}>{p.nombre}</span>
              <span className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", maxWidth:"100%" }}>{p.equipo}</span>
              <span className="ms-mono" style={{ fontSize:20, fontWeight:700, minHeight:26,
                color: ganador ? "var(--c-green)" : "var(--c-textDim)" }}>
                {elegido ? t("games.masomenos.pts", { pts: fmt.format(p.pts) }) : "?"}
              </span>
            </button>
          );
        })}
      </div>

      {elegido && (
        <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
          <strong style={{ color: acierto ? "var(--c-green)" : "var(--c-red)", fontSize:14 }}>
            {acierto ? t("games.masomenos.right") : t("games.masomenos.wrong")}
          </strong>
          <button onClick={siguiente} style={btn} autoFocus>
            {acierto ? t("games.masomenos.next") : t("games.masomenos.again")}
          </button>
          {!acierto && (
            <span style={{ fontSize:12.5, color:"var(--c-textDim)" }}>
              {t("games.masomenos.final", { n: racha })}{racha && racha >= mejor ? ` · ${t("games.masomenos.record")}` : ""}
            </span>
          )}
        </div>
      )}
      </>}

      <div style={{ display:"flex", gap:18, marginTop:"auto", paddingTop:8, borderTop:"1px solid var(--c-lineSoft)", flexWrap:"wrap" }}>
        {[[t("games.stats.streak"), racha], [t("games.stats.best"), mejor]].map(([l, v]) => (
          <div key={l}>
            <div className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{l}</div>
            <div className="ms-mono" style={{ fontSize:17, fontWeight:700 }}>{v}</div>
          </div>
        ))}
        <p style={{ margin:0, flex:"1 1 260px", fontSize:10.5, color:"var(--c-textMuted)", lineHeight:1.6, alignSelf:"center" }}>
          {t("games.masomenos.note")}
        </p>
      </div>
    </div>
  );
}
