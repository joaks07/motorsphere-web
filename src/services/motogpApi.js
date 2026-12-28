// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · services/motogpApi.js — clasificaciones en vivo de motogp.com
//  ⚠️ API no oficial, sin licencia ni condiciones de uso publicadas (reverse-
//  engineered del propio motogp.com). NO afiliada con Dorna/MotoGP. Ver
//  FLAGS.STANDINGS_LIVE — desactivada por defecto en producción.
//  Cubre MotoGP, Moto2 y Moto3 (única fuente pública verificada en la auditoría;
//  WorldSBK no tiene API pública conocida y no se integra por esta vía).
// ════════════════════════════════════════════════════════════════════════════

import { getJSON as pideJSON } from "./fetchConTimeout.js";
const BASE = "https://api.motogp.pulselive.com/motogp/v1";

const CATEGORY_NAME = { motogp: "MotoGP™", moto2: "Moto2™", moto3: "Moto3™" };


let seasonUuidCache = null;
async function currentSeasonUuid() {
  if (seasonUuidCache) return seasonUuidCache;
  const seasons = await pideJSON(`${BASE}/results/seasons`, { timeoutMs: 8000 });
  const current = seasons.find(s => s.current) || seasons[0];
  if (!current) throw new Error("No se encontró temporada activa");
  seasonUuidCache = current.id;
  return seasonUuidCache;
}

const categoryUuidCache = {};
async function categoryUuidFor(seasonUuid, key) {
  const cacheKey = `${seasonUuid}:${key}`;
  if (categoryUuidCache[cacheKey]) return categoryUuidCache[cacheKey];
  const cats = await pideJSON(`${BASE}/results/categories?seasonUuid=${seasonUuid}`, { timeoutMs: 8000 });
  const found = cats.find(c => c.name === CATEGORY_NAME[key]);
  if (!found) return null;
  categoryUuidCache[cacheKey] = found.id;
  return found.id;
}

function isoToFlag(iso) {
  if (!iso || iso.length !== 2) return "🏁";
  return [...iso.toUpperCase()].map(c => String.fromCodePoint(127397 + c.charCodeAt(0))).join("");
}

// Normaliza la respuesta de /results/standings a la forma que usa Standings.jsx
// ({pos,prev,name,team,flag,pts,wins,podiums} para pilotos). Los "constructores"
// se agregan en cliente sumando puntos/victorias por fabricante — es una
// aproximación (el campeonato oficial de constructores puntúa solo la mejor
// moto por carrera), no una réplica exacta de la tabla oficial de equipos.
function normalize(json, staticTeams) {
  const rows = json?.classification || [];
  const drivers = rows.map(r => ({
    pos: r.position,
    prev: r.position + (r.position_change || 0),
    name: r.rider?.full_name || "—",
    team: r.team?.name || "—",
    flag: isoToFlag(r.rider?.country?.iso),
    pts: r.points ?? 0,
    wins: r.race_wins || 0,
    podiums: r.podiums || 0,
  }));

  const byConstructor = new Map();
  for (const r of rows) {
    const name = r.constructor?.name;
    if (!name) continue;
    const cur = byConstructor.get(name) || { name, pts: 0, wins: 0 };
    cur.pts += r.points || 0;
    cur.wins += r.race_wins || 0;
    byConstructor.set(name, cur);
  }
  const teams = [...byConstructor.values()]
    .sort((a, b) => b.pts - a.pts)
    .map((t, i) => {
      const match = staticTeams?.find(st => st.name === t.name);
      return {
        pos: i + 1, prev: i + 1, name: t.name,
        flag: match?.flag || "🏁",
        pts: Math.round(t.pts * 10) / 10,
        wins: t.wins,
        color: match?.color || "#888888",
      };
    });

  return { drivers, teams };
}

// key: "motogp" | "moto2" | "moto3". staticTeams: array de STANDINGS_DATA[key].teams
// (opcional, solo para heredar colores/bandera reales de la tabla curada existente).
export async function fetchLiveMotoStandings(key, staticTeams) {
  if (!CATEGORY_NAME[key]) throw new Error(`Categoría no soportada: ${key}`);
  const season = await currentSeasonUuid();
  const catUuid = await categoryUuidFor(season, key);
  if (!catUuid) throw new Error(`Categoría "${key}" no disponible esta temporada`);
  const json = await pideJSON(`${BASE}/results/standings?seasonUuid=${season}&categoryUuid=${catUuid}`, { timeoutMs: 8000 });
  return normalize(json, staticTeams);
}
