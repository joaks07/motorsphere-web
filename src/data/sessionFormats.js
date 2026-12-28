// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · sessionFormats — desglose de sesiones del fin de semana
//  UPCOMING_RACES solo guarda un timestamp por evento (la sesión de cabecera:
//  la carrera final). Aquí se define, por serie, el resto de sesiones del fin
//  de semana como offset en horas respecto a esa cabecera (offset 0 = carrera
//  final).
//
//  Verificados contra horarios oficiales (2026-08-26):
//   · F1 normal → GP de Italia 2026 (formula1.com)
//   · F1 sprint → GP de Países Bajos 2026 (formula1.com)
//   · MotoGP    → GP de Aragón 2026 (crash.net)
//  El resto de series siguen siendo aproximaciones al formato habitual de cada
//  campeonato: no se han contrastado sesión por sesión con la fuente oficial.
//
//  Al ser offsets relativos a la carrera, un fin de semana adelantado un día
//  —como Azerbaiyán 2026, que corre en sábado— sale bien sin caso especial.
// ════════════════════════════════════════════════════════════════════════════

// Claves de sesión → i18n (session.<key>)
//
// `puntos` marca las sesiones que dan puntos al campeonato:
//   · true                 la sesión reparte su propia tabla de puntos
//                          (carreras, sprints, carreras de clasificación)
//   · { pole: n }          solo la pole puntúa, n puntos
//   · { top: [3, 2, 1] }   puntúan los primeros de la clasificación
// Sale de los mismos baremos que usa scripts/resultados-por-carrera.mjs para
// cuadrar los totales oficiales: si allí una pole suma, aquí está marcada.
// Además, es lo que mira scripts/resultados-pendientes.mjs para saber cuándo
// toca ir a buscar resultados.
const R = true;
export const SESSION_TEMPLATES = {
  F1: [
    { key: "fp1", offsetH: -50.5 },
    { key: "fp2", offsetH: -47 },
    { key: "fp3", offsetH: -26.5 },
    { key: "qualifying", offsetH: -23 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // Offsets tomados del horario oficial del GP de Aragón 2026 (crash.net):
  // vie 10:45 FP1 · vie 15:00 Practice · sáb 10:10 FP2 · sáb 10:50 Q1 ·
  // sáb 11:15 Q2 · sáb 15:00 Sprint · dom 09:40 Warm Up · dom 14:00 carrera.
  MotoGP: [
    { key: "fp1", offsetH: -51.25 },
    { key: "practice", offsetH: -47 },
    { key: "fp2", offsetH: -27.83 },
    { key: "qualifying1", offsetH: -27.16 },
    { key: "qualifying2", offsetH: -26.75 },
    { key: "sprint", offsetH: -23, puntos: R },
    { key: "warmup", offsetH: -4.33 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  Moto2: [
    { key: "fp1", offsetH: -49 },
    { key: "practice", offsetH: -26 },
    { key: "qualifying", offsetH: -24 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  Moto3: [
    { key: "fp1", offsetH: -49 },
    { key: "practice", offsetH: -26 },
    { key: "qualifying", offsetH: -24 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // Las etapas dan puntos, pero dentro de la carrera.
  NASCAR: [
    { key: "qualifying", offsetH: -20 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  IndyCar: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  WEC: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // Sábado: Superpole y carrera 1. Domingo: Superpole Race y carrera 2.
  WorldSBK: [
    { key: "qualifying", offsetH: -25 },
    { key: "race1", offsetH: -22, puntos: R },
    { key: "superpoleRace", offsetH: -3, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  // Cada carrera tiene su clasificación, y los tres primeros puntúan.
  DTM: [
    { key: "qualifying1", offsetH: -28, puntos: { top: [3, 2, 1] } },
    { key: "race1", offsetH: -22, puntos: R },
    { key: "qualifying2", offsetH: -4, puntos: { top: [3, 2, 1] } },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  FormulaE: [
    { key: "qualifying", offsetH: -4, puntos: { pole: 3 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // F2 y F3: libres y clasificación el viernes (la pole de la carrera larga
  // da 2 puntos), sprint el sábado y carrera larga el domingo.
  F2: [
    { key: "practice", offsetH: -47.5 },
    { key: "qualifying", offsetH: -42.5, puntos: { pole: 2 } },
    { key: "sprint", offsetH: -19.5, puntos: R },
    { key: "race", offsetH: 0, puntos: R },
  ],
  F3: [
    { key: "practice", offsetH: -47 },
    { key: "qualifying", offsetH: -43, puntos: { pole: 2 } },
    { key: "sprint", offsetH: -23, puntos: R },
    { key: "race", offsetH: 0, puntos: R },
  ],
  FREC: [
    { key: "qualifying", offsetH: -28, puntos: { pole: 2 } },
    { key: "race1", offsetH: -23, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  F1Academy: [
    { key: "qualifying", offsetH: -45, puntos: { pole: 2 } },
    { key: "race1", offsetH: -22, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  PorscheCup: [
    { key: "qualifying", offsetH: -26 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  SuperFormula: [
    { key: "qualifying", offsetH: -4, puntos: { top: [3, 2, 1] } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  RookiesCup: [
    { key: "qualifying", offsetH: -26 },
    { key: "race1", offsetH: -23, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  GTWS: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  ELMS: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // IMSA reparte puntos por la clasificación además de por la carrera.
  IMSA: [
    { key: "qualifying", offsetH: -24, puntos: R },
    { key: "race", offsetH: 0, puntos: R },
  ],
  Supercars: [
    { key: "qualifying", offsetH: -26 },
    { key: "race1", offsetH: -24, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  // Añadidas 2026-08-16 — formato aproximado por serie (no confirmado sesión
  // por sesión con la fuente oficial, igual que el resto de esta tabla).
  IndyNXT: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  MotoAmerica: [
    { key: "qualifying", offsetH: -24 },
    { key: "race1", offsetH: -22, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  BSB: [
    { key: "qualifying", offsetH: -28 },
    { key: "race1", offsetH: -24, puntos: R },
    { key: "race2", offsetH: -4, puntos: R },
    { key: "race3", offsetH: 0, puntos: R },
  ],
  SuperGT: [
    { key: "qualifying", offsetH: -20, puntos: { pole: 1 } },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // Fines de semana dobles: dos carreras de 4 horas.
  AsianLMS: [
    { key: "qualifying", offsetH: -26, puntos: { pole: 1 } },
    { key: "race1", offsetH: -24, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  Xfinity: [
    { key: "qualifying", offsetH: -20 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  Trucks: [
    { key: "qualifying", offsetH: -20 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // Un rally dura de jueves a domingo; la «carrera» es el Power Stage, el
  // último tramo, que es cuando se decide (general, Super Sunday y Power
  // Stage puntúan los tres ese día).
  WRC: [
    { key: "shakedown", offsetH: -72 },
    { key: "race", offsetH: 0, puntos: R },
  ],
  // La carrera de clasificación del sábado da puntos a los diez primeros.
  MXGP: [
    { key: "qualifyingRace", offsetH: -24, puntos: R },
    { key: "race1", offsetH: -3, puntos: R },
    { key: "race2", offsetH: 0, puntos: R },
  ],
  // Igual en el BTCC: la carrera de clasificación del sábado puntúa.
  BTCC: [
    { key: "qualifyingRace", offsetH: -24, puntos: R },
    { key: "race1", offsetH: -5, puntos: R },
    { key: "race2", offsetH: -3, puntos: R },
    { key: "race3", offsetH: 0, puntos: R },
  ],
};

// Formatos de fin de semana con sprint. No es el formato normal con una
// carrera extra: reordena el fin de semana entero (la clasificación del sprint
// se disputa el viernes y solo hay un libre). Por eso va en su propia tabla y
// no como sesión añadida.
export const SPRINT_TEMPLATES = {
  F1: [
    { key: "fp1", offsetH: -50.5 },
    { key: "sprintQualifying", offsetH: -46.5 },
    { key: "sprint", offsetH: -27, puntos: R },
    { key: "qualifying", offsetH: -23 },
    { key: "race", offsetH: 0, puntos: R },
  ],
};

// Nombres del calendario que no son la clave de la tabla («FIA WEC» → WEC).
const ALIAS = {
  "FIA WEC": "WEC", "Formula E": "FormulaE", "F1 Academy": "F1Academy",
  "GT World Challenge": "GTWS", "Porsche Supercup": "PorscheCup",
  "Rookies Cup": "RookiesCup", "Super Formula": "SuperFormula",
};

const DEFAULT_TEMPLATE = [
  { key: "qualifying", offsetH: -20 },
  { key: "race", offsetH: 0, puntos: R },
];

/**
 * Devuelve las sesiones del evento (serie normalizada + ts de cabecera),
 * ordenadas cronológicamente: [{ key, ts, puntos? }].
 * @param {{ series: string, ts: number, sprint?: boolean }} event
 */
export function buildSessions(event) {
  const serie = ALIAS[event.series] || event.series;
  const template =
    (event.sprint && SPRINT_TEMPLATES[serie]) ||
    SESSION_TEMPLATES[serie] ||
    DEFAULT_TEMPLATE;
  return template
    .map(s => ({ key: s.key, ts: event.ts + s.offsetH * 3600000, ...(s.puntos ? { puntos: s.puntos } : {}) }))
    .sort((a, b) => a.ts - b.ts);
}

/**
 * Próxima sesión (o en curso) de un evento respecto a `now`: la primera cuya
 * hora aún no ha pasado. Si todas pasaron, devuelve la última (la carrera).
 * @param {{ series: string, ts: number, sprint?: boolean }} event
 * @param {number} now
 */
export function nextSession(event, now) {
  const sessions = buildSessions(event);
  return sessions.find(s => s.ts > now) || sessions[sessions.length - 1];
}
