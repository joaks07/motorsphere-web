// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/quienGano.js — motor del juego «¿Quién ganó?»
//
//  Una ronda son diez carreras de esta temporada; en cada una hay que elegir al
//  ganador entre cuatro pilotos. Las preguntas salen de los mismos resultados
//  carrera a carrera que puntúan el Fantasy y la porra (RACE_RESULTS_2026), así
//  que crecen solas con cada fin de semana.
//
//  Los que no ganaron se eligen entre los que acabaron en el top 8 de esa misma
//  carrera: con pilotos del fondo de la parrilla la respuesta sería obvia.
//
//  En resistencia y GT el puesto es del coche y lo comparten sus pilotos: la
//  respuesta buena es cualquiera de la tripulación ganadora. Las clases que no
//  son la principal (LMGT3, LMP2 en el WEC…) se quedan fuera: su «1» es el de
//  su clase, no el de la carrera.
// ════════════════════════════════════════════════════════════════════════════
import { RACE_RESULTS_2026 } from "./raceResults.js";
import { SEARCH_DATA } from "./searchData.js";

export const PREGUNTAS_RONDA = 10;
export const OPCIONES = 4;
const DNF = 99;
const TOP_DISTRACTORES = 8;

/**
 * Todas las carreras disputadas que se pueden preguntar.
 * @returns {Array<{id:string, cat:string, gp:string, flag:string, carrera?:number,
 *   ronda:number, ganadores:string[], podio:string[][], otros:string[]}>}
 */
export function preguntasPosibles(resultados = RACE_RESULTS_2026, fichas = SEARCH_DATA) {
  const salida = [];
  for (const [cat, datos] of Object.entries(resultados)) {
    if (!datos?.rounds || !datos.drivers) continue;
    const nombres = new Map(fichas.filter(e => e.type === "piloto" && e.cat === cat && e.code).map(e => [e.code, e.name]));
    datos.rounds.forEach((r, i) => {
      const filas = Object.entries(datos.drivers)
        .filter(([code]) => !datos.clases?.[code])
        .map(([code, pos]) => ({ nombre: nombres.get(code), pos: pos?.[i] }))
        .filter(f => f.nombre && Number.isFinite(f.pos) && f.pos !== DNF);
      const enPuesto = (p) => [...new Set(filas.filter(f => f.pos === p).map(f => f.nombre))];
      const ganadores = enPuesto(1);
      // Sin el ganador en las fichas no hay pregunta: la respuesta buena no
      // podría estar entre las opciones.
      if (!ganadores.length) return;
      const otros = [...new Set(filas.filter(f => f.pos > 1 && f.pos <= TOP_DISTRACTORES)
        .sort((a, b) => a.pos - b.pos).map(f => f.nombre))].filter(n => !ganadores.includes(n));
      if (otros.length < OPCIONES - 1) return;
      salida.push({
        id: `${cat}:${r.key}`, cat, gp: r.gp, flag: r.flag, carrera: r.carrera, ronda: i + 1,
        ganadores, podio: [1, 2, 3].map(enPuesto), otros,
      });
    });
  }
  return salida;
}

/** Categorías con carreras suficientes para una ronda corta (claves de la interfaz). */
export function categoriasQuienGano(preguntas = preguntasPosibles(), minimo = 3) {
  const cuenta = {};
  for (const p of preguntas) cuenta[p.cat] = (cuenta[p.cat] || 0) + 1;
  return Object.keys(cuenta).filter(k => cuenta[k] >= minimo);
}

const barajar = (lista, azar) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/**
 * Una ronda: hasta `n` carreras distintas, cada una con sus cuatro opciones
 * barajadas. `azar` devuelve [0, 1), para poder probarlo.
 */
export function nuevaRonda(preguntas, { n = PREGUNTAS_RONDA, azar = Math.random } = {}) {
  return barajar(preguntas, azar).slice(0, n).map(p => {
    const buena = p.ganadores[Math.floor(azar() * p.ganadores.length)];
    const malas = barajar(p.otros, azar).slice(0, OPCIONES - 1);
    return { ...p, opciones: barajar([buena, ...malas], azar) };
  });
}

export const esGanador = (pregunta, nombre) => pregunta.ganadores.includes(nombre);

/** Resumen para compartir: una casilla por pregunta. */
export const resumenRonda = (aciertos) => aciertos.map(a => (a ? "🟩" : "🟥")).join("");
