// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useMinigame — partida del juego de deducción
//  Dos modos: el reto diario (uno por categoría y día, se guarda para que
//  cerrar la pestaña no pierda la partida) y el modo libre (infinito, no se
//  persiste). Las estadísticas y la racha solo cuentan el diario.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useCallback, useMemo, useEffect } from "react";
import {
  INTENTOS, poolDe, retoDelDia, retoAleatorio, comparar, acertado, hoyISO,
} from "../data/minigames.js";

const KEY_PARTIDAS = "ms_minigame_v1";
const KEY_STATS = "ms_minigame_stats_v1";

const leer = (k) => {
  try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v && typeof v === "object" ? v : {}; }
  catch { return {}; }
};
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };

const STATS_VACIAS = { jugadas: 0, ganadas: 0, racha: 0, mejorRacha: 0, ultimaFecha: null };

/**
 * @param {string[]} claves  categorías en juego (claves de STANDINGS_DATA)
 * @param {string} serieKey  clave de guardado de esa selección: partidas y
 *   estadísticas van por separado para cada combinación de categorías.
 */
export function useMinigame(claves, serieKey) {
  const [modo, setModo] = useState("diario");
  const [partidas, setPartidas] = useState(() => leer(KEY_PARTIDAS));
  const [stats, setStats] = useState(() => leer(KEY_STATS));
  const [libre, setLibre] = useState(null);   // { solucion, intentos:[] }
  // Soluciones ya jugadas en modo libre, para no repetir piloto seguido.
  const [vistosLibre, setVistosLibre] = useState([]);

  // serieKey cambia exactamente cuando cambian las claves, y es un texto: se
  // usa de dependencia en vez de la lista, que es nueva en cada render.
  const pool = useMemo(() => poolDe(claves), [serieKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const hoy = hoyISO();
  const solucionDiaria = useMemo(() => retoDelDia(claves, hoy), [serieKey, hoy]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al cambiar de categoría, el modo libre empieza de cero: la solución
  // anterior era de otra parrilla.
  useEffect(() => { setLibre(null); setVistosLibre([]); }, [serieKey]);

  const guardada = partidas[serieKey];
  const partidaDiaria = guardada?.fecha === hoy ? guardada : null;

  const intentosIds = modo === "diario" ? (partidaDiaria?.intentos || []) : (libre?.intentos || []);
  const solucion = modo === "diario" ? solucionDiaria : libre?.solucion || null;

  const filas = useMemo(() => {
    if (!solucion) return [];
    return intentosIds
      .map(id => pool.find(p => p.id === id))
      .filter(Boolean)
      .map(p => ({ piloto: p, pistas: comparar(p, solucion) }));
  }, [intentosIds, pool, solucion]);

  const ganado = filas.some(f => acertado(f.pistas));
  const agotado = !ganado && filas.length >= INTENTOS;
  const terminado = ganado || agotado;

  const registrarStats = useCallback((haGanado) => {
    setStats(prev => {
      const s = { ...STATS_VACIAS, ...(prev[serieKey] || {}) };
      // Una racha se mantiene si el día anterior también se ganó; si se saltó
      // un día o se falló, vuelve a empezar.
      const ayer = hoyISO(new Date(Date.now() - 86400000));
      const seguida = s.ultimaFecha === ayer;
      const next = {
        jugadas: s.jugadas + 1,
        ganadas: s.ganadas + (haGanado ? 1 : 0),
        racha: haGanado ? (seguida ? s.racha + 1 : 1) : 0,
        mejorRacha: Math.max(s.mejorRacha, haGanado ? (seguida ? s.racha + 1 : 1) : 0),
        ultimaFecha: hoy,
      };
      const all = { ...prev, [serieKey]: next };
      escribir(KEY_STATS, all);
      return all;
    });
  }, [serieKey, hoy]);

  const probar = useCallback((piloto) => {
    if (!piloto || terminado) return;
    if (intentosIds.includes(piloto.id)) return;
    const nuevos = [...intentosIds, piloto.id];

    if (modo === "diario") {
      const sol = solucionDiaria;
      const acierta = sol && acertado(comparar(piloto, sol));
      const seAcaba = acierta || nuevos.length >= INTENTOS;
      setPartidas(prev => {
        const all = { ...prev, [serieKey]: { fecha: hoy, intentos: nuevos } };
        escribir(KEY_PARTIDAS, all);
        return all;
      });
      // Las estadísticas se apuntan una sola vez, al cerrarse la partida.
      if (seAcaba && !terminado) registrarStats(!!acierta);
    } else {
      setLibre(l => ({ ...l, intentos: nuevos }));
    }
  }, [modo, terminado, intentosIds, solucionDiaria, serieKey, hoy, registrarStats]);

  const nuevaLibre = useCallback(() => {
    setVistosLibre(prev => {
      const sol = retoAleatorio(claves, prev);
      setLibre({ solucion: sol, intentos: [] });
      // retoAleatorio se reinicia solo cuando ya no quedan pilotos nuevos: en
      // ese caso vuelve a empezar la lista de vistos con el que acaba de salir.
      return prev.includes(sol.id) ? [sol.id] : [...prev, sol.id];
    });
    setModo("libre");
  }, [serieKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarModo = useCallback((m) => {
    if (m === "libre" && !libre) nuevaLibre();
    else setModo(m);
  }, [libre, nuevaLibre]);

  return {
    modo, cambiarModo, nuevaLibre,
    pool, solucion, filas, intentosIds,
    ganado, agotado, terminado,
    restantes: Math.max(0, INTENTOS - filas.length),
    probar,
    stats: { ...STATS_VACIAS, ...(stats[serieKey] || {}) },
    fecha: hoy,
  };
}
