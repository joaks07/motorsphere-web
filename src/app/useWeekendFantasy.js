// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useWeekendFantasy — estado del Fantasy de fin de semana
//  Dos cosas persistidas por separado, porque tienen dueños distintos:
//   · las alineaciones (una por fin de semana)
//   · los resultados que el usuario introduce tras cada carrera
//  Ambas en localStorage: el juego funciona sin cuenta y sin conexión. Con
//  sesión iniciada, useAlineacionServidor guarda la alineación del fin de
//  semana abierto en Supabase (en la modalidad de la partida: la Global o la
//  de una liga con categorías elegidas) y baja las ya guardadas. Los resultados que
//  introduce el usuario NO se sincronizan a propósito: son su marcador
//  personal de ese fin de semana, no un dato compartido.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useCallback, useMemo } from "react";
import {
  WEEKEND_RULES,
  buildWeekends, buildEntrants, weekendActual, abierto, findesDeCategorias,
  validarAlineacion, puntuarAlineacion, resultadosOficiales,
  alineacionGlobalParaServidor, alineacionGlobalDesdeCodigos,
} from "../data/weekendFantasy.js";
import { MODALIDADES } from "../data/codigosFantasy.js";
import { useAlineacionServidor } from "./useAlineacionServidor.js";

const KEY_LINEUPS = "ms_fantasy_weekend_v1";
// La Global conserva la clave de siempre; cada liga personalizada, la suya.
const claveAlineaciones = (modalidad) =>
  modalidad === MODALIDADES.global.codigo ? KEY_LINEUPS : `${KEY_LINEUPS}:${modalidad}`;
const KEY_RESULTS = "ms_weekend_results_v1";

const ALINEACION_VACIA = { pilotos: [], equipos: [], capitan: null };

function leer(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
}
function escribir(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* modo privado */ }
}

/** Normaliza una alineación leída de disco: nunca confiar en el formato guardado. */
function saneaAlineacion(raw) {
  if (!raw || typeof raw !== "object") return { ...ALINEACION_VACIA };
  const arr = (x, n) => (Array.isArray(x) ? x.filter(v => typeof v === "string").slice(0, n) : []);
  return {
    pilotos: arr(raw.pilotos, WEEKEND_RULES.pilotos),
    equipos: arr(raw.equipos, WEEKEND_RULES.equipos),
    capitan: typeof raw.capitan === "string" ? raw.capitan : null,
  };
}

/**
 * @param {object} [o]
 * @param {string} [o.modalidad]          "global" o la de una liga personalizada
 * @param {string[]|null} [o.categorias]  las que juega esa liga; null = todas
 */
