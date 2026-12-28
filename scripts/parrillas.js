// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/parrillas.js — quién corre la temporada que viene
//
//  Lógica sin red de actualizar-parrillas.mjs. Lee la tabla de inscritos
//  («Teams and drivers», «Entries»…) del artículo de una temporada que aún no
//  ha empezado y devuelve piloto, equipo, bandera y dorsal.
//
//  Es lo que necesitan la tabla de la temporada siguiente (todos a cero) y el
//  Fantasy: sin esto, la pretemporada ofrece la parrilla del año anterior, con
//  quien se ha retirado dentro y los novatos fuera.
//
//  Lo que la página aún no sabe se queda fuera: un volante «TBA» no es un
//  piloto, y una tabla con menos de MIN_PILOTOS no es una parrilla.
// ════════════════════════════════════════════════════════════════════════════
import { rejillaDeTabla } from "./comprobar-standings.mjs";
import { banderaDe, clave, normalizaEquipo, sinMarcas } from "./standings-fuentes.js";

export const MIN_PILOTOS = 6;

const ES_PILOTO = /^(drivers?|riders?|driver\(s\)|rider\(s\)|race drivers?|driver name|rider name|drivers? name)$/i;
const ES_EQUIPO = /^(teams?|entrants?|team name|entrant name|entrant\s*\/\s*team|team\s*\/\s*entrant)$/i;
const ES_CONSTRUCTOR = /^(constructors?)$/i;
const ES_DORSAL = /^(no\.?|car no\.?|#|number)$/i;
const POR_CONFIRMAR = /^(tba|tbc|tbd|to be (announced|confirmed|determined)|vacant|n\/?a|—|-|\?)$/i;

/** Secciones donde suele estar la lista de inscritos, por orden de preferencia. */
export const SECCIONES_INSCRITOS = [
  "Teams_and_drivers", "Teams_and_riders", "Entries", "Entry_list", "Drivers_and_teams", "Teams", "Confirmed_entries",
];

/** «Lando Norris R», «Max Verstappen[a]» → el nombre. */
export function limpiaNombre(texto) {
  return sinMarcas((texto || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s+\((R|Y|G|S|B|PA|Am|Pro)\)$/i, "")
    .replace(/\s+/g, " "));
}

/**
 * La primera tabla de inscritos reconocible del trozo de HTML.
 * @param {string} html
 * @param {{equipoDe?: "constructor"|"equipo"}} [o]  F1 nombra a sus equipos
 *   por constructor («McLaren»), no por entrant («McLaren Formula 1 Team»).
 * @returns {Array<{name:string, team:string, flag:string, no?:string}>|null}
 */
export function parrillaDeHtml(html, { equipoDe = "equipo" } = {}) {
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
    if (!/wikitable/.test(m[0].slice(0, 300))) continue;
    const filas = rejillaDeTabla(m[0]);
    let colPiloto = -1, colEquipo = -1, colConstructor = -1, colDorsal = -1, inicio = -1;
    // La cabecera puede ir en dos o tres filas (F1: «Race drivers» arriba,
    // «No.» y «Driver name» debajo).
    // Encima puede haber un rótulo que ocupa todo el ancho («Full season
    // entries», «Championship entries»): se salta hasta dar con la cabecera.
    for (let i = 0; i < Math.min(3, filas.length); i++) {
      const textos = filas[i].map((c) => limpiaNombre(c.texto));
      const esCabecera = textos.some((x) => ES_PILOTO.test(x) || ES_EQUIPO.test(x) || ES_CONSTRUCTOR.test(x));
      if (!esCabecera) { if (inicio >= 0) break; continue; }
      textos.forEach((x, j) => {
        if (ES_PILOTO.test(x)) colPiloto = j;
        else if (ES_EQUIPO.test(x) && colEquipo < 0) colEquipo = j;
        else if (ES_CONSTRUCTOR.test(x) && colConstructor < 0) colConstructor = j;
        else if (ES_DORSAL.test(x)) colDorsal = j;
      });
      inicio = i + 1;
    }
    const colTeam = equipoDe === "constructor" && colConstructor >= 0 ? colConstructor : colEquipo >= 0 ? colEquipo : colConstructor;
    if (colPiloto < 0 || colTeam < 0) continue;

    const pilotos = [];
    const vistos = new Set();
    const anota = (nombreCrudo, celda, equipo, dorsal) => {
      // NASCAR pone detrás en cuántas carreras: «Jeffrey Earnhardt 6», «Ross
      // Chastain TBA». Sin eso, «TBA 27» se queda en un hueco por confirmar.
      const name = limpiaNombre(nombreCrudo).replace(/\s+(\d+|TB[ACD])$/i, "");
      if (!name || POR_CONFIRMAR.test(name) || /^\d+$/.test(name) || !/\p{L}/u.test(name)) return;
      if (vistos.has(clave(name))) return;   // cambió de equipo: se queda el primero
      vistos.add(clave(name));
      pilotos.push({ name, team: equipo, flag: banderaDe(celda?.pais) || "🏁", ...(dorsal ? { no: dorsal } : {}) });
    };
    for (const fila of filas.slice(inicio)) {
      const celda = fila[colPiloto];
      const equipo = normalizaEquipo(limpiaNombre(fila[colTeam]?.texto || ""));
      if (!celda || !equipo || POR_CONFIRMAR.test(equipo)) continue;
      // Una fila de subtítulo que ocupa toda la tabla («Constructor Entries» en
      // la BTCC): la misma celda se lee como piloto y como equipo.
      if (limpiaNombre(celda.texto || "") === limpiaNombre(fila[colTeam]?.texto || "")) continue;
      // Dos pilotos en la misma celda, uno por línea (F1), con sus dorsales y
      // banderas en el mismo orden.
      const nombres = celda.lineas || [celda.texto];
      const dorsales = fila[colDorsal]?.lineas || [fila[colDorsal]?.texto];
      nombres.forEach((n, i) => anota(n, { pais: celda.paises?.[i] ?? celda.pais }, equipo,
        (nombres.length === dorsales.length ? dorsales[i] : nombres.length === 1 ? dorsales[0] : "")?.replace(/\D/g, "") || ""));
    }
    if (pilotos.length >= MIN_PILOTOS) return pilotos;
  }
  return null;
}

/** Las escuderías de una parrilla, en orden de aparición. */
export const equiposDeParrilla = (pilotos) => [...new Set(pilotos.map((p) => p.team))];

/** El fichero src/data/parrillas.auto.js. */
export function ficheroParrillas(anio, porSerie) {
  const lineas = Object.entries(porSerie).map(([serie, { pagina, pilotos }]) =>
    `  ${JSON.stringify(serie)}: { pagina: ${JSON.stringify(pagina)}, pilotos: ${JSON.stringify(pilotos)} },`);
  return `// GENERADO por scripts/actualizar-parrillas.mjs. No editar a mano.
//
// Parrillas de la temporada ${anio} según la lista de inscritos de cada artículo
// de Wikipedia (CC BY-SA 4.0). Las series que aún no la han publicado no están.
// Las usan la tabla de la temporada siguiente y el Fantasy (data/parrillas.js).
export const ANIO_PARRILLAS = ${anio};
export const PARRILLAS = {
${lineas.join("\n")}
};
`;
}
