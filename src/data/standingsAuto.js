// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/standingsAuto.js — une lo escrito a mano con lo revisado
//
//  standings.js guarda lo que la fuente no publica (emoji, baremo, colores) y
//  standings.auto.js, generado y revisado en un PR, lo que sí publica. Viven
//  separados para que la propuesta semanal sea un diff legible en vez de una
//  reescritura de un fichero de 2.000 líneas.
// ════════════════════════════════════════════════════════════════════════════
import { AUTO } from "./standings.auto.js";

/** Aplica lo revisado sobre las series. Curvas y resultados tienen su propia tabla. */
export function conDatosDeFuente(series, auto = AUTO) {
  const salida = { ...series };
  for (const [clave, { curva: _curva, resultados: _resultados, ...datos }] of Object.entries(auto)) {
    if (salida[clave]) salida[clave] = { ...salida[clave], ...datos };
  }
  return salida;
}

/**
 * Lo mismo para las curvas de evolución. `curva: null` significa que no se pudo
 * reconstruir: se retira, porque una curva parada en otra ronda contradice a la
 * tabla, y la pestaña ya sabe mostrar su aviso de «sin datos».
 */
export function curvasConDatosDeFuente(curvas, auto = AUTO) {
  const salida = { ...curvas };
  for (const [clave, datos] of Object.entries(auto)) {
    if (!("curva" in datos)) continue;
    if (datos.curva) salida[clave] = datos.curva;
    else delete salida[clave];
  }
  return salida;
}

/** Lo mismo para los resultados carrera a carrera, que van por categoría de la interfaz. */
export function resultadosConDatosDeFuente(resultados, categorias, auto = AUTO) {
  const salida = { ...resultados };
  for (const [clave, datos] of Object.entries(auto)) {
    if (datos.resultados && categorias[clave]) salida[categorias[clave]] = datos.resultados;
  }
  return salida;
}
