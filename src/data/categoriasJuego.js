// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/categoriasJuego.js — qué categorías entran en cada juego
//
//  Todos los juegos se pueden jugar en «global» (todas las categorías que el
//  juego tiene) o con las que elija el jugador. La selección se guarda por
//  juego en el dispositivo.
//
//  Las categorías van siempre con la clave de la interfaz (F1, MotoGP…), la
//  misma de los circuitos, los resultados y la paleta. Cada juego traduce a la
//  suya si la necesita (STANDINGS_DATA usa f1, motogp…: SERIES_KEY).
//
//  `null` es «global». Una lista vacía no existe: quitar la última categoría
//  vuelve a global, para que nunca quede un juego sin nada que jugar.
// ════════════════════════════════════════════════════════════════════════════
import { SERIES_KEY } from "./seriesKeys.js";
import { STANDINGS_DATA } from "./standings.js";

const CLAVE = "ms_juego_categorias_v1";

/** Nombre corto para el selector. */
export const nombreCategoria = (ui) => {
  const d = STANDINGS_DATA[SERIES_KEY[ui]];
  return d?.short || d?.name || ui;
};

/**
 * Normaliza una selección contra las categorías disponibles: quita las que
 * ya no están y, si no queda ninguna, vuelve a global.
 */
export function normalizarSeleccion(sel, disponibles) {
  if (!Array.isArray(sel)) return null;
  const validas = disponibles.filter(k => sel.includes(k));
  // Elegirlas todas es lo mismo que global: así el reto diario y las
  // estadísticas no se parten en dos según cómo se llegó a ellas.
  return validas.length && validas.length < disponibles.length ? validas : null;
}

/** Marca o desmarca una categoría. */
export function alternarCategoria(sel, ui, disponibles) {
  const actual = sel || [];
  const siguiente = actual.includes(ui) ? actual.filter(k => k !== ui) : [...actual, ui];
  return normalizarSeleccion(siguiente, disponibles);
}

/**
 * Clave estable de una selección, para guardar partidas y estadísticas por
 * separado y para la semilla del reto diario. Va en el orden de `disponibles`,
 * no en el de los clics: F1+MotoGP y MotoGP+F1 son el mismo reto.
 */
export const claveSeleccion = (sel) => (sel ? sel.join("+") : "global");

/** Las categorías que entran en juego con esta selección. */
export const categoriasActivas = (sel, disponibles) => sel || disponibles;

export function leerSeleccion(juego, disponibles) {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    return normalizarSeleccion(v?.[juego], disponibles);
  } catch { return null; }
}

export function guardarSeleccion(juego, sel) {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) || "{}") || {};
    v[juego] = sel;
    localStorage.setItem(CLAVE, JSON.stringify(v));
  } catch { /* modo privado */ }
}
