// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · solapes — qué sesiones chocan entre sí
//
//  Si sigues dos series esto no hace falta: te lo sabes. A partir de ocho, en
//  husos distintos, ya no se lleva en la cabeza — y ahí está el valor, porque
//  es un problema que solo tiene quien usa una app con 51 campeonatos. Una app
//  de F1 no puede ofrecerlo aunque quiera.
//
//  Función ABIERTA, no de pago (decisión del 24/10/2026): enseña en diez
//  segundos para qué sirve Motorsphere, así que vale más como escaparate.
//
//  ── El problema de las duraciones ──────────────────────────────────────────
//  UPCOMING_RACES guarda CUÁNDO empieza cada sesión, nunca cuánto dura. Para
//  saber si dos se pisan hace falta un final, y aquí es fácil inventar datos.
//  Se resuelve en dos niveles, y la diferencia se marca en el resultado:
//
//    1. DURACIÓN LEÍDA: cuando el nombre de la carrera la dice —«24 Horas de
//       Le Mans», «6H Monza»— se usa esa. No es una estimación, es un dato
//       que está en la fuente.
//    2. DURACIÓN SUPUESTA: para el resto, un valor por tipo de sesión. Es una
//       aproximación razonable, no un horario oficial, y cada solape calculado
//       así sale con `aproximado: true` para que la interfaz pueda decirlo.
//
//  Nunca se afirma un final exacto que no tengamos. Un solape «aproximado» es
//  un aviso para que mires los horarios, no una certeza.
// ════════════════════════════════════════════════════════════════════════════
import { UPCOMING_RACES, normRaceSeries } from "./calendar.js";
import { buildSessions } from "./sessionFormats.js";

const MIN = 60000;
const HORA = 3600000;

/**
 * Duraciones supuestas por tipo de sesión, en minutos. Son el formato habitual
 * de la mayoría de campeonatos, no el horario oficial de ninguno.
 */
export const DURACION_SUPUESTA = {
  fp1: 60, fp2: 60, fp3: 60, practice: 60, warmup: 20,
  qualifying: 60, qualifying1: 30, qualifying2: 30, q1: 30, q2: 30,
  sprint: 45, sprintQualifying: 30, sprintShootout: 30,
  race: 120,
};

/** Si el tipo no está en la tabla, se le dan 90 minutos. */
const POR_DEFECTO = 90;

/**
 * ¿Esta sesión es una carrera?
 *
 * No basta con `key === "race"`. Cinco campeonatos —F3, DTM, WorldSBK,
 * MotoAmerica y BSB— disputan DOS carreras por fin de semana, y sus sesiones
 * se llaman «race1» y «race2». Filtrar por el nombre exacto dejaba 18 eventos
 * fuera y hacía que esas cinco series no aparecieran jamás ni en los solapes
 * ni en el calendario exportado.
 *
 * @param {string} key
 */
export const esCarrera = (key) => /^race\d*$/.test(key);

/** Tipos de sesión que cuentan como carrera, para usar de filtro. */
export const TIPOS_CARRERA = ["race", "race1", "race2", "race3"];

/**
 * Las carreras no duran todas lo mismo y usar un único valor daba solapes
 * falsos: con 120 minutos para todo, las carreras de motos —que duran unos
 * 45— se pisaban entre ellas dentro del mismo gran premio.
 * Por familia de campeonato, en minutos.
 */
export const DURACION_CARRERA = {
  MotoGP: 45, Moto2: 45, Moto3: 40, WorldSBK: 35, MotoAmerica: 40,
  BSB: 35, RookiesCup: 30,
  F1: 120, F2: 60, F3: 45, "F1 Academy": 35, FREC: 40, F4: 35,
  IndyCar: 120, IndyNXT: 45, SuperFormula: 60, FormulaE: 50,
  NASCAR: 180, Xfinity: 150, Trucks: 120,
  Supercars: 100, DTM: 60, SuperGT: 180, GTWS: 180,
};

/**
 * Lee la duración declarada en el nombre de una carrera de resistencia.
 * «24 Horas de Le Mans» → 1440 · «6H Monza» → 360 · «12 Hours of Sebring» → 720
 * @param {string} nombre
 * @returns {number|null} minutos, o null si el nombre no dice nada
 */
export function duracionDelNombre(nombre) {
  if (!nombre) return null;
  // «6H», «24 H», «12h» — la hache pegada o separada, en cualquier idioma.
  const corto = nombre.match(/\b(\d{1,2})\s*[Hh]\b/);
  if (corto) return +corto[1] * 60;
  // «24 Horas», «12 Hours», «6 Ore», «24 Heures», «6 Stunden»
  const largo = nombre.match(/\b(\d{1,2})\s*(horas?|hours?|ore|heures?|stunden)\b/i);
  if (largo) return +largo[1] * 60;
  // «90 minutos» / «45 minutes»
  const minutos = nombre.match(/\b(\d{2,3})\s*(minutos?|minutes?|min)\b/i);
  if (minutos) return +minutos[1];
  return null;
}

