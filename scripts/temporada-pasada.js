// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/temporada-pasada.js — clasificaciones finales de otro año
//
//  Lógica sin red de archivar-temporada.mjs. Lee la tabla de una temporada ya
//  terminada con el mismo lector y las mismas reglas que la temporada en curso
//  (comprobar-standings + proponerTabla), pero sin nada «nuestro» con lo que
//  compararla: es una primera carga, y lo que valida el resultado es que la
//  tabla esté completa, en orden y con el campeón que dice el palmarés.
// ════════════════════════════════════════════════════════════════════════════
import { lecturaDeHtml, recortar, equiposDeHtml, tripulacionesDeHtml } from "./comprobar-standings.mjs";
import { proponerTabla, rondasDe } from "./proponer-standings.js";
import { FUENTES_BASE, paginaDelAnio, clave } from "./standings-fuentes.js";
import { mismaPersona } from "../src/data/nombres.js";

/**
 * Fuentes que no se pueden sacar de las de la temporada en curso:
 *  - F1 lee la clasificación de una plantilla que solo existe para el año en
 *    curso; la de otros años está en el artículo de la temporada.
 *  - NASCAR no está en FUENTES (sus playoffs no dejan comprobar la tabla en
 *    marcha), pero la clasificación FINAL sí es la de la tabla.
 *  - ELMS se enseña por coche, y así el puesto del coche era el de todo el que
 *    lo hubiera pilotado: Colombo y Correa salían campeones de 2022 sin serlo.
 *    El Histórico guarda el campeonato de pilotos.
 * Las páginas van con el año 2026, como en FUENTES_BASE.
 */
const deElms = (clase) => [
  { pagina: "2026 European Le Mans Series", desde: `id="${clase}_Drivers'_Championship"`, tabla: "drivers" },
  { pagina: "2026 European Le Mans Series", desde: `id="${clase}_Teams'_Championship"`, tabla: "teams" },
];
export const FUENTES_PASADAS = {
  f1: [
    { pagina: "2026 Formula One World Championship", desde: `id="World_Drivers'_Championship_standings"`, tabla: "drivers" },
    { pagina: "2026 Formula One World Championship", desde: `id="World_Constructors'_Championship_standings"`, tabla: "teams" },
  ],
  nascar: [
    { pagina: "2026 NASCAR Cup Series", desde: `id="Drivers'_championship"`, tabla: "drivers" },
    { pagina: "2026 NASCAR Cup Series", desde: `id="Manufacturers'_championship"`, tabla: "teams" },
  ],
  // Hasta 2025 se llamaba Xfinity Series; desde 2026, O'Reilly Auto Parts Series.
  xfinity: [
    { pagina: "2026 NASCAR Xfinity Series", desde: `id="Drivers'_championship"`, tabla: "drivers" },
    { pagina: "2026 NASCAR Xfinity Series", desde: `id="Manufacturers'_championship"`, tabla: "teams" },
  ],
  // En 2024–25 la clase se llamaba «GT», no «GT3».
  asian_gt3: [
    { pagina: "2025–26 Asian Le Mans Series", desde: `id="GT_Drivers_Championship"`, tabla: "drivers" },
    { pagina: "2025–26 Asian Le Mans Series", desde: `id="GT_Teams_Championship"`, tabla: "teams" },
  ],
  elms_lmp2: deElms("LMP2"), elms_lmp3: deElms("LMP3"), elms_gt3: deElms("LMGT3"),
  trucks: [
    { pagina: "2026 NASCAR Craftsman Truck Series", desde: `id="Drivers'_championship"`, tabla: "drivers" },
    { pagina: "2026 NASCAR Craftsman Truck Series", desde: `id="Manufacturers'_championship"`, tabla: "teams" },
  ],
};

/**
 * Artículos que se llamaban de otra forma ciertos años. Devuelve el título de
 * ese año o null si no hay cambio.
 */
