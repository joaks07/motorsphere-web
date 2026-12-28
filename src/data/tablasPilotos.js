// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/tablasPilotos.js — qué clasificación corresponde a cada ficha
//
//  Las fichas se organizan por categoría de la interfaz (F4 + Italia) y las
//  clasificaciones por clave (f4_italy). Este es el único sitio que las cruza.
// ════════════════════════════════════════════════════════════════════════════
import { STANDINGS_DATA } from "./standings.js";
import { SUB_STANDINGS_DATA, MULTI_CHAMP } from "./subChampionships.js";
import { SERIES_KEY } from "./seriesKeys.js";
import { claveNombre } from "./nombres.js";
import { PARRILLAS, ANIO_PARRILLAS } from "./parrillas.auto.js";

let _tablas = null;

/**
 * Las clases de resistencia clasifican coches, no pilotos: cada tripulante queda
 * como una fila con los datos de su coche. Quien corrió en dos coches de la
 * misma clase se queda con el mejor, y los coches ya vienen en orden.
 */
export function pilotosDeCoches(coches) {
  const vistos = new Set();
  const filas = [];
  for (const { pos, team, pts, wins, podiums, drivers = [] } of coches) {
    for (const { name, flag } of drivers) {
      const clave = claveNombre(name);
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      filas.push({ pos, name, team, flag, pts, wins, podiums });
    }
  }
  return filas;
}

/** @returns {Array<{cat:string, subcat:string|null, clave:string, datos:object}>} */
export function tablasDePilotos() {
  if (_tablas) return _tablas;
  _tablas = [];
  for (const [cat, clave] of Object.entries(SERIES_KEY)) {
    // Con sub-campeonatos, la tabla de la serie madre no es la que se muestra.
    if (MULTI_CHAMP[cat]) continue;
    const datos = STANDINGS_DATA[clave];
    if (datos?.drivers?.length) _tablas.push({ cat, subcat: null, clave, datos });
  }
  for (const [cat, conf] of Object.entries(MULTI_CHAMP)) {
    for (const [subcat, clave] of Object.entries(conf.standingsKey)) {
      const datos = STANDINGS_DATA[clave] || SUB_STANDINGS_DATA[clave];
      if (datos?.drivers?.length) _tablas.push({ cat, subcat, clave, datos });
      else if (datos?.cars?.length) _tablas.push({ cat, subcat, clave, datos: { ...datos, drivers: pilotosDeCoches(datos.cars) } });
    }
  }
  return _tablas;
}

/**
 * Las parrillas de la temporada siguiente, con la misma forma que
 * tablasDePilotos(): de ahí salen las fichas de quien aún no corre en ninguna
 * tabla (novatos, quien cambia de categoría). Las clases de resistencia van
 * por su sub-campeonato; la parrilla de la serie madre (wec) no se usa si la
 * serie se muestra por clases.
 * @returns {Array<{cat:string, subcat:string|null, clave:string, anio:number, datos:{drivers:object[]}}>}
 */
export function parrillasDePilotos(parrillas = PARRILLAS, anio = ANIO_PARRILLAS) {
  const salida = [];
  for (const [cat, clave] of Object.entries(SERIES_KEY)) {
    if (MULTI_CHAMP[cat] || !parrillas[clave]) continue;
    salida.push({ cat, subcat: null, clave, anio, datos: { drivers: parrillas[clave].pilotos } });
  }
  for (const [cat, conf] of Object.entries(MULTI_CHAMP)) {
    for (const [subcat, clave] of Object.entries(conf.standingsKey)) {
      if (parrillas[clave]) salida.push({ cat, subcat, clave, anio, datos: { drivers: parrillas[clave].pilotos } });
    }
  }
  return salida;
}

/**
 * Categoría de la interfaz de una clave de clasificación: f1 → {cat:"F1"},
 * wec_hypercar → {cat:"WEC", subcat:"Hypercar"}. null si no se muestra.
 */
export function categoriaDeClave(clave) {
  for (const [cat, conf] of Object.entries(MULTI_CHAMP)) {
    const sub = Object.entries(conf.standingsKey).find(([, k]) => k === clave);
    if (sub) return { cat, subcat: sub[0] };
  }
  const cat = Object.entries(SERIES_KEY).find(([c, k]) => k === clave && !MULTI_CHAMP[c])?.[0];
  return cat ? { cat, subcat: null } : null;
}
