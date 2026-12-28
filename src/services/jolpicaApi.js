// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · services/jolpicaApi.js — clasificación F1 en vivo (Jolpica)
//  Jolpica-F1 (api.jolpi.ca) es el sucesor comunitario de la API Ergast
//  (cerrada a finales de 2024). Gratuita, sin clave, datos oficiales de F1.
//  Docs: https://github.com/jolpica/jolpica-f1
//  Gated tras FLAGS.STANDINGS_LIVE (misma política que motogpApi.js).
// ════════════════════════════════════════════════════════════════════════════

import { getJSON as pideJSON } from "./fetchConTimeout.js";

const BASE = "https://api.jolpi.ca/ergast/f1";

/** Nacionalidad (gentilicio en inglés, formato Ergast) → bandera emoji. */
const NATIONALITY_FLAG = {
  Italian:"🇮🇹", British:"🇬🇧", Monegasque:"🇲🇨", Dutch:"🇳🇱", Spanish:"🇪🇸",
  Mexican:"🇲🇽", Finnish:"🇫🇮", German:"🇩🇪", French:"🇫🇷", Australian:"🇦🇺",
  Canadian:"🇨🇦", Japanese:"🇯🇵", Thai:"🇹🇭", Chinese:"🇨🇳", Danish:"🇩🇰",
  American:"🇺🇸", Argentine:"🇦🇷", Argentinian:"🇦🇷", Brazilian:"🇧🇷",
  "New Zealander":"🇳🇿", Swedish:"🇸🇪", Swiss:"🇨🇭", Austrian:"🇦🇹",
  Belgian:"🇧🇪", Polish:"🇵🇱", Irish:"🇮🇪", Portuguese:"🇵🇹", Russian:"🇷🇺",
  Indonesian:"🇮🇩", Indian:"🇮🇳", Colombian:"🇨🇴", Venezuelan:"🇻🇪",
};

/**
 * @param {string} url
 * @returns {Promise<any>}
 */

/**
 * Color de equipo: hereda el color de la tabla curada si el nombre coincide
 * (así los constructores en vivo conservan la identidad visual existente).
 * @param {string} apiName
 * @param {Array<{name:string,color?:string,flag?:string}>|undefined} staticTeams
 */
function matchStatic(apiName, staticTeams) {
  if (!apiName || !Array.isArray(staticTeams)) return undefined;
  const norm = (s) => s.toLowerCase().replace(/f1 team|racing|team/g, "").trim();
  return staticTeams.find(t =>
    norm(t.name) && (norm(apiName).includes(norm(t.name)) || norm(t.name).includes(norm(apiName))));
}

/**
 * Clasificación de pilotos F1 en vivo, normalizada a la forma de Standings.jsx.
 * Nota: la API no publica podios ni posición previa — se devuelven como null
 * (la tabla los muestra como "—" / sin movimiento).
 * @param {Array<object>} [staticTeams] STANDINGS_DATA.f1.teams para heredar colores
 */
export async function fetchF1Standings(staticTeams) {
  const [dJson, cJson] = await Promise.all([
    pideJSON(`${BASE}/current/driverstandings.json`, { timeoutMs: 8000 }),
    pideJSON(`${BASE}/current/constructorstandings.json`, { timeoutMs: 8000 }),
  ]);

  const dList = dJson?.MRData?.StandingsTable?.StandingsLists?.[0];
  const cList = cJson?.MRData?.StandingsTable?.StandingsLists?.[0];
  if (!dList?.DriverStandings?.length) throw new Error("Respuesta vacía de Jolpica");

  const drivers = dList.DriverStandings.map(r => ({
    pos: Number(r.position),
    prev: null,
    name: `${r.Driver?.givenName || ""} ${r.Driver?.familyName || ""}`.trim(),
    team: r.Constructors?.[0]?.name || "—",
    flag: NATIONALITY_FLAG[r.Driver?.nationality] || "🏁",
    pts: Number(r.points) || 0,
    wins: Number(r.wins) || 0,
    podiums: null,
  }));

  const teams = (cList?.ConstructorStandings || []).map(r => {
    const match = matchStatic(r.Constructor?.name, /** @type {any} */(staticTeams));
    return {
      pos: Number(r.position),
      prev: null,
      name: r.Constructor?.name || "—",
      flag: match?.flag || NATIONALITY_FLAG[r.Constructor?.nationality] || "🏁",
      pts: Number(r.points) || 0,
      wins: Number(r.wins) || 0,
      color: match?.color || "#888888",
    };
  });

  return {
    drivers, teams,
    season: dList.season,
    round: Number(dList.round) || null,
  };
}
