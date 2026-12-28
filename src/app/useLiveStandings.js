// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useLiveStandings — clasificación en vivo con caché y fallback
//  Fuentes por serie:
//   · F1                  → Jolpica-F1 (sucesor de Ergast; pilotos + constructores)
//   · MotoGP/Moto2/Moto3  → API no oficial de motogp.com
//  Comportamiento:
//   · Gated tras FLAGS.STANDINGS_LIVE (apagado por defecto — ver flags.js).
//   · Caché en localStorage con marca de tiempo → si la API falla se sirven
//     los últimos datos buenos (status "cached") sin romper la pantalla.
//   · Si tampoco hay caché, status "error" y Standings usa los datos curados.
//  Estados: idle · loading · ready · cached · error
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect } from "react";
import { fetchLiveMotoStandings } from "../services/motogpApi.js";
import { fetchF1Standings } from "../services/jolpicaApi.js";
import { FLAGS } from "../config/flags.js";

const POLL_MS = 5 * 60 * 1000; // 5 min — la clasificación cambia poco entre carreras
const CACHE_PREFIX = "ms_live_standings_";
const MOTO_KEY = { MotoGP: "motogp", Moto2: "moto2", Moto3: "moto3" };

const IDLE = { status: "idle", data: null, error: null, updatedAt: null };

/** @param {string} series */
function readCache(series) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + series);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data?.drivers?.length) return null;
    return parsed; // { data, updatedAt }
  } catch { return null; }
}

/** @param {string} series @param {object} data */
function writeCache(series, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + series, JSON.stringify({ data, updatedAt: Date.now() }));
  } catch { /* almacenamiento lleno o no disponible — no es crítico */ }
}

/**
 * @param {string} series   Serie activa del TopBar (p.ej. "F1", "MotoGP")
 * @param {Array<object>} [staticTeams] Tabla curada de equipos (para heredar colores)
 */
export function useLiveStandings(series, staticTeams) {
  const isF1 = series === "F1";
  const motoKey = MOTO_KEY[series];
  const supported = isF1 || !!motoKey;
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    if (!supported || !FLAGS.STANDINGS_LIVE) { setState(IDLE); return; }
    let cancelled = false;

    async function load() {
      setState(s => ({ ...s, status: s.data ? s.status : "loading" }));
      try {
        const data = isF1
          ? await fetchF1Standings(staticTeams)
          : await fetchLiveMotoStandings(motoKey, staticTeams);
        if (cancelled) return;
        writeCache(series, data);
        setState({ status: "ready", data, error: null, updatedAt: Date.now() });
      } catch (e) {
        if (cancelled) return;
        const cached = readCache(series);
        if (cached) {
          setState({ status: "cached", data: cached.data, error: null, updatedAt: cached.updatedAt });
        } else {
          setState({ status: "error", data: null, error: (e instanceof Error && e.message) || "Error de red", updatedAt: null });
        }
      }
    }

    // Pintado instantáneo desde caché mientras llega la respuesta fresca
    const cached = readCache(series);
    if (cached) setState({ status: "cached", data: cached.data, error: null, updatedAt: cached.updatedAt });
    else setState({ ...IDLE, status: "loading" });

    load();
    const id = setInterval(load, POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
  }, [series, isF1, motoKey, supported, staticTeams]);

  return state;
}