const PAGINA_DE_OTRO_ANIO = {
  trucks: (a) => (a === 2020 ? "2020 NASCAR Gander RV & Outdoors Truck Series"
    : a <= 2022 ? `${a} NASCAR Camping World Truck Series` : null),
  indynxt: (a) => (a <= 2022 ? `${a} Indy Lights` : null),
  // Desde 2026, «NASCAR O'Reilly Auto Parts Series».
  xfinity: (a) => (a >= 2026 ? `${a} NASCAR O'Reilly Auto Parts Series` : null),
  // Campeonato «del mundo» desde 2020–21.
  formula_e: (a) => (a === 2020 ? "2019–20 Formula E Championship" : null),
  // La «súper temporada» 2019–20 del WEC; la clase Hypercar no existía.
  // y la 2018–19, que el palmarés cuenta como 2019.
  wec: (a) => (a === 2020 ? "2019–20 FIA World Endurance Championship"
    : a === 2019 ? "2018–19 FIA World Endurance Championship" : null),
  // Asian LMS: de 2021 a 2023 la temporada cabía en un solo año.
  asian: (a) => (a >= 2021 && a <= 2023 ? `${a} Asian Le Mans Series` : null),
};

/**
 * Otras anclas de la misma sección en artículos de otros años (se prueban en
 * orden si la de la temporada en curso no está). Solo la misma tabla con otro
 * encabezado: nada de una clase por otra.
 */
const OTRAS_ANCLAS = {
  supercars: { drivers: ["Drivers'_championship"], teams: ["Teams'_championship"] },
  // Hasta 2023, «Overall» a secas dentro de pilotos y otra vez en equipos.
  gtws: { drivers: ["Overall_Drivers'_Championship", "Overall"], teams: ["Overall_Teams'_Championship", "Overall_2"] },
  // Antes de que hubiera un título por clase.
  wec: { drivers: ["World_Endurance_Drivers'_Championship"], teams: ["World_Endurance_Manufacturers'_Championship"] },
  f2: { drivers: ["Drivers'_championship"], teams: ["Teams'_championship"] },
  f3: { drivers: ["Drivers'_championship"], teams: ["Teams'_championship"] },
  elms_lmp2: { drivers: ["LMP2_Drivers_Championship", "LMP2_Standings"], teams: ["LMP2_Teams_Championship"] },
  elms_lmp3: { drivers: ["LMP3_Drivers_Championship"], teams: ["LMP3_Teams_Championship"] },
  elms_gt3: { drivers: ["LMGT3_Drivers_Championship"], teams: ["LMGT3_Teams_Championship"] },
  asian_lmp2: { drivers: ["LMP2_Drivers_Championship"], teams: ["LMP2_Teams_Championship"] },
  asian_gt3: { drivers: ["GT_Drivers_Championship"], teams: ["GT_Teams_Championship"] },
  porsche_northamerica: { drivers: ["Driver's_Championship"] },
  porsche_australia: { drivers: ["Drivers'_Championship", "Drivers'_championship"] },
  porsche_italy: { drivers: ["Drivers'_Championship", "Drivers'_championship"] },
  porsche_scandinavia: { drivers: ["Drivers'_Championship", "Drivers'_championship"] },
};

/**
 * Erratas de la página, por serie y año. Sin ellas la tabla no se guarda: los
 * puntos dejan de ir en orden. Cada una está comprobada con los resultados de
 * carrera de la misma página.
 *  - `puntos`: los que dan sus resultados y su puesto. GT World 2021 pone 22 al
 *    coche 45.º, entre uno de 13 y otro de 12 (8.º a las 12 h y 5.º en Spa: 12);
 *    IMSA 2017, 24 a un 9.º de Daytona, que vale 22.
 *  - `fueraDeOrden`: el puesto es el que está mal, y la fila va donde sus puntos.
 *    IMSA 2022 da el 9.º a Duval (1209) y el 10.º a Conway (1266).
 *  - `nombres`: dos personas que la página llama igual. El Jason White de
 *    Xfinity es el estadounidense; el de Trucks, el canadiense.
 */
const ERRATAS = {
  gtws: { 2021: { puntos: { "Maxime Martin": 12 } } },
  imsa: { 2017: { puntos: { "Ryan Hunter-Reay": 22 } }, 2022: { fueraDeOrden: ["Mike Conway"] } },
  xfinity: { 2021: { nombres: { "Jason White": "Jason A. White" } } },
};

