// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/archivo-temporada.js — guardar una temporada cerrada
//
//  Lógica sin red de cerrar-temporada.mjs: convierte las clasificaciones
//  finales (STANDINGS_DATA) en entradas de SEASON_ARCHIVE, con el formato de
//  la pestaña Histórico (ver src/data/seasonArchive.js).
// ════════════════════════════════════════════════════════════════════════════

const FILA_PILOTO = ({ pos, name, team, flag, pts, wins, podiums }) =>
  ({ pos, name, ...(team ? { team } : {}), ...(flag ? { flag } : {}), pts: pts ?? null, ...(wins != null ? { wins } : {}), ...(podiums != null ? { podiums } : {}) });
const FILA_EQUIPO = ({ pos, name, flag, pts, wins, color }) =>
  ({ pos, name, ...(flag ? { flag } : {}), pts: pts ?? null, ...(wins != null ? { wins } : {}), ...(color ? { color } : {}) });

/**
 * @param {Record<string, object>} standings  STANDINGS_DATA
 * @param {number} anio
 * @param {{todas?: boolean}} [o]  todas: también las que no han terminado
 * @returns {{archivo: Record<string, Record<number, object>>, sinTerminar: string[]}}
 */
export function archivoDeTemporada(standings, anio, { todas = false } = {}) {
  const archivo = {};
  const sinTerminar = [];
  for (const [serie, d] of Object.entries(standings)) {
    if (!d?.drivers?.length) continue;
    const terminada = d.done != null && d.rounds != null && d.done >= d.rounds;
    if (!terminada && !todas) { sinTerminar.push(`${serie} (${d.done ?? "?"}/${d.rounds ?? "?"})`); continue; }
    archivo[serie] = {
      [anio]: {
        rounds: d.rounds ?? null,
        source: `Clasificación final ${anio} de Motorsphere (${d.source || "Wikipedia y fuentes oficiales"})`,
        drivers: d.drivers.map(FILA_PILOTO),
        ...(d.teams?.length ? { teams: d.teams.map(FILA_EQUIPO) } : {}),
      },
    };
  }
  return { archivo, sinTerminar };
}

/** Junta lo nuevo con lo que ya había: otro año de la misma serie no se pierde. */
export function juntarArchivo(previo, nuevo) {
  const salida = { ...previo };
  for (const [serie, anios] of Object.entries(nuevo)) salida[serie] = { ...(previo[serie] || {}), ...anios };
  return salida;
}

/** El fichero src/data/seasonArchive.auto.js. */
export function ficheroDeArchivo(archivo) {
  const series = Object.entries(archivo).map(([serie, anios]) => `  ${serie}: {\n${Object.entries(anios).map(([anio, t]) =>
    `    ${anio}: {\n      rounds: ${JSON.stringify(t.rounds)},\n      source: ${JSON.stringify(t.source)},\n` +
    `      drivers: [\n${t.drivers.map(f => `        ${JSON.stringify(f)},`).join("\n")}\n      ],\n` +
    (t.teams ? `      teams: [\n${t.teams.map(f => `        ${JSON.stringify(f)},`).join("\n")}\n      ],\n` : "") +
    `    },`).join("\n")}\n  },`);
  return `// GENERADO por scripts/cerrar-temporada.mjs. No editar a mano: las
// clasificaciones finales de cada temporada cerrada, para la pestaña Histórico.
export const ARCHIVO_AUTO = {
${series.join("\n")}
};
`;
}

// El palmarés de algunas series se lleva con otra clave que su tabla archivada
// (el de ELMS es el de LMP2, su clase principal).
export const TABLA_DEL_PALMARES = { elms: "elms_lmp2", asian_lms: "asian_lmp2" };

/** El campeón de una tabla final o, en resistencia, su tripulación: todos los
 *  que comparten el primer puesto. */
export function campeonDeTabla(t) {
  const primeros = (t?.drivers || []).filter((f) => f.pos === 1 && f.name);
  const c = primeros[0];
  if (!c) return null;
  return { d: primeros.map((f) => f.name).join(" / "), n: c.flag || "🏁", t: (c.team || "").replace(/\s+#\S+$/, ""), w: c.wins ?? null };
}

/**
 * @param {Record<string, Record<number, {drivers: object[]}>>} archivo
 * @param {Record<string, Array<{y:number, d:string}>>} manual  PALMARES_MANUAL
 * @param {(a:string, b:string) => boolean} mismo  mismoCampeon
 */
export function correccionesDePalmares(archivo, manual, mismo) {
  const salida = {};
  for (const [serie, lista] of Object.entries(manual)) {
    if (!lista?.length) continue;
    for (const [y, t] of Object.entries(archivo[TABLA_DEL_PALMARES[serie] || serie] || {})) {
      const c = campeonDeTabla(t);
      if (!c) continue;
      const escrito = lista.find((e) => e.y === +y);
      if (escrito && mismo(c.d, escrito.d)) continue;
      (salida[serie] ||= {})[y] = c;
    }
  }
  return salida;
}

/** Une correcciones: las de `nuevas` mandan en sus años. */
export function juntarCorrecciones(previas, nuevas) {
  const salida = {};
  for (const serie of new Set([...Object.keys(previas || {}), ...Object.keys(nuevas || {})])) {
    salida[serie] = { ...(previas?.[serie] || {}), ...(nuevas?.[serie] || {}) };
  }
  return salida;
}

export function ficheroDePalmares(correcciones) {
  const lineas = Object.keys(correcciones).sort().map((serie) =>
    `  ${JSON.stringify(serie)}: ${JSON.stringify(correcciones[serie])},`);
  return `// GENERADO por scripts/archivar-temporada.mjs. No editar a mano.
//
// Campeones del Histórico (tablas finales de Wikipedia, CC BY-SA 4.0) que
// corrigen o completan el palmarés escrito a mano (ver data/palmares.js).
export const PALMARES_CORREGIDO = {
${lineas.join("\n")}
};
`;
}
