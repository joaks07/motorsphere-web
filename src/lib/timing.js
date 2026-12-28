// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · lib/timing.js — generador de cronometraje (simulación)
//  Reescritura limpia del legacy. Determinista por "tick". Funciona para TODAS
//  las series: deriva la parrilla completa de STANDINGS_DATA / SUB_STANDINGS_DATA
//  (misma fuente que la pantalla Standings) para que Live/TimingTower muestren
//  siempre el mismo roster real y completo. SIM_GRID/SEARCH_DATA quedan como
//  último recurso si una serie no tiene datos de clasificación.
// ════════════════════════════════════════════════════════════════════════════
import { SIM_GRID, SIM_CFG } from "../data/timing.js";
import { SEARCH_DATA } from "../data/searchData.js";
import { series as seriesColor } from "../design/tokens.js";
import { STANDINGS_DATA } from "../data/standings.js";
import { SUB_STANDINGS_DATA, MULTI_CHAMP } from "../data/subChampionships.js";
import { SERIES_KEY as STANDINGS_KEY } from "../data/seriesKeys.js";

const DEFAULT_CFG = { lapMs: 95000, laps: 40, unit: "vueltas" };

const PALETTE = ["#E8002D","#003CB2","#CC0000","#0066CC","#FF8C42","#006633","#888888",
  "#FFD700","#00C0FF","#CC0066","#3C3B6E","#00732F","#AA0000","#003399","#009246"];

function stripAccents(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

// Genera un código de 3 letras a partir del apellido (convención habitual de motorsport),
// desambiguando colisiones dentro de la misma parrilla.
function codeFrom(name, used) {
  const clean = stripAccents(name).replace(/[^A-Za-z\s]/g, "");
  const parts = clean.trim().split(/\s+/).filter(Boolean);
  const last  = parts[parts.length - 1] || clean || "XXX";
  const base  = (last.slice(0, 3).toUpperCase()).padEnd(3, "X");
  let code = base, n = 2;
  while (used.has(code)) {
    const suf = String(n);
    code = (base.slice(0, Math.max(1, 3 - suf.length)) + suf).toUpperCase();
    n++;
  }
  used.add(code);
  return code;
}

// Color del equipo (si existe en la tabla de constructores) o color de paleta por índice.
function colorFor(teamName, teams, idx) {
  if (teamName && Array.isArray(teams)) {
    const found = teams.find(t => t.name && (teamName.includes(t.name) || t.name.includes(teamName)));
    if (found?.color) return found.color;
  }
  return PALETTE[idx % PALETTE.length];
}

// Construye la parrilla {code,name,team,col} desde una entrada de STANDINGS_DATA/SUB_STANDINGS_DATA.
// Soporta tanto `drivers` (pilotos individuales) como `cars` (endurance, agrupado por coche).
function gridFromEntry(d) {
  if (Array.isArray(d.cars) && d.cars.length) {
    return d.cars.map((c, i) => ({
      code: `#${c.no}`,
      name: c.drivers?.[0]?.name || c.team,
      team: c.team,
      col:  c.color || PALETTE[i % PALETTE.length],
    }));
  }
  if (Array.isArray(d.drivers) && d.drivers.length) {
    const used = new Set();
    return d.drivers.map((dr, i) => ({
      code: codeFrom(dr.name, used),
      name: dr.name,
      team: dr.team,
      col:  colorFor(dr.team, d.teams, i),
    }));
  }
  return [];
}

function gridFor(cat) {
  const multi = MULTI_CHAMP[cat];
  if (multi) {
    const subKey = multi.standingsKey[multi.subs[0]];
    const entry  = SUB_STANDINGS_DATA[subKey] || STANDINGS_DATA[subKey];
    const grid   = entry ? gridFromEntry(entry) : [];
    if (grid.length) return grid;
  }
  const key   = STANDINGS_KEY[cat];
  const entry = key ? STANDINGS_DATA[key] : null;
  const grid  = entry ? gridFromEntry(entry) : [];
  if (grid.length) return grid;

  if (SIM_GRID[cat]?.length) return SIM_GRID[cat];
  const col = seriesColor[cat] || "#888";
  return SEARCH_DATA
    .filter(d => d.type === "piloto" && d.cat === cat)
    .map(d => ({ code: d.code, name: d.name, team: d.team, col }));
}

export const fmtLap = (ms) => {
  ms = Math.abs(ms);
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
};

export const fmtClock = (ms) => {
  ms = Math.max(0, ms);
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, "0")}`;
};

// Genera el estado de cronometraje para una categoría en un "tick" dado.
export function genTiming(cat, tick = 0) {
  const cfg  = { ...DEFAULT_CFG, ...(SIM_CFG[cat] || {}) };
  const grid = gridFor(cat);
  if (!grid.length) return null;

  const seed   = Math.floor(Date.now() / 3000) + tick;
  const curLap = Math.min(cfg.laps, Math.max(1, Math.round(cfg.laps * 0.62) + (tick % 3)));
  const best0  = cfg.lapMs * 0.984;
  let cum = 0;

  const drivers = grid.map((d, i) => {
    const interval = i === 0 ? 0 : (cfg.lapMs * 0.010) * (0.45 + Math.abs(Math.sin(seed * 1.6 + i * 2.3)));
    cum += interval;
    const last    = cfg.lapMs + Math.sin(seed * 2.1 + i * 1.7) * 240 + i * 30;
    const bestLap = best0 + i * 45 + Math.abs(Math.sin(seed + i)) * 130;
    const sectors = [0, 1, 2].map(s => {
      const r = Math.abs(Math.sin(seed * 3.3 + i * 5 + s * 2.2));
      return r > 0.86 ? "purple" : r > 0.5 ? "green" : "yellow";
    });
    const inPit = Math.abs(Math.sin(seed * 4.1 + i * 7)) > 0.95;
    return {
      pos: i + 1, code: d.code, name: d.name, team: d.team, col: d.col,
      interval: i === 0 ? null : `+${interval.toFixed(3)}`,
      gap:      i === 0 ? null : `+${cum.toFixed(3)}`,
      last: fmtLap(last), bestMs: Math.abs(bestLap), best: fmtLap(bestLap),
      sectors, inPit,
    };
  });

  const fastest = drivers.reduce((a, b) => (b.bestMs < a.bestMs ? b : a), drivers[0]);
  return {
    cat, cfg, drivers, fastest,
    curLap, totalLaps: cfg.laps,
    flag: "green",
    trackTemp: 38 + Math.round(Math.sin(seed * 0.7) * 6),
    airTemp:   24 + Math.round(Math.sin(seed * 0.5) * 3),
    windKph:   8  + Math.round(Math.abs(Math.sin(seed * 0.9)) * 14),
    humidity:  45 + Math.round(Math.sin(seed * 0.6) * 18),
    remainingMs: Math.max(0, (cfg.laps - curLap) * cfg.lapMs),
  };
}
