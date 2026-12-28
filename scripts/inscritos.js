// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/inscritos.js — quién corre cada ronda
//
//  La clasificación dice quién ha puntuado, no quién va a correr: en ella
//  siguen los sustitutos que ya no están y los invitados de una sola carrera,
//  y el Fantasy los dejaba fichar para un fin de semana en el que no corren.
//  La lista de inscritos de cada artículo de temporada tiene una columna
//  «Rounds» con las rondas de cada piloto («1–12, 15–20», «All», «4»).
// ════════════════════════════════════════════════════════════════════════════
import { rejillaDeTabla } from "./comprobar-standings.mjs";
import { clave } from "./standings-fuentes.js";

/**
 * «1–12, 15–20» → [1…12, 15…20]; «All» → "todas"; lo que no se entiende → null.
 * @returns {number[]|"todas"|null}
 */
export function rondasDeTexto(texto) {
  const t = (texto || "").replace(/\[[^\]]*\]/g, "").trim();
  if (/^(all|todas)$/i.test(t)) return "todas";
  const rondas = new Set();
  for (const trozo of t.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
    const rango = trozo.match(/^(\d{1,2})\s*[–-]\s*(\d{1,2})$/);
    if (rango) {
      const [a, b] = [+rango[1], +rango[2]];
      if (b < a || b - a > 40) return null;
      for (let r = a; r <= b; r++) rondas.add(r);
    } else if (/^\d{1,2}$/.test(trozo)) {
      rondas.add(+trozo);
    } else {
      return null;
    }
  }
  return rondas.size ? [...rondas].sort((x, y) => x - y) : null;
}

const ES_PILOTO = /^(drivers?|riders?|driver name|race drivers?)$/i;
const ES_RONDAS = /^rounds?$/i;

/**
 * Rondas de cada piloto según la primera tabla con columnas de piloto y rondas.
 * La cabecera puede ir en dos filas (F1: «Race drivers» arriba y «Rounds»
 * abajo): se busca en las tres primeras.
 * Un piloto que aparece dos veces (cambió de equipo) junta sus rondas.
 *
 * @returns {Record<string, {nombre:string, rondas:number[]|"todas"}>|null}
 *          clave del piloto → rondas; null si no hay tabla reconocible
 */
export function inscritosDeHtml(html) {
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
    if (!/wikitable/.test(m[0].slice(0, 300))) continue;
    const filas = rejillaDeTabla(m[0]);
    let colPiloto = -1, colRondas = -1, inicio = -1;
    for (let i = 0; i < Math.min(3, filas.length); i++) {
      const textos = filas[i].map((c) => c.texto);
      const p = textos.findIndex((x) => ES_PILOTO.test(x));
      const r = textos.findIndex((x) => ES_RONDAS.test(x));
      if (p >= 0) colPiloto = p;
      if (r >= 0) { colRondas = r; inicio = i + 1; }
    }
    if (colPiloto < 0 || colRondas < 0) continue;

    const inscritos = {};
    const anota = (nombreCrudo, textoRondas) => {
      const nombre = (nombreCrudo || "").replace(/\s+R(?:Y)?$/, "").trim();
      const rondas = rondasDeTexto(textoRondas);
      if (!nombre || !rondas || nombre === textoRondas) return;
      const k = clave(nombre);
      const previo = inscritos[k];
      if (!previo) inscritos[k] = { nombre, rondas };
      else if (previo.rondas !== "todas") {
        previo.rondas = rondas === "todas" ? "todas" : [...new Set([...previo.rondas, ...rondas])].sort((x, y) => x - y);
      }
    };
    for (const fila of filas.slice(inicio)) {
      const piloto = fila[colPiloto], rondas = fila[colRondas];
      // F1 pone a los dos pilotos de un equipo en la misma celda, uno por
      // línea, y sus rondas en la de al lado con el mismo orden.
      const nombres = piloto?.lineas || [piloto?.texto];
      const tramos = rondas?.lineas || [rondas?.texto];
      if (nombres.length > 1 && nombres.length === tramos.length) nombres.forEach((n, i) => anota(n, tramos[i]));
      else anota(piloto?.texto, rondas?.texto);
    }
    if (Object.keys(inscritos).length >= 3) return inscritos;
  }
  return null;
}

/** El fichero generado: compacto, una serie por línea. */
export function ficheroInscritos(porSerie) {
  const lineas = Object.entries(porSerie).map(([serie, lista]) => {
    const pilotos = Object.fromEntries(Object.values(lista).map(({ nombre, rondas }) => [nombre, rondas]));
    return `  ${JSON.stringify(serie)}: ${JSON.stringify(pilotos)},`;
  });
  // Sin fecha en la cabecera: con ella, el fichero cambiaría cada semana
  // aunque nadie cambiara de equipo, y el proceso semanal abriría un PR vacío.
  return `// GENERADO por scripts/actualizar-inscritos.mjs. No editar a mano.
//
// Rondas que disputa cada piloto según la lista de inscritos de Wikipedia.
// "todas" = toda la temporada. Lo usa el Fantasy para no dejar fichar a quien
// no corre ese fin de semana (ver data/inscritos.js).
export const INSCRITOS = {
${lineas.join("\n")}
};
`;
}