/** Las fuentes de una serie para el año `anio`. */
export function fuentesDelAnio(serie, anio) {
  const lista = FUENTES_PASADAS[serie] || FUENTES_BASE[serie];
  if (!lista) return null;
  const otra = (PAGINA_DE_OTRO_ANIO[serie] || (serie.startsWith("asian_") ? PAGINA_DE_OTRO_ANIO.asian : null))?.(anio);
  return lista.map((f) => ({
    ...f, pagina: otra || paginaDelAnio(f.pagina, anio),
    ...(f.tabla === "drivers" ? ERRATAS[serie]?.[anio] : {}),
    ...(OTRAS_ANCLAS[serie]?.[f.tabla] ? { alternativas: OTRAS_ANCLAS[serie][f.tabla].map((a) => `id="${a}"`) } : {}),
  }));
}

/** La primera ancla de la fuente que está en el HTML (la suya o una alternativa). */
const anclaDeFuente = (html, f) => {
  for (const d of [f.desde, ...(f.alternativas || [])]) {
    const a = anclaEn(html, d);
    if (!d || html.includes(a)) return a;
  }
  return f.desde;
};

/**
 * El ancla tal cual o, si no está, la misma con otras mayúsculas: de un año a
 * otro el encabezado pasa de «Driver's_Championship» a «Driver's_championship».
 * Sigue siendo la misma sección; lo que no se hace es buscar por parecido.
 */
export function anclaEn(html, desde) {
  if (!desde || html.includes(desde)) return desde;
  const id = desde.match(/^id="(.+)"$/)?.[1];
  if (!id) return desde;
  const hallado = [...html.matchAll(/id="([^"]+)"/g)].find((m) => m[1].toLowerCase() === id.toLowerCase());
  return hallado ? `id="${hallado[1]}"` : desde;
}

/** Una fila de coche (clases de resistencia) como fila del Histórico. */
const filaDeCoche = (c) => ({
  pos: c.pos, name: (c.drivers || []).map((d) => d.name).join(" / ") || `#${c.no}`,
  team: c.no ? `${c.team} #${c.no}` : c.team, flag: c.flag, pts: c.pts ?? null, wins: c.wins ?? 0,
});
const filaPiloto = ({ pos, name, team, flag, pts, wins, podiums }) =>
  ({ pos, name, ...(team ? { team } : {}), ...(flag ? { flag } : {}), pts: pts ?? null, ...(wins != null ? { wins } : {}), ...(podiums != null ? { podiums } : {}) });
const filaEquipo = ({ pos, name, flag, pts, wins }) =>
  ({ pos, name, ...(flag ? { flag } : {}), pts: pts ?? null, ...(wins != null ? { wins } : {}) });

/**
 * Entrada del Histórico de una serie a partir de sus páginas ya descargadas.
 * @param {string} serie
 * @param {Array<object>} fuentes  fuentesDelAnio(serie, anio)
 * @param {(pagina:string) => string|null} htmlDe
 * @param {{campeon?: string}} [o]  campeón según el palmarés, para comprobarlo
 * @returns {{entrada: object|null, problemas: string[], avisos: string[], discrepancia?: string}}
 */
