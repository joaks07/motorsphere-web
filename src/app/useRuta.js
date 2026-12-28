// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useRuta — la pantalla activa, guardada en la URL
//
//  Sustituye al `useState` que tenía shell.jsx. La diferencia es que ahora el
//  cambio de pantalla pasa por history.pushState, y eso trae tres cosas que
//  antes no había: el botón atrás vuelve a la sección anterior en vez de salir
//  de la app, cada sección es enlazable, y el script de Vercel Analytics —que
//  escucha los cambios de pathname— cuenta una página vista por sección.
//
//  No se usa react-router: son ~10 kB y una API grande para lo que aquí es una
//  correspondencia de nueve entradas sin rutas anidadas ni parámetros. Si algún
//  día hay rutas con parámetros (/driver/:code), replantearlo.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { rutaDe, pantallaDe, PANTALLA_POR_DEFECTO } from "./rutas.js";

/** Lee la pantalla que toca según la dirección actual. */
function pantallaActual() {
  if (typeof window === "undefined") return PANTALLA_POR_DEFECTO;
  return pantallaDe(window.location.pathname, window.location.search) || PANTALLA_POR_DEFECTO;
}

/**
 * @returns {[string, (id: string, opciones?: {reemplazar?: boolean}) => void]}
 */
export function useRuta() {
  const [activa, setActiva] = useState(pantallaActual);

  // El botón atrás/adelante del navegador cambia la dirección sin avisar a
  // React; popstate es quien lo cuenta.
  useEffect(() => {
    const alVolver = () => setActiva(pantallaActual());
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  // Enlaces antiguos «/?screen=map&circuit=ID»: se normalizan a «/map?circuit=ID»
  // con replaceState, para no dejar una entrada basura en el historial ni que
  // la analítica cuente dos direcciones distintas por la misma pantalla.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viejo = params.get("screen");
    if (!viejo) return;
    const destino = pantallaDe(window.location.pathname, window.location.search);
    if (!destino) return;
    params.delete("screen");
    const cola = params.toString();
    window.history.replaceState({}, "", rutaDe(destino) + (cola ? `?${cola}` : ""));
  }, []);

  const ir = useCallback((id, { reemplazar = false } = {}) => {
    setActiva(id);
    const destino = rutaDe(id);
    // Cambiar de sección descarta los parámetros de la anterior: ?circuit=
    // pertenece a /map y arrastrarlo a /tv no significa nada.
    if (window.location.pathname === destino && !window.location.search) return;
    window.history[reemplazar ? "replaceState" : "pushState"]({}, "", destino);
  }, []);

  return [activa, ir];
}
