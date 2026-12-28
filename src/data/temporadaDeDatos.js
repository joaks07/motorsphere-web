// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/temporadaDeDatos.js — ¿de qué año es esta tabla?
//
//  TEMPORADA (config/temporada.js) dice qué temporada enseña la app; cada
//  tabla de STANDINGS_DATA dice de qué año son SUS datos. Entre el cierre de
//  una temporada y la primera carrera de la siguiente no coinciden: la tabla
//  aún guarda la clasificación final del año pasado. Entonces esa tabla es
//  Histórico, y la temporada en curso de esa serie es su parrilla a cero.
//
//  Las entradas que escribe el proponedor llevan `temporada`. Las escritas a
//  mano en standings.js no: son de TEMPORADA_DATOS_MANUALES. Al ponerlas al
//  día a mano para otra temporada, hay que añadirles `temporada`.
// ════════════════════════════════════════════════════════════════════════════
import { TEMPORADA } from "../config/temporada.js";

export const TEMPORADA_DATOS_MANUALES = 2026;

/** Año de los datos de una tabla de clasificación. */
export function temporadaDeDatos(d) {
  return Number.isFinite(d?.temporada) ? d.temporada : TEMPORADA_DATOS_MANUALES;
}

/** true si la tabla es de una temporada ya cerrada (anterior a TEMPORADA). */
export function esDeTemporadaPasada(d) {
  return !!d && temporadaDeDatos(d) < TEMPORADA;
}
