// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · ¿Quién ganó?
//  Diez carreras de esta temporada: elige al ganador entre cuatro. Motor en
//  data/quienGano.js; la mejor puntuación se guarda por selección de
//  categorías en el dispositivo.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import {
  preguntasPosibles, categoriasQuienGano, nuevaRonda, esGanador, resumenRonda, PREGUNTAS_RONDA,
} from "../../data/quienGano.js";
import { nombreCategoria } from "../../data/categoriasJuego.js";
import { series as seriesColor } from "../../design/tokens.js";
import { useI18n } from "../../i18n/contexto.js";
import SelectorCategorias from "./SelectorCategorias.jsx";
import { useCategoriasJuego } from "./useCategoriasJuego.js";

const TODAS = preguntasPosibles();
const DISPONIBLES = categoriasQuienGano(TODAS);

const KEY = "ms_quiengano_v1";
const leer = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
};

const btn = {
  padding:"8px 14px", fontSize:12.5, fontWeight:600, background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

export default function QuienGano() {
  const { t } = useI18n();
  const cats = useCategoriasJuego("ganador", DISPONIBLES);
  const preguntas = useMemo(() => TODAS.filter(p => cats.activas.includes(p.cat)), [cats.activas]);
  const [ronda, setRonda] = useState(() => nuevaRonda(preguntas));
  const [respuestas, setRespuestas] = useState([]);   // nombre elegido por pregunta
  const [guardado, setGuardado] = useState(leer);
  const [copiado, setCopiado] = useState(false);

  const [paso, setPaso] = useState(0);
  const [fin, setFin] = useState(false);
  const empezar = (de = preguntas) => { setRonda(nuevaRonda(de)); setRespuestas([]); setPaso(0); setFin(false); };
  const [clavePrevia, setClavePrevia] = useState(cats.clave);
  if (clavePrevia !== cats.clave) {
    setClavePrevia(cats.clave);
    empezar(preguntas);
  }

  const i = paso;
  const actual = ronda[i];
  const elegido = respuestas[i] ?? null;
  const aciertos = respuestas.map((r, j) => esGanador(ronda[j], r));
  const puntos = aciertos.filter(Boolean).length;
  const ultima = i >= ronda.length - 1;
  const terminado = fin;
  const stats = guardado[cats.clave] || { jugadas: 0, mejor: 0, total: 0 };

  const responder = (nombre) => {
    if (elegido || !actual) return;
    setRespuestas(r => [...r, nombre]);
  };
  const siguiente = () => {
    if (!ultima) { setPaso(p => p + 1); return; }
    // Al cerrar la ronda se apunta la marca, una sola vez.
    const s = { jugadas: stats.jugadas + 1, mejor: Math.max(stats.mejor, puntos), total: stats.total + puntos };
    const next = { ...guardado, [cats.clave]: s };
    setGuardado(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* modo privado */ }
    setFin(true);
  };
  const otraRonda = () => empezar();

  const compartir = async () => {
    const ambito = cats.sel ? cats.sel.map(nombreCategoria).join(" + ") : t("games.cats.global");
    const txt = `Motorsphere · ${t("games.ganador.name")} · ${ambito}\n${puntos}/${ronda.length}\n${resumenRonda(aciertos)}`;
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }
    catch { /* sin permiso de portapapeles */ }
  };

  const titulo = (p) => [p.flag, p.gp, p.carrera ? t("games.ganador.race", { n: p.carrera }) : null].filter(Boolean).join(" ");

  return (
    <div style={{ height:"100%", overflowY:"auto", padding:"16px 24px 22px", display:"flex", flexDirection:"column", gap:16,
      borderTop:"1px solid var(--c-line)" }}>
      <SelectorCategorias disponibles={DISPONIBLES} sel={cats.sel} onCambio={cats.cambiar} />

      {!ronda.length && <p style={{ margin:0, color:"var(--c-textDim)" }}>{t("games.ganador.empty")}</p>}

      {!!ronda.length && !terminado && actual && (
        <>
          <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
            <span className="ms-mono" style={{ fontSize:12, color:"var(--c-textDim)" }}>
              {t("games.ganador.progress", { n: i + 1, total: ronda.length })}
            </span>
            <div aria-hidden="true" style={{ display:"flex", gap:3 }}>
              {ronda.map((_, j) => (
                <span key={j} style={{ width:14, height:5, background: j < respuestas.length
                  ? (aciertos[j] ? "var(--c-green)" : "var(--c-red)") : j === i ? "var(--c-gold)" : "var(--c-surface3)" }} />
              ))}
            </div>
            <span className="ms-mono" style={{ marginLeft:"auto", fontSize:12, fontWeight:700 }}>
              {t("games.ganador.score", { n: puntos })}
            </span>
          </div>

          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            <span className="ms-label" style={{ fontSize:9.5, color: seriesColor[actual.cat] || "var(--c-gold)" }}>
              {nombreCategoria(actual.cat)} · {t("games.ganador.round", { n: actual.ronda })}
            </span>
            <p style={{ margin:0, fontSize:17, fontWeight:700 }}>{t("games.ganador.question", { gp: titulo(actual) })}</p>
          </div>

          <div style={{ display:"grid", gap:10, gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))" }}>
            {actual.opciones.map(n => {
              const bueno = esGanador(actual, n);
              const color = !elegido ? "var(--c-line)" : bueno ? "var(--c-green)" : n === elegido ? "var(--c-red)" : "var(--c-line)";
              return (
                <button key={n} onClick={() => responder(n)} disabled={!!elegido}
                  style={{ padding:"14px 14px", textAlign:"left", fontSize:14, fontWeight:600, color:"var(--c-text)",
                    background:"var(--c-surface2)", border:"1px solid", borderColor: color,
                    cursor: elegido ? "default" : "pointer", opacity: elegido && !bueno && n !== elegido ? .55 : 1 }}>
                  {n}{elegido && bueno ? " ✓" : ""}
                </button>
              );
            })}
          </div>

          {elegido && (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              <strong style={{ fontSize:14, color: esGanador(actual, elegido) ? "var(--c-green)" : "var(--c-red)" }}>
                {esGanador(actual, elegido) ? t("games.masomenos.right") : t("games.ganador.wrong", { nombre: actual.ganadores.join(" / ") })}
              </strong>
              <div style={{ fontSize:12, color:"var(--c-textDim)" }}>
                {t("games.ganador.podium")}: {actual.podio.map((g, j) => `${["🥇", "🥈", "🥉"][j]} ${g.join(" / ") || "—"}`).join("  ")}
              </div>
              <div>
                <button onClick={siguiente} style={btn} autoFocus>
                  {ultima ? t("games.ganador.finish") : t("games.masomenos.next")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {terminado && (
        <div style={{ border:"1px solid var(--c-gold)", background:"var(--c-surface2)", padding:"14px 16px",
          display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ fontSize:18, fontWeight:700 }}>{t("games.ganador.final", { n: puntos, total: ronda.length })}</div>
          <div style={{ fontSize:13, color:"var(--c-textDim)" }}>
            {t(`games.ganador.verdict.${puntos >= ronda.length * .8 ? "top" : puntos >= ronda.length * .5 ? "ok" : "low"}`)}
            {puntos > 0 && puntos >= stats.mejor && ` · ${t("games.masomenos.record")}`}
          </div>
          <ol style={{ margin:0, paddingLeft:18, display:"flex", flexDirection:"column", gap:3, fontSize:12.5 }}>
            {ronda.map((p, j) => (
              <li key={p.id}>
                <span style={{ color: aciertos[j] ? "var(--c-green)" : "var(--c-red)" }}>{aciertos[j] ? "✓" : "✗"}</span>{" "}
                {nombreCategoria(p.cat)} · {titulo(p)}: <strong>{p.ganadores.join(" / ")}</strong>
              </li>
            ))}
          </ol>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <button onClick={otraRonda} style={btn}>{t("games.ganador.again")}</button>
            <button onClick={compartir} style={btn}>{copiado ? t("games.copied") : t("games.share")}</button>
          </div>
        </div>
      )}

      <div style={{ display:"flex", gap:18, flexWrap:"wrap", marginTop:"auto", paddingTop:8, borderTop:"1px solid var(--c-lineSoft)" }}>
        {[[t("games.stats.played"), stats.jugadas], [t("games.ganador.bestScore"), `${stats.mejor}/${PREGUNTAS_RONDA}`],
          [t("games.ganador.avg"), stats.jugadas ? (stats.total / stats.jugadas).toFixed(1) : "—"]].map(([l, v]) => (
          <div key={l}>
            <div className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{l}</div>
            <div className="ms-mono" style={{ fontSize:17, fontWeight:700 }}>{v}</div>
          </div>
        ))}
        <p style={{ margin:0, flex:"1 1 260px", fontSize:10.5, color:"var(--c-textMuted)", lineHeight:1.6, alignSelf:"center" }}>
          {t("games.ganador.note")}
        </p>
      </div>
    </div>
  );
}
