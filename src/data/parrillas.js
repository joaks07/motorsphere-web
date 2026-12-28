// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/parrillas.js — la temporada que viene
//
//  Las parrillas de la temporada siguiente (parrillas.auto.js, de las listas
//  de inscritos de Wikipedia) sirven para dos cosas:
//
//   · La tabla de esa temporada en Clasificación: todos a cero, en el orden de
//     la lista de inscritos (no es una clasificación: nadie ha corrido).
//   · El Fantasy: en cuanto se juega una carrera de esa temporada, se ficha a
//     quien la corre, no a quien corrió la anterior. Un piloto que sube de
//     categoría no se lleva su fuerza: cuenta solo lo que hizo en ESTA
//     categoría. Quien no corrió en ella (novato o recién llegado) sale al
//     precio mínimo, igual que el último de la tabla.
//
//  Sin parrilla publicada de una serie, todo sigue con la de la temporada en
//  curso, como antes.
// ════════════════════════════════════════════════════════════════════════════
import { PARRILLAS, ANIO_PARRILLAS } from "./parrillas.auto.js";
import { CALENDARIO_AUTO } from "./calendario.auto.js";
import { normRaceSeries } from "./calendar.js";
import { claveNombre } from "./nombres.js";
import { temporadaDeDatos } from "./temporadaDeDatos.js";

export { ANIO_PARRILLAS };

/** Pilotos de la parrilla de `anio` de una serie, o null si no está publicada. */
export function parrillaDe(clave, anio = ANIO_PARRILLAS) {
  if (anio !== ANIO_PARRILLAS) return null;
  return PARRILLAS[clave]?.pilotos || null;
}

const nombresDe = (fila) => (fila?.name || "").split(" / ").map((n) => n.trim()).filter(Boolean);
const claveEquipo = (s) => claveNombre(s);

/** Mismo equipo con otro nombre comercial («Oracle Red Bull Racing» / «Red Bull»). */
function buscaEquipo(nombre, equipos) {
  const k = claveEquipo(nombre);
  return equipos.find((t) => claveEquipo(t.name) === k)
    || equipos.find((t) => { const o = claveEquipo(t.name); return o.length > 3 && k.length > 3 && (o.includes(k) || k.includes(o)); })
    || null;
}

/** Carreras de `anio` de una serie de la interfaz (F1, WEC…) en el calendario. */
export function rondasDelCalendario(serieUI, anio = ANIO_PARRILLAS, calendario = CALENDARIO_AUTO) {
  if (!serieUI || calendario.anio !== anio) return null;
  const n = calendario.carreras.filter((c) => normRaceSeries(c.series) === serieUI).length;
  return n || null;
}

/**
 * Tabla de la temporada siguiente, con la forma de las de la temporada en
 * curso para pintarla con los mismos componentes.
 * @param {string} clave         clave de STANDINGS_DATA (f1, wec_hypercar…)
 * @param {object|null} actual   tabla de la temporada en curso (colores, banderas)
 * @param {{porCoches?: boolean, serieUI?: string}} [o]
 * @returns {{season:number, rounds:number|null, pagina:string, drivers?:object[], cars?:object[], teams:object[]}|null}
 */
export function tablaSiguiente(clave, actual = null, { porCoches = false, serieUI } = {}) {
  const pilotos = parrillaDe(clave);
  if (!pilotos?.length) return null;
  const equiposActuales = actual?.teams || [];
  const nombresEquipo = [...new Set(pilotos.map((p) => p.team))];
  const teams = nombresEquipo.map((name) => {
    const antes = buscaEquipo(name, equiposActuales);
    return { pos: "–", name, flag: antes?.flag || "", color: antes?.color, pts: 0, wins: 0 };
  });

  const base = { season: ANIO_PARRILLAS, rounds: rondasDelCalendario(serieUI), pagina: PARRILLAS[clave].pagina, teams };
  if (porCoches) {
    // Un coche por equipo y dorsal, con su tripulación.
    const coches = new Map();
    for (const p of pilotos) {
      const k = `${p.team}#${p.no || ""}`;
      if (!coches.has(k)) coches.set(k, { pos: "–", no: p.no || "", team: p.team, drivers: [], pts: 0, wins: 0, podiums: 0,
        color: buscaEquipo(p.team, equiposActuales)?.color });
      coches.get(k).drivers.push({ name: p.name, flag: p.flag });
    }
    return { ...base, cars: [...coches.values()] };
  }
  return {
    ...base,
    drivers: pilotos.map((p) => ({ pos: "–", name: p.name, team: p.team, flag: p.flag, pts: 0, wins: 0, podiums: 0 })),
  };
}

/**
 * La plantilla con la que se juega un fin de semana del Fantasy de `anio`:
 * la tabla en curso o, si es de la temporada siguiente y su parrilla está
 * publicada, esa parrilla con la fuerza que cada uno tenía EN ESTA SERIE.
 *
 * `pts` es esa fuerza (los puntos de la temporada en curso; 0 si no corrió en
 * ella) y `pos`, su puesto (o detrás de todos), para las series sin puntos.
 * @returns {{drivers: object[], teams: object[], siguiente: boolean}}
 */
export function plantillaDeTemporada(clave, actual, anio) {
  // La parrilla manda en cuanto el fin de semana es de un año posterior al de
  // los datos de la tabla (no al de TEMPORADA: entre el cierre y la primera
  // carrera, la tabla aún es la del año pasado).
  const pilotos = anio > temporadaDeDatos(actual) ? parrillaDe(clave, anio) : null;
  if (!pilotos?.length) return { drivers: actual?.drivers || [], teams: actual?.teams || [], siguiente: false };

  const porNombre = new Map();
  for (const fila of actual?.drivers || []) {
    for (const n of nombresDe(fila)) if (!porNombre.has(claveNombre(n))) porNombre.set(claveNombre(n), fila);
  }
  // Una escudería que ya corría conserva su nombre de la tabla en curso
  // («Trackhouse MotoGP Team», no el del nuevo patrocinador): así mantiene su
  // código del Fantasy, su color y lo que llevan los equipos ya hechos.
  const equiposActuales = actual?.teams || [];
  const nombreEquipo = new Map([...new Set(pilotos.map((p) => p.team))]
    .map((n) => [n, buscaEquipo(n, equiposActuales)]));
  const ultimo = (actual?.drivers?.length || 0) + 1;
  const drivers = pilotos.map((p) => {
    const antes = porNombre.get(claveNombre(p.name));
    return { name: p.name, team: nombreEquipo.get(p.team)?.name || p.team, flag: p.flag || antes?.flag || "🏁",
      pts: Number.isFinite(antes?.pts) ? antes.pts : 0, pos: Number.isFinite(antes?.pos) ? antes.pos : ultimo };
  });
  const vistos = new Set();
  const teams = [...nombreEquipo].filter(([n, antes]) => {
    const k = antes?.name || n;
    return !vistos.has(k) && vistos.add(k);
  }).map(([name, antes]) => ({
    name: antes?.name || name, flag: antes?.flag || "", color: antes?.color,
    pts: Number.isFinite(antes?.pts) ? antes.pts : 0, pos: Number.isFinite(antes?.pos) ? antes.pos : equiposActuales.length + 1,
  }));
  return { drivers, teams, siguiente: true };
}