export function useWeekendFantasy({ modalidad = MODALIDADES.global.codigo, categorias = null } = {}) {
  const KEY = claveAlineaciones(modalidad);
  const cats = categorias ? categorias.join() : "";
  const weekends = useMemo(() => findesDeCategorias(buildWeekends(), categorias), [cats]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [weekendId, setWeekendId] = useState(() => weekendActual(weekends)?.id || weekends[0]?.id || null);
  const [lineups, setLineups] = useState(() => leer(KEY));
  const [results, setResults] = useState(() => leer(KEY_RESULTS));

  const weekend = useMemo(
    () => weekends.find(w => w.id === weekendId) || null,
    [weekends, weekendId]
  );
  // Se evalúa en cada render a propósito: el fin de semana se cierra solo,
  // con la pantalla abierta, sin esperar a que cambie nada más.
  const cerrado = !abierto(weekend);
  // La lista de inscritos dice quién corre el próximo fin de semana, no quién
  // corrió en uno pasado: en los ya cerrados se puntúa a todos los que hubiera.
  const entrants = useMemo(() => buildEntrants(weekend, { soloInscritos: !cerrado }), [weekend, cerrado]);
  const lineup = useMemo(() => saneaAlineacion(lineups[weekendId]), [lineups, weekendId]);
  // Lo oficial manda sobre lo que hubiera escrito el usuario para esa carrera.
  const oficiales = useMemo(() => resultadosOficiales(weekend), [weekend]);
  const resultados = useMemo(() => ({ ...(results[weekendId] || {}), ...oficiales }), [results, weekendId, oficiales]);

  // Cada fila del servidor es la alineación de un fin de semana: manda sobre
  // la local de ese mismo fin de semana.
  const adoptar = useCallback((filas) => {
    setLineups(prev => {
      const all = { ...prev };
      for (const f of filas) {
        const id = String(f.fecha_domingo).slice(0, 10);
        const w = weekends.find(x => x.id === id);
        if (w) all[id] = alineacionGlobalDesdeCodigos(f, buildEntrants(w, { soloInscritos: false }));
      }
      escribir(KEY, all);
      return all;
    });
  }, [weekends, KEY]);

  const guardarAlineacion = useCallback((next) => {
    // Cerrado el fin de semana, la alineación ya no se toca: ni desde la
    // pantalla ni desde una pestaña que se quedó abierta de antes.
    if (!abierto(weekend)) return;
    setLineups(prev => {
      const all = { ...prev, [weekendId]: next };
      escribir(KEY, all);
      return all;
    });
  }, [weekendId, weekend, KEY]);

  /** Añade o quita un activo. Con la plantilla llena, el nuevo sustituye al primero. */
  const alternar = useCallback((asset) => {
    const campo = asset.tipo === "driver" ? "pilotos" : "equipos";
    const tope = asset.tipo === "driver" ? WEEKEND_RULES.pilotos : WEEKEND_RULES.equipos;
    const actual = lineup[campo];
    let next;
    if (actual.includes(asset.id)) {
      next = { ...lineup, [campo]: actual.filter(id => id !== asset.id) };
    } else {
      const lista = actual.length >= tope ? [...actual.slice(1), asset.id] : [...actual, asset.id];
      next = { ...lineup, [campo]: lista };
    }
    if (next.capitan && !next.pilotos.includes(next.capitan)) next.capitan = null;
    guardarAlineacion(next);
  }, [lineup, guardarAlineacion]);

  const setCapitan = useCallback((id) => guardarAlineacion({ ...lineup, capitan: id }), [lineup, guardarAlineacion]);
  const vaciar = useCallback(() => guardarAlineacion({ ...ALINEACION_VACIA }), [guardarAlineacion]);

  // ── Resultados ────────────────────────────────────────────────────────────
  const actualizarEvento = useCallback((eventKey, patch) => {
    if (oficiales[eventKey]) return;
    setResults(prev => {
      const delFinde = { ...(prev[weekendId] || {}) };
      const actual = delFinde[eventKey] || { orden: [], dnf: [] };
      delFinde[eventKey] = { ...actual, ...patch };
      const all = { ...prev, [weekendId]: delFinde };
      escribir(KEY_RESULTS, all);
      return all;
    });
  }, [weekendId, oficiales]);

  /** Añade al final del orden de llegada, o lo saca si ya estaba. */
  const alternarPuesto = useCallback((eventKey, nombre) => {
    const r = resultados[eventKey] || { orden: [], dnf: [] };
    const orden = r.orden.includes(nombre)
      ? r.orden.filter(n => n !== nombre)
      : [...r.orden, nombre].slice(0, 10);
    actualizarEvento(eventKey, { orden, dnf: (r.dnf || []).filter(n => n !== nombre) });
  }, [resultados, actualizarEvento]);

  const alternarAbandono = useCallback((eventKey, nombre) => {
    const r = resultados[eventKey] || { orden: [], dnf: [] };
    const dnf = (r.dnf || []).includes(nombre)
      ? r.dnf.filter(n => n !== nombre)
      : [...(r.dnf || []), nombre];
    actualizarEvento(eventKey, { dnf, orden: r.orden.filter(n => n !== nombre) });
  }, [resultados, actualizarEvento]);

  const limpiarEvento = useCallback((eventKey) => {
    actualizarEvento(eventKey, { orden: [], dnf: [] });
  }, [actualizarEvento]);

  const validacion = useMemo(() => validarAlineacion(lineup, entrants), [lineup, entrants]);
  const envio = useMemo(
    () => (validacion.ok ? alineacionGlobalParaServidor(lineup, entrants) : null),
    [validacion.ok, lineup, entrants]
  );
  const sync = useAlineacionServidor({
    modalidad, finde: cerrado ? null : weekendId, envio, alBajar: adoptar,
  });
  const puntuacion = useMemo(
    () => puntuarAlineacion(lineup, entrants, resultados, weekend),
    [lineup, entrants, resultados, weekend]
  );

  return {
    weekends, weekend, weekendId, setWeekendId,
    entrants, lineup, resultados, oficiales, cerrado, validacion, puntuacion,
    alternar, setCapitan, vaciar,
    alternarPuesto, alternarAbandono, limpiarEvento,
    sync: sync.estado, errorSync: sync.error,
  };
}
