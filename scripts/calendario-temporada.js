// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/calendario-temporada.js — calendario de una temporada
//
//  Lógica sin red de actualizar-calendario.mjs: convierte las citas que se
//  leen de cada artículo de temporada de Wikipedia (fichas-circuitos.js →
//  citasDeTemporada) en carreras con el formato de UPCOMING_RACES.
//
//  HORA: los calendarios de temporada traen el día, casi nunca la hora. Se
//  pone la hora local típica de cada serie, pasada a UTC con la longitud del
//  circuito (hora solar: una F1 a media tarde en Las Vegas no puede salir a
//  las 5 de la mañana). Sin circuito conocido, una hora UTC típica. La
//  carrera se marca con
//  `horaAprox: true` para que la app diga «hora por confirmar» en vez de
//  inventarse una hora exacta. Lo que sí importa del día: el Fantasy cierra el
//  viernes a las 00:00 UTC, y eso no depende de la hora del domingo.
// ════════════════════════════════════════════════════════════════════════════
import { SERIES_KEY } from "../src/data/seriesKeys.js";
import { RACE_SERIES_KEY } from "../src/data/calendar.js";

// Clave de serie de la interfaz → nombre con el que va en UPCOMING_RACES.
const NOMBRE_EN_CALENDARIO = Object.fromEntries(Object.entries(RACE_SERIES_KEY).map(([visible, ui]) => [ui, visible]));

/** clave de STANDINGS_DATA → nombre de serie en UPCOMING_RACES («gtws» → «GT World Challenge»). */
export const SERIE_DE_CLAVE = Object.fromEntries(
  Object.entries(SERIES_KEY).map(([ui, clave]) => [clave, NOMBRE_EN_CALENDARIO[ui] || ui]));

/** Hora local típica de la carrera principal (hora solar del circuito). */
export const HORA_LOCAL = {
  f1: 15, f2: 11, f3: 10, f1_academy: 12, frec: 12, porsche_cup: 10,
  motogp: 14, moto2: 12, moto3: 11, rookies_cup: 12, worldsbk: 14, bsb: 15, motoamerica: 14,
  nascar: 15, xfinity: 15, trucks: 15, indycar: 13, indynxt: 11,
  wec: 13, imsa: 14, elms: 12, asian_lms: 12, gtws: 14, dtm: 13,
  supercars: 14, supergt: 14, super_formula: 14, formula_e: 15,
  wrc: 12, mxgp: 15, btcc: 15,
};

/** Hora típica en UTC, cuando no se sabe dónde está el circuito. */
export const HORA_TIPICA = {
  f1: 13, f2: 9, f3: 8, f1_academy: 10, frec: 10, porsche_cup: 8,
  motogp: 12, moto2: 10, moto3: 9, rookies_cup: 10, worldsbk: 12, bsb: 13, motoamerica: 19,
  nascar: 19, xfinity: 19, trucks: 19, indycar: 19, indynxt: 17,
  wec: 12, imsa: 18, elms: 11, asian_lms: 10, gtws: 13, dtm: 12,
  supercars: 4, supergt: 5, super_formula: 5, formula_e: 14,
  wrc: 11, mxgp: 13, btcc: 14,
};

const EMOJI = (clave) =>
  /^(motogp|moto2|moto3|rookies_cup|worldsbk|bsb|motoamerica|mxgp)$/.test(clave) ? "🏍️"
    : clave === "wrc" ? "🚙"
    : /^(nascar|xfinity)$/.test(clave) ? "🏁"
    : clave === "trucks" ? "🛻"
    : /^(wec|imsa|elms|asian_lms)$/.test(clave) ? "⏱️"
    : clave === "formula_e" ? "⚡"
    : "🏎️";

const limpia = (t) => (t || "").replace(/\s+/g, " ").replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+,/g, ",").trim();
// NASCAR marca el tipo de pista con una letra delante: «O Chicagoland Speedway».
const sinTipoDePista = (t) => t.replace(/^[ORSD]\s+(?=[A-Z])/, "");
// Lo que no es una carrera: test de pretemporada.
const NO_ES_CARRERA = /\b(prologue|test(ing)?|shakedown)\b/i;
/** El nombre de la carrera, si lo que trae la tabla lo es (no «1» ni «Race 2»). */
const nombreValido = (e) => !!e && !/^\d+$/.test(e) && !/^(race|round|r)\s*\d*$/i.test(e);

/**
 * Las carreras de una serie a partir de sus citas.
 * @param {string} clave  de STANDINGS_DATA
 * @param {Array<{fecha:string, nombre:string, evento?:string, circuito?:string, lon?:number}>} citas  ya juntadas por fin de semana
 * @param {number} anio
 * @returns {object[]} con el formato de UPCOMING_RACES
 */
export function carrerasDeSerie(clave, citas, anio) {
  const serie = SERIE_DE_CLAVE[clave];
  if (!serie) return [];
  const horaUtc = (lon) => (lon == null
    ? HORA_TIPICA[clave] ?? 12
    : Math.round(((HORA_LOCAL[clave] ?? 14) - lon / 15) * 2) / 2);
  const ordenadas = [...citas].filter(c => !NO_ES_CARRERA.test(c.evento || "")).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return ordenadas.map((c, i) => {
    const [a, m, d] = c.fecha.split("-").map(Number);
    const circuito = sinTipoDePista(limpia(c.circuito || c.nombre));
    const evento = limpia(c.evento);
    return {
      key: `${clave}_${String(a).slice(2)}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`,
      emoji: i === ordenadas.length - 1 ? "🏆" : EMOJI(clave),
      series: serie,
      name: nombreValido(evento) ? evento : `${serie} – ${circuito}`,
      circuit: circuito,
      ts: Date.UTC(a, m - 1, d, 0, 0, 0) + horaUtc(c.lon) * 3600000,
      horaAprox: true,
      temporada: anio,
    };
  });
}

/**
 * Quita las que ya están en el calendario escrito a mano (misma serie, dos
 * días de margen): esas tienen hora de verdad y mandan.
 */
export function sinRepetidas(carreras, existentes) {
  const dia = 86400000;
  return carreras.filter(c => !existentes.some(e => e.series === c.series && Math.abs(e.ts - c.ts) <= 2 * dia));
}

/** El fichero src/data/calendario.auto.js. */
export function ficheroDeCalendario(anio, carreras, hoy) {
  const lineas = carreras
    .sort((a, b) => a.ts - b.ts)
    .map(c => `    ${JSON.stringify(c).replace(/"ts":(\d+)/, (_, n) => `"ts":${n}`)},`);
  return `// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/calendario.auto.js — GENERADO, no editar a mano
//
//  Calendario de la temporada ${anio} leído de los artículos de temporada de
//  Wikipedia con scripts/actualizar-calendario.mjs --anio ${anio} --escribir.
//  Las horas son aproximadas (horaAprox): los calendarios traen el día, no la
//  hora. Una carrera escrita a mano en calendar.js con hora de verdad manda
//  sobre la de aquí.
// ════════════════════════════════════════════════════════════════════════════
export const CALENDARIO_AUTO = {
  anio: ${anio},
  generado: "${hoy}",
  carreras: [
${lineas.join("\n")}
  ],
};
`;
}