/**
 * Cuánto dura una sesión y si lo sabemos o lo suponemos.
 * @param {{key: string}} sesion
 * @param {{name?: string}} evento
 * @returns {{minutos: number, leida: boolean}}
 */
export function duracionDe(sesion, evento) {
  if (esCarrera(sesion.key)) {
    // Solo la carrera hereda la duración del nombre: los libres de Le Mans no
    // duran 24 horas.
    const leida = duracionDelNombre(evento.name);
    if (leida) return { minutos: leida, leida: true };
    const porSerie = DURACION_CARRERA[normRaceSeries(evento.series)] ??
                     DURACION_CARRERA[evento.series];
    if (porSerie) return { minutos: porSerie, leida: false };
  }
  return { minutos: DURACION_SUPUESTA[sesion.key] ?? POR_DEFECTO, leida: false };
}

/**
 * Todas las sesiones de una lista de eventos, con principio y final.
 * @param {Array} eventos
 * @param {{tipos?: string[]}} [opciones] tipos de sesión a incluir
 */
export function sesionesDe(eventos, { tipos = null } = {}) {
  const fuera = [];
  for (const ev of eventos) {
    for (const s of buildSessions(ev)) {
      if (tipos && !tipos.includes(s.key)) continue;
      const { minutos, leida } = duracionDe(s, ev);
      fuera.push({
        serie: ev.series, serieKey: normRaceSeries(ev.series),
        evento: ev.name, circuito: ev.circuit, emoji: ev.emoji,
        sesion: s.key, inicio: s.ts, fin: s.ts + minutos * MIN,
        duracionLeida: leida,
      });
    }
  }
  return fuera.sort((a, b) => a.inicio - b.inicio);
}

/**
 * Pares de sesiones que se pisan.
 *
 * Dos sesiones de la MISMA serie nunca se cuentan: si el calendario las pone
 * a la vez es un dato aproximado nuestro, no un conflicto real para quien mira
 * — nadie tiene que elegir entre los libres y la clasificación de la misma
 * categoría.
 *
 * @param {object} [opciones]
 * @param {string[]|null} [opciones.series] claves de serie a mirar; null = todas
 * @param {string[]|null} [opciones.tipos]  tipos de sesión; null = todos
 * @param {number} [opciones.desde]  instante inicial (por defecto, ahora)
 * @param {number} [opciones.dias]   ventana en días hacia delante
 * @param {number} [opciones.minimo] minutos de cruce para contarlo como solape
 * @param {Array}  [opciones.eventos] para los tests
 * @returns {Array<{a,b,desde,hasta,minutos,aproximado}>}
 */
export function solapes({
  series = null, tipos = TIPOS_CARRERA, desde = Date.now(), dias = 30,
  minimo = 5, eventos = UPCOMING_RACES,
} = {}) {
  const hasta = desde + dias * 24 * HORA;
  const enVentana = eventos.filter(e => {
    if (series && !series.includes(normRaceSeries(e.series))) return false;
    // Margen hacia atrás: una carrera de 24 h empezada ayer sigue en curso.
    return e.ts > desde - 2 * 24 * HORA && e.ts < hasta;
  });

  const ss = sesionesDe(enVentana, { tipos }).filter(s => s.fin > desde && s.inicio < hasta);
  const fuera = [];

  // Ordenadas por inicio, basta comparar cada una con las siguientes hasta que
  // una empiece después de que esta acabe: de ahí en adelante no puede haber
  // cruce y se corta.
  for (let i = 0; i < ss.length; i++) {
    for (let j = i + 1; j < ss.length; j++) {
      if (ss[j].inicio >= ss[i].fin) break;
      if (ss[i].serieKey === ss[j].serieKey) continue;
      // Mismo circuito = mismo gran premio. Moto3, Moto2 y MotoGP en Phillip
      // Island no son un conflicto: corren seguidas a propósito y se ven del
      // tirón. Avisar de eso sería ruido que haría ignorar los avisos buenos.
      if (ss[i].circuito && ss[i].circuito === ss[j].circuito) continue;
      const cruceDesde = Math.max(ss[i].inicio, ss[j].inicio);
      const cruceHasta = Math.min(ss[i].fin, ss[j].fin);
      const minutos = Math.round((cruceHasta - cruceDesde) / MIN);
      if (minutos < minimo) continue;
      fuera.push({
        a: ss[i], b: ss[j],
        desde: cruceDesde, hasta: cruceHasta, minutos,
        // Si alguna de las dos duraciones es supuesta, el solape lo es.
        aproximado: !(ss[i].duracionLeida && ss[j].duracionLeida),
      });
    }
  }
  return fuera.sort((x, y) => x.desde - y.desde);
}
