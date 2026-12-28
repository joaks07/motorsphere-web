// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/biografias.js — qué biografía le toca a cada ficha
//
//  Se buscaba solo por código, y los códigos de tres letras se repiten: la ficha
//  de Liam McNeilly (MCN) enseñaba la vida de Marco Candelli, y la de Sebastian
//  Murray (MRR) la de Michael Ruben Rinaldi. Por código solo vale si además
//  comparten nombre o apellido; si no, se busca por el nombre completo.
// ════════════════════════════════════════════════════════════════════════════
import { DRIVER_PROFILES } from "./driverProfiles.js";
import { claveNombre, palabrasNombre } from "./nombres.js";

// Hay biografías escritas bajo un código distinto al de la ficha (NST y STN para
// Noah Strømsted): por el nombre completo se recuperan sin duplicar nada.
const POR_NOMBRE = new Map(Object.values(DRIVER_PROFILES).map((p) => [claveNombre(p.full), p]));

// Basta una palabra: «Mari Boya» es «José María Navalón Boya», y «Cam Waters»,
// «Cameron Waters». Dos personas distintas con el mismo código no comparten ni eso.
const compartenPalabra = (a, b) => {
  const deB = palabrasNombre(b);
  return palabrasNombre(a).some((p) => deB.includes(p));
};

/**
 * @param {string} code   código de la ficha
 * @param {{name:string}} [ficha]
 * @returns {object|null}  el perfil de driverProfiles.js
 */
export function biografiaDe(code, ficha) {
  const porCodigo = DRIVER_PROFILES[code];
  if (porCodigo && (!ficha?.name || compartenPalabra(porCodigo.full, ficha.name))) return porCodigo;
  return POR_NOMBRE.get(claveNombre(ficha?.name)) || null;
}
