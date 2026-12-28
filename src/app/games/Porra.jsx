// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · Porra del fin de semana
//  Pronostica el podio de la carrera principal de cada serie; se puntúa sola
//  con el resultado oficial. Reglas en data/porra.js. Se guarda en el
//  dispositivo, como los demás juegos.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import { useI18n } from "../../i18n/contexto.js";
import {
  carrerasDePorra, porraAbierta, candidatos, podioOficial, puntuarPorra, pronosticoValido, PORRA_PUNTOS,
} from "../../data/porra.js";
import { CATEGORIA_RESULTADOS } from "../../data/raceResults.js";
import SelectorCategorias from "./SelectorCategorias.jsx";
import { useCategoriasJuego } from "./useCategoriasJuego.js";

// Categorías de la porra, en el orden de la tabla de resultados.
const DISPONIBLES = [...new Set(Object.values(CATEGORIA_RESULTADOS))];

const CLAVE = "ms_porra_v1";
const leer = () => {
  try { const v = JSON.parse(localStorage.getItem(CLAVE) || "{}"); return v && typeof v === "object" ? v : {}; }
  catch { return {}; }
};

const MEDALLA = ["🥇", "🥈", "🥉"];

function Pronostico({ carrera, valor, onCambio, t }) {
  const opciones = useMemo(() => candidatos(carrera), [carrera]);
  const elegido = valor || ["", "", ""];
  const cambia = (i, nombre) => onCambio(elegido.map((x, j) => (j === i ? nombre : x)));
  return (
    <div style={{ border: "1px solid var(--c-line)", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{carrera.evento.name}</div>
      <div style={{ fontSize: 11, color: "var(--c-textDim)" }}>{carrera.evento.circuit}</div>
      {[0, 1, 2].map(i => (
        <label key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
          <span style={{ width: 22 }}>{MEDALLA[i]}</span>
          <select value={elegido[i]} onChange={e => cambia(i, e.target.value)} aria-label={`${carrera.evento.name} · ${i + 1}º`}
            style={{ flex: 1, padding: "5px 8px", background: "var(--c-surface2)", border: "1px solid var(--c-line)", color: "var(--c-text)", fontSize: 12.5 }}>
            <option value="">{t("porra.elegir")}</option>
            {opciones.map(n => <option key={n} value={n} disabled={elegido.includes(n) && elegido[i] !== n}>{n}</option>)}
          </select>
        </label>
      ))}
      {valor && !pronosticoValido(valor) && (
        <div style={{ fontSize: 11, color: "var(--c-textMuted)" }}>{t("porra.incompleto")}</div>
      )}
    </div>
  );
}

function Resultado({ carrera, pronostico, t }) {
  const podio = podioOficial(carrera);
  const p = podio && pronosticoValido(pronostico) ? puntuarPorra(pronostico, podio) : null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderBottom: "1px solid var(--c-lineSoft)", fontSize: 12.5 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ms-truncate" style={{ fontWeight: 600 }}>{carrera.evento.name}</div>
        <div className="ms-truncate" style={{ fontSize: 11, color: "var(--c-textDim)" }}>
          {pronostico.map((n, i) => (
            <span key={i} style={{ marginRight: 8, color: p?.aciertos[i] === "exacto" ? "var(--c-green)" : p?.aciertos[i] === "podio" ? "var(--c-gold)" : undefined }}>
              {MEDALLA[i]} {n}
            </span>
          ))}
        </div>
        {podio && <div className="ms-truncate" style={{ fontSize: 10.5, color: "var(--c-textMuted)" }}>{t("porra.oficial")}: {podio.map(g => g.join(" / ")).join(" · ")}</div>}
      </div>
      <span className="ms-mono" style={{ fontWeight: 700, color: p ? "var(--c-gold)" : "var(--c-textMuted)" }}>
        {p ? p.total : t("porra.pendiente")}
      </span>
    </div>
  );
}

export default function Porra() {
  const { t } = useI18n();
  const [porra, setPorra] = useState(leer);
  const cats = useCategoriasJuego("porra", DISPONIBLES);
  const todas = useMemo(() => carrerasDePorra(), []);
  // El fin de semana abierto sale de todas las carreras; la selección solo
  // decide cuáles se enseñan. Los pronósticos ya hechos no se borran.
  const carreras = useMemo(
    () => todas.filter(c => cats.activas.includes(CATEGORIA_RESULTADOS[c.claveSerie])),
    [todas, cats.activas]);
  const abiertas = porraAbierta(todas).filter(c => carreras.includes(c));
  const guardar = (key, valor) => setPorra(prev => {
    const siguiente = { ...prev, [key]: valor };
    try { localStorage.setItem(CLAVE, JSON.stringify(siguiente)); } catch { /* modo privado */ }
    return siguiente;
  });

  // Las ya cerradas en las que se pronosticó, de la más reciente a la más antigua.
  const jugadas = carreras.filter(c => pronosticoValido(porra[c.key]) && c.weekend.cierre <= Date.now()).reverse();
  const total = jugadas.reduce((s, c) => {
    const podio = podioOficial(c);
    return s + (podio ? puntuarPorra(porra[c.key], podio).total : 0);
  }, 0);

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
      <SelectorCategorias disponibles={DISPONIBLES} sel={cats.sel} onCambio={cats.cambiar} />
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--c-textDim)", lineHeight: 1.6, maxWidth: "70ch" }}>
        {t("porra.ayuda", { exacto: PORRA_PUNTOS.exacto, podio: PORRA_PUNTOS.enElPodio, pleno: PORRA_PUNTOS.pleno })}
      </p>

      <div className="ms-label" style={{ color: "var(--c-textDim)" }}>
        {abiertas.length
          ? t("porra.abierta", { fecha: new Date(abiertas[0].weekend.cierre).toLocaleString(t("common.locale"), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })
          : t("porra.sinCarreras")}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10 }}>
        {abiertas.map(c => (
          <Pronostico key={c.key} carrera={c} valor={porra[c.key]} onCambio={(v) => guardar(c.key, v)} t={t} />
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("porra.tusPorras")}</span>
        <span className="ms-mono" style={{ fontWeight: 700, color: "var(--c-gold)" }}>{t("porra.total", { n: total })}</span>
      </div>
      <div style={{ border: "1px solid var(--c-line)" }}>
        {!jugadas.length && <div style={{ padding: 14, fontSize: 12.5, color: "var(--c-textDim)" }}>{t("porra.ninguna")}</div>}
        {jugadas.map(c => <Resultado key={c.key} carrera={c} pronostico={porra[c.key]} t={t} />)}
      </div>
    </div>
  );
}
