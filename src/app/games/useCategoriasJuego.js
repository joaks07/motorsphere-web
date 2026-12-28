// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useCategoriasJuego — selección «global / categorías» de un juego
// ════════════════════════════════════════════════════════════════════════════
import { useState, useCallback } from "react";
import {
  leerSeleccion, guardarSeleccion, claveSeleccion, categoriasActivas,
} from "../../data/categoriasJuego.js";

/**
 * Selección de categorías de un juego, guardada en el dispositivo.
 * @param {string} juego  id del juego (clave de guardado)
 * @param {string[]} disponibles  categorías que el juego puede usar (claves de la interfaz)
 */
export function useCategoriasJuego(juego, disponibles) {
  const [sel, setSel] = useState(() => leerSeleccion(juego, disponibles));
  const cambiar = useCallback((nueva) => { setSel(nueva); guardarSeleccion(juego, nueva); }, [juego]);
  return {
    sel,
    clave: claveSeleccion(sel),
    activas: categoriasActivas(sel, disponibles),
    cambiar,
  };
}
