// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/porra.js — la porra del fin de semana
//
//  Se pronostica el podio de la carrera principal de cada fin de semana, solo
//  en las series cuyo resultado oficial llega solo (CATEGORIA_RESULTADOS): así
//  la porra se puntúa sin que nadie apunte nada. Cierra cuando el Fantasy, el
//  viernes a las 00:00 UTC (weekendFantasy.js → cierreDe).
//
//  Puntos: 10 por puesto exacto, 4 por un piloto del podio en otro puesto y 10
//  más si se clavan los tres.
// ════════════════════════════════════════════════════════════════════════════
import { CATEGORIA_RESULTADOS } from "./raceResults.js";
import { buildWeekends, buildEntrants, resultadosOficiales, carrerasDe, abierto, puestoEn, claseDePiloto } from "./weekendFantasy.js";

export const PORRA_PUNTOS = { exacto: 10, enElPodio: 4, pleno: 10 };

/**
 * Las carreras de la porra: un evento por serie y fin de semana, con su cierre.
 * @returns {Array<{key:string, weekend:object, evento:object, claveSerie:string}>}
 */
export function carrerasDePorra(weekends = buildWeekends()) {
  const salida = [];
  for (const w of weekends) {
    for (const ev of w.eventos) {
      if (!CATEGORIA_RESULTADOS[ev.claveSerie]) continue;
      salida.push({ key: ev.key, weekend: w, evento: ev, claveSerie: ev.claveSerie });
    }
  }
  return salida;
}

/** Las abiertas: las del próximo fin de semana que aún no ha cerrado. */
export function porraAbierta(carreras, ahora = Date.now()) {
  const proxima = carreras.find(c => abierto(c.weekend, ahora));
  return proxima ? carreras.filter(c => c.weekend.id === proxima.weekend.id) : [];
}

/**
 * Pilotos entre los que elegir: los inscritos de esa serie ese fin de semana.
 * En resistencia, solo los de la clase principal: el podio es el suyo.
 */
export function candidatos(carrera) {
  const vistos = new Set();
  return buildEntrants(carrera.weekend)
    .pilotos.filter(p => p.claveSerie === carrera.claveSerie && !claseDePiloto(p.claveSerie, p.nombre))
    .filter(p => (vistos.has(p.nombre) ? false : vistos.add(p.nombre)))
    .sort((a, b) => b.precio - a.precio)
    .map(p => p.nombre);
}

/**
 * El podio oficial de la carrera principal (la última del fin de semana si
 * tiene varias), o null si aún no hay resultado. Cada puesto es la lista de
 * quienes lo comparten: uno en monoplazas, la tripulación del coche en GT y
 * resistencia (antes, el «podio» eran los tres pilotos del coche ganador).
 * @returns {string[][]|null}
 */
export function podioOficial(carrera) {
  const r = resultadosOficiales(carrera.weekend)[carrera.key];
  const principal = carrerasDe(r).at(-1);
  // Si falta la última carrera del fin de semana, la que hay es la sprint.
  if (r?.total && principal?.carrera !== r.total) return null;
  if (!principal?.orden?.length) return null;
  const podio = [1, 2, 3].map(p => principal.orden.filter((n, i) => (puestoEn(principal, n) ?? i + 1) === p));
  return podio.every(g => g.length) ? podio : null;
}

/**
 * @param {string[]} pronostico  [1º, 2º, 3º]
 * @param {Array<string|string[]>} podio  el oficial: por puesto, un nombre o
 *   la tripulación que lo comparte. Cada puesto se acierta una sola vez.
 * @returns {{total:number, aciertos:Array<"exacto"|"podio"|null>}}
 */
export function puntuarPorra(pronostico, podio) {
  const grupos = (podio || []).map(g => [].concat(g));
  const elegidos = (pronostico || []).slice(0, 3);
  const aciertos = elegidos.map(() => null);
  const usados = new Set();
  elegidos.forEach((n, i) => {
    if (n && grupos[i]?.includes(n) && !usados.has(i)) { aciertos[i] = "exacto"; usados.add(i); }
  });
  elegidos.forEach((n, i) => {
    if (!n || aciertos[i]) return;
    const j = grupos.findIndex((g, k) => !usados.has(k) && g.includes(n));
    if (j >= 0) { aciertos[i] = "podio"; usados.add(j); }
  });
  const exactos = aciertos.filter(a => a === "exacto").length;
  const total = exactos * PORRA_PUNTOS.exacto
    + aciertos.filter(a => a === "podio").length * PORRA_PUNTOS.enElPodio
    + (exactos === 3 ? PORRA_PUNTOS.pleno : 0);
  return { total, aciertos };
}

/** Un pronóstico vale si tiene tres pilotos distintos. */
export const pronosticoValido = (p) => Array.isArray(p) && p.length === 3 && p.every(Boolean) && new Set(p).size === 3;
