// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useFantasyTeam — alineación del Fantasy por jornadas
//
//  Se guarda en localStorage, igual que usePrefs: el juego funciona sin cuenta
//  y sin conexión. Lo guardado es el HISTORIAL de alineaciones con la hora de
//  cada una (ver data/fantasy.js): en cada Gran Premio cuenta la que había al
//  cerrar. La pantalla edita un borrador, que es siempre la última entrada.
//
//  Con sesión iniciada, useAlineacionServidor guarda en Supabase la alineación
//  de la jornada abierta y, al entrar, baja las de las jornadas ya guardadas.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useCallback, useMemo } from "react";
import {
  FANTASY_RULES, PLAZAS_PILOTO,
  buildFantasyAssets, validateLineup, puntuarTemporada, anotarAlineacion,
  cambiosPendientes, sugerirAlineacion, alineacionParaServidor, historialDesdeServidor, mezclarHistorial,
} from "../data/fantasy.js";
import { MODALIDADES } from "../data/codigosFantasy.js";
import { useAlineacionServidor } from "./useAlineacionServidor.js";

const STORE_KEY = "ms_fantasy_v2";
const STORE_V1 = "ms_fantasy_v1";

export const LINEUP_VACIO = Object.fromEntries(
  [...FANTASY_RULES.plazas.map(p => [p.id, null]), ["capitan", null]]
);

/** Una alineación leída de fuera: solo las claves conocidas y solo textos. */
function limpiaLineup(raw) {
  const limpio = { ...LINEUP_VACIO };
  for (const k of Object.keys(LINEUP_VACIO)) {
    if (typeof raw?.[k] === "string") limpio[k] = raw[k];
  }
  return limpio;
}

/** Historial de disco o del servidor, sin fiarse del formato. */
export function limpiaHistorial(raw) {
  const lista = Array.isArray(raw?.historial) ? raw.historial : [];
  return lista
    .filter(e => e && Number.isFinite(e.desde))
    .map(e => ({ desde: e.desde, lineup: limpiaLineup(e.lineup), valida: !!e.valida }))
    .sort((a, b) => a.desde - b.desde);
}

function cargar(assets) {
  try {
    const v2 = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (v2) return limpiaHistorial(v2);
    // La versión anterior guardaba una sola alineación. Se conserva, pero
    // empieza a contar desde ahora: no hereda los puntos de toda la temporada.
    const v1 = JSON.parse(localStorage.getItem(STORE_V1) || "null");
    if (v1 && typeof v1 === "object") {
      const lineup = limpiaLineup(v1);
      return [{ desde: Date.now(), lineup, valida: validateLineup(lineup, assets).ok }];
    }
  } catch { /* formato roto: se empieza de cero */ }
  return [];
}

function guardar(historial) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ historial })); } catch { /* modo privado */ }
}

export function useFantasyTeam() {
  const assets = useMemo(() => buildFantasyAssets(), []);
  const [historial, setHistorial] = useState(() => cargar(assets));

  const lineup = useMemo(() => historial.at(-1)?.lineup || { ...LINEUP_VACIO }, [historial]);
  // Sin jornada abierta (temporada terminada) ya no se puede tocar nada.
  const cerrada = assets.abierta < 0;
  const jornada = cerrada ? null : assets.jornadas[assets.abierta];

  /** Aplica un cambio al borrador y lo apunta en el historial. */
  const editar = useCallback((cambiar) => {
    if (assets.abierta < 0) return;
    setHistorial(prev => {
      const next = cambiar({ ...(prev.at(-1)?.lineup || LINEUP_VACIO) });
      if (next.capitan && !PLAZAS_PILOTO.some(p => next[p] === next.capitan)) next.capitan = null;
      const lista = anotarAlineacion(prev, next, validateLineup(next, assets).ok, Date.now(), assets.jornadas);
      guardar(lista);
      return lista;
    });
  }, [assets]);

  // Lo del servidor manda en las jornadas que conoce; lo local, en el resto.
  const adoptar = useCallback((filas) => {
    setHistorial(prev => {
      const lista = mezclarHistorial(prev, historialDesdeServidor(filas, assets), assets);
      guardar(lista);
      return lista;
    });
  }, [assets]);

  /** Coloca un activo en una plaza. Si ya estaba en otra, se mueve (no se duplica). */
  const asignar = useCallback((plaza, assetId) => editar(next => {
    for (const k of Object.keys(LINEUP_VACIO)) {
      if (k !== "capitan" && next[k] === assetId) next[k] = null;
    }
    next[plaza] = assetId;
    return next;
  }), [editar]);

  const quitar = useCallback((plaza) => editar(next => ({ ...next, [plaza]: null })), [editar]);
  const setCapitan = useCallback((assetId) => editar(next => ({ ...next, capitan: assetId })), [editar]);
  const vaciar = useCallback(() => editar(() => ({ ...LINEUP_VACIO })), [editar]);
  const rellenar = useCallback(() => {
    const sugerida = sugerirAlineacion(assets);
    if (sugerida) editar(() => ({ ...sugerida }));
  }, [assets, editar]);

  const validacion = useMemo(() => validateLineup(lineup, assets), [lineup, assets]);
  const envio = useMemo(
    () => (validacion.ok ? alineacionParaServidor(lineup, assets) : null),
    [validacion.ok, lineup, assets]
  );
  const sync = useAlineacionServidor({
    modalidad: MODALIDADES.f1.codigo, finde: jornada?.finde || null, envio, alBajar: adoptar,
  });
  const cambios = useMemo(() => cambiosPendientes(historial, lineup, assets), [historial, lineup, assets]);
  const puntuacion = useMemo(() => puntuarTemporada(historial, assets), [historial, assets]);

  return { assets, lineup, historial, jornada, cerrada, validacion, cambios, puntuacion,
           asignar, quitar, setCapitan, vaciar, rellenar,
           sync: sync.estado, errorSync: sync.error };
}
