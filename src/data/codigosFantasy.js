// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/codigosFantasy.js — cómo se llama cada cosa en la base de datos
//
//  La app nombra a los pilotos por su código de tres letras (Fantasy de F1) o
//  por su serie y su nombre (Fantasy global). En la base de datos, un piloto
//  es una persona, aunque corra en dos categorías, y una escudería es la de
//  una categoría concreta. Estos códigos son el puente: los usan la app, el
//  script que carga el catálogo y las alineaciones que viajan al servidor.
// ════════════════════════════════════════════════════════════════════════════
import { claveNombre } from "./nombres.js";

export const MODALIDADES = {
  f1: { codigo: "f1", nombre: "Fórmula 1" },
  global: { codigo: "global", nombre: "Global" },
};

/**
 * Una liga con categorías elegidas juega su propia modalidad: «l_» y doce
 * caracteres al azar, sin relación con el código de la liga, que es secreto
 * (la crea crear_liga() en el servidor).
 */
export const esPersonalizada = (modalidad) => /^l_[a-z0-9]{6,18}$/.test(modalidad || "");

/** «f1»: temporada de F1 con plazas. «finde»: cada fin de semana, una partida. */
export const formatoDe = (modalidad) => (modalidad === "f1" ? "f1" : "finde");

/** «Max Verstappen» → «p:maxverstappen». Una persona, un código. */
export const codigoPiloto = (nombre) => `p:${claveNombre(nombre)}`;

/** Escudería dentro de su categoría: «e:f1:redbull». */
export const codigoEscuderia = (serie, nombre) => `e:${serie}:${claveNombre(nombre)}`;