export function entradaDeTemporada(serie, fuentes, htmlDe, { campeon } = {}) {
  const problemas = [];
  const avisos = [];
  const tablas = {};
  let rondas = null;
  fuentes.forEach((f, i) => {
    const html = htmlDe(f.pagina);
    if (!html) { problemas.push(`no se pudo descargar «${f.pagina}»`); return; }
    const lectura = lecturaDeHtml(recortar(html, anclaDeFuente(html, f)));
    if (!lectura.filas.length) {
      // Sin la principal no hay temporada; sin la de equipos, solo falta esa tabla.
      (i === 0 ? problemas : avisos).push(`${f.tabla}: sin tabla reconocible en «${f.pagina}»`);
      return;
    }
    for (const x of lectura.filas) x.nombre = f.nombres?.[x.nombre] ?? x.nombre;
    // Una tripulación viene en una sola fila: la nombra el primero.
    for (const x of lectura.filas) x.pts = f.puntos?.[x.nombre.split(" / ")[0]] ?? x.pts;
    const r = proponerTabla({
      tipo: f.tabla, nuestras: [], lectura, primeraCarga: true, sustituye: f.sustituye, principal: i === 0,
      tripulaciones: f.inscritos ? tripulacionesDeHtml(recortar(html, f.inscritos)) : {},
      equipos: f.tabla === "drivers" ? equiposDeHtml(html) : {},
      equipoUnico: f.equipoUnico, porClases: f.porClases, fueraDeOrden: f.fueraDeOrden || [], ...(f.minFilas ? { minFilas: f.minFilas } : {}),
    });
    avisos.push(...r.avisos.map((x) => `${f.tabla}: ${x}`));
    if (r.bloqueos.length) {
      (i === 0 ? problemas : avisos).push(...r.bloqueos.map((x) => `${f.tabla}: ${x}`));
      return;
    }
    tablas[f.tabla] = r.filas;
    if (i === 0) rondas = rondasDe(serie, lectura.rondas);
  });
  if (problemas.length) return { entrada: null, problemas, avisos };

  const pilotos = tablas.cars ? tablas.cars.map(filaDeCoche) : (tablas.drivers || []).map(filaPiloto);
  if (!pilotos.length) return { entrada: null, problemas: ["sin filas de pilotos"], avisos };
  // El palmarés lo escribió una persona con otra fuente: si el primero de la
  // tabla no es su campeón, algo se ha leído mal.
  // Pero el palmarés también tiene errores (lo escribió alguien de memoria):
  // con la tabla completa y en orden, manda la tabla y se informa de la
  // discrepancia para revisarla. Con la tabla a medias no se arriesga.
  const confirmado = campeon && mismoCampeon(pilotos[0].name, campeon);
  const discrepancia = campeon && !confirmado ? `el primero es ${pilotos[0].name}, pero el palmarés dice ${campeon}` : null;
  // Una temporada cerrada tiene todas sus rondas disputadas. Si faltan, la
  // página está a medias… o se canceló una carrera (F1 Academy, BSB 2025). Con
  // el campeón confirmado por el palmarés es lo segundo: se guardan las que
  // se corrieron. Sin palmarés con el que comprobarlo, no se arriesga.
  if (rondas && rondas.done < rondas.rounds) {
    if (confirmado && rondas.rounds - rondas.done <= 2) {
      avisos.push(`se corrieron ${rondas.done} de ${rondas.rounds} rondas`);
      rondas = { ...rondas, rounds: rondas.done };
    } else problemas.push(`rondas a medias: ${rondas.done}/${rondas.rounds}`);
  }
  if (discrepancia && !rondas) problemas.push(`${discrepancia} (y sin rondas con las que ver que la tabla está completa)`);
  if (problemas.length) return { entrada: null, problemas: discrepancia && !problemas.some((x) => x.startsWith(discrepancia)) ? [discrepancia, ...problemas] : problemas, avisos };

  const pagina = fuentes[0].pagina;
  return {
    entrada: {
      rounds: rondas?.rounds ?? null,
      source: `Wikipedia — «${pagina}» (CC BY-SA 4.0)`,
      drivers: pilotos,
      ...(tablas.teams?.length ? { teams: tablas.teams.map(filaEquipo) } : {}),
    },
    problemas, avisos, ...(discrepancia ? { discrepancia } : {}),
  };
}

/**
 * ¿Es el mismo campeón? El palmarés escribe las tripulaciones por apellido
 * («Calado / Giovinazzi / Pier Guidi») y la tabla, con nombre completo.
 */
const apellidos = (s) => new Set(s.split(/\s*\/\s*/).map((n) => clave(n.trim().split(/\s+/).at(-1))));
export function mismoCampeon(nombreTabla, campeon) {
  const deTabla = apellidos(nombreTabla);
  return [...apellidos(campeon)].some((a) => deTabla.has(a)) || clave(nombreTabla) === clave(campeon);
}

/**
 * ¿Es la tripulación entera, con nombre y apellidos? Para dar por bueno el
 * palmarés escrito no basta un apellido en común: ELMS 2022 sumaba dos
 * compañeros que no ganaron el título, y «van der Linde / Weerts» se lo daba a
 * Sheldon en vez de a Kelvin.
 */
export function mismaTripulacion(nombreTabla, campeon) {
  const a = nombreTabla.split(/\s*\/\s*/), b = campeon.split(/\s*\/\s*/);
  return a.length === b.length && b.every((x) => a.some((y) => mismaPersona(x, y)));
}
