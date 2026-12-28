// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/inscritos.js — ¿corre este piloto el próximo fin de semana?
//
//  Sale de la lista de inscritos (inscritos.auto.js). Esa lista llega hasta la
//  última ronda disputada, no más allá, así que para la siguiente se mira la
//  más reciente que recoge: quien corrió en ella sigue; el sustituto que hizo
//  una carrera hace tres meses, no. La ronda de referencia es la última con la
//  parrilla casi entera (el 90 % de una ronda normal): Wikipedia actualiza las
//  filas de una en una, y con la última ronda a medio rellenar —pasó en MotoGP
//  tras Catar— quince titulares se quedaban fuera. Tampoco la adelanta un
//  sustituto anunciado para una ronda futura.
//
//  Sin datos de una serie, o con un nombre que la lista no conoce, se deja
//  fichar: un nombre escrito distinto no puede expulsar a un titular.
// ════════════════════════════════════════════════════════════════════════════
import { INSCRITOS } from "./inscritos.auto.js";
import { claveNombre } from "./nombres.js";

const UMBRAL = 0.9;

/** Ronda más reciente que la lista recoge con la parrilla casi entera. */
export function rondaDeReferencia(lista) {
  const cuenta = new Map();
  for (const rondas of Object.values(lista)) {
    if (rondas === "todas") continue;
    for (const r of rondas) cuenta.set(r, (cuenta.get(r) || 0) + 1);
  }
  if (!cuenta.size) return null;
  const tamanos = [...cuenta.values()].sort((a, b) => a - b);
  const normal = tamanos[Math.floor(tamanos.length / 2)];
  const llenas = [...cuenta].filter(([, n]) => n >= normal * UMBRAL).map(([r]) => r);
  return Math.max(...llenas);
}

const _cache = new Map();

/**
 * @param {string} serie  clave de STANDINGS_DATA (f1, motogp…)
 * @param {Record<string, number[]|"todas">} [datos]  para los tests
 * @returns {((nombre:string) => boolean) | null}  null si no hay datos de esa serie
 */
export function filtroDeInscritos(serie, datos = INSCRITOS) {
  if (datos === INSCRITOS && _cache.has(serie)) return _cache.get(serie);
  const lista = datos[serie];
  let filtro = null;
  if (lista && Object.keys(lista).length) {
    const ref = rondaDeReferencia(lista);
    const porClave = new Map(Object.entries(lista).map(([n, r]) => [claveNombre(n), r]));
    filtro = (nombre) => {
      const rondas = porClave.get(claveNombre(nombre));
      if (rondas === undefined || rondas === "todas" || ref == null) return true;
      return rondas.some((r) => r >= ref);
    };
  }
  if (datos === INSCRITOS) _cache.set(serie, filtro);
  return filtro;
}
