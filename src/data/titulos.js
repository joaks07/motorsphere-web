// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/titulos.js — los títulos de cada piloto, serie a serie
//
//  El número de títulos de cada biografía estaba escrito a mano y mezclaba
//  criterios: Norris salía con 0 siendo campeón de 2025, Zarco con 2 en MotoGP
//  (son de Moto2) y Van der Zande con 4. Ahora se cuentan desde el palmarés
//  (CHAMPIONS_HISTORY), que empieza hacia 2015, y desde PREVIOS, la lista de
//  campeones anteriores, contrastada una a una con Wikipedia el 23/12/2026.
//
//  Lo que no está en ninguna de las dos listas no se cuenta: mejor un título
//  de menos que uno que no ganó.
// ════════════════════════════════════════════════════════════════════════════
import { CHAMPIONS_HISTORY } from "./standings.js";
import { claveNombre, mismaPersona } from "./nombres.js";
import { NOMBRE_SERIE } from "./carreraVerificada.js";

/** Campeones anteriores al palmarés de la app. { serie: { año: nombre(s) } } */
export const PREVIOS = {
  f1: { 1995: "Michael Schumacher", 1996: "Damon Hill", 1997: "Jacques Villeneuve", 1998: "Mika Häkkinen", 1999: "Mika Häkkinen",
    2000: "Michael Schumacher", 2001: "Michael Schumacher", 2002: "Michael Schumacher", 2003: "Michael Schumacher", 2004: "Michael Schumacher",
    2005: "Fernando Alonso", 2006: "Fernando Alonso", 2007: "Kimi Räikkönen", 2008: "Lewis Hamilton", 2009: "Jenson Button",
    2010: "Sebastian Vettel", 2011: "Sebastian Vettel", 2012: "Sebastian Vettel", 2013: "Sebastian Vettel", 2014: "Lewis Hamilton" },
  motogp: { 2002: "Valentino Rossi", 2003: "Valentino Rossi", 2004: "Valentino Rossi", 2005: "Valentino Rossi", 2006: "Nicky Hayden",
    2007: "Casey Stoner", 2008: "Valentino Rossi", 2009: "Valentino Rossi", 2010: "Jorge Lorenzo", 2011: "Casey Stoner",
    2012: "Jorge Lorenzo", 2013: "Marc Márquez", 2014: "Marc Márquez" },
  moto2: { 2010: "Toni Elías", 2011: "Stefan Bradl", 2012: "Marc Márquez", 2013: "Pol Espargaró", 2014: "Tito Rabat" },
  moto3: { 2012: "Sandro Cortese", 2013: "Maverick Viñales", 2014: "Álex Márquez" },
  worldsbk: { 2010: "Max Biaggi", 2011: "Carlos Checa", 2012: "Max Biaggi", 2013: "Tom Sykes", 2014: "Sylvain Guintoli" },
  indycar: { 2003: "Scott Dixon", 2004: "Tony Kanaan", 2005: "Dan Wheldon", 2006: "Sam Hornish Jr.", 2007: "Dario Franchitti",
    2008: "Scott Dixon", 2009: "Dario Franchitti", 2010: "Dario Franchitti", 2011: "Dario Franchitti", 2012: "Ryan Hunter-Reay",
    2013: "Scott Dixon", 2014: "Will Power" },
  nascar: { 2004: "Kurt Busch", 2005: "Tony Stewart", 2006: "Jimmie Johnson", 2007: "Jimmie Johnson", 2008: "Jimmie Johnson",
    2009: "Jimmie Johnson", 2010: "Jimmie Johnson", 2011: "Tony Stewart", 2012: "Brad Keselowski", 2013: "Jimmie Johnson", 2014: "Kevin Harvick" },
  dtm: { 2010: "Paul di Resta", 2011: "Martin Tomczyk", 2012: "Bruno Spengler", 2013: "Mike Rockenfeller", 2014: "Marco Wittmann" },
  wrc: { 2004: "Sébastien Loeb", 2005: "Sébastien Loeb", 2006: "Sébastien Loeb", 2007: "Sébastien Loeb", 2008: "Sébastien Loeb",
    2009: "Sébastien Loeb", 2010: "Sébastien Loeb", 2011: "Sébastien Loeb", 2012: "Sébastien Loeb", 2013: "Sébastien Ogier",
    2014: "Sébastien Ogier", 2015: "Sébastien Ogier", 2016: "Sébastien Ogier" },
  wec: { 2012: "André Lotterer / Marcel Fässler / Benoît Tréluyer", 2013: "Allan McNish / Tom Kristensen / Loïc Duval",
    2014: "Anthony Davidson / Sébastien Buemi" },
  formula_e: { 2015: "Nelson Piquet Jr.", 2016: "Sébastien Buemi", 2017: "Lucas di Grassi" },
  supercars: { 2008: "Jamie Whincup", 2009: "Jamie Whincup", 2010: "James Courtney", 2011: "Jamie Whincup", 2012: "Jamie Whincup",
    2013: "Jamie Whincup", 2014: "Jamie Whincup", 2015: "Mark Winterbottom", 2016: "Shane van Gisbergen" },
  imsa: { 2014: "João Barbosa / Christian Fittipaldi" },
  super_formula: { 2011: "André Lotterer", 2012: "Kazuki Nakajima", 2013: "Naoki Yamamoto", 2014: "Kazuki Nakajima",
    2015: "Hiroaki Ishiura", 2016: "Yuji Kunimoto", 2017: "Hiroaki Ishiura" },
  porsche_cup: { 2010: "René Rast", 2011: "René Rast", 2012: "René Rast", 2013: "Nicki Thiim", 2014: "Earl Bamber" },
  gp2: { 2005: "Nico Rosberg", 2006: "Lewis Hamilton", 2007: "Timo Glock", 2008: "Giorgio Pantano", 2009: "Nico Hülkenberg",
    2010: "Pastor Maldonado", 2011: "Romain Grosjean", 2012: "Davide Valsecchi", 2013: "Fabio Leimer", 2014: "Jolyon Palmer",
    2015: "Stoffel Vandoorne", 2016: "Pierre Gasly" },
  gp3: { 2010: "Esteban Gutiérrez", 2011: "Valtteri Bottas", 2012: "Mitch Evans", 2013: "Daniil Kvyat", 2014: "Alex Lynn",
    2015: "Esteban Ocon", 2016: "Charles Leclerc", 2017: "George Russell" },
  f3_euro: { 2012: "Daniel Juncadella", 2013: "Raffaele Marciello", 2014: "Esteban Ocon", 2015: "Felix Rosenqvist",
    2016: "Lance Stroll", 2017: "Lando Norris" },
  gtwc_sprint: { 2020: "Dries Vanthoor / Charles Weerts", 2021: "Dries Vanthoor / Charles Weerts", 2022: "Dries Vanthoor / Charles Weerts",
    2023: "Mattia Drudi / Ricardo Feller", 2025: "Kelvin van der Linde / Charles Weerts", 2026: "Bastian Buus / Ricardo Feller" },
};

// Se llaman igual que un campeón y no consta que lo sean: el Takagi de la F4
// japonesa no es (que sepamos) el de la Fórmula 1, ni el Mark Taylor de
// MotoAmerica el de la Indy Lights. Las páginas de su temporada no los enlazan.
const HOMONIMOS = ["Toranosuke Takagi", "Mark Taylor"].map(claveNombre);

const NOMBRE_PREVIO = { gp2: "GP2", gp3: "GP3", f3_euro: "F3 Europea", gtwc_sprint: "GTWC Sprint", elms: "ELMS" };
export const nombreDeSerie = (clave) => NOMBRE_SERIE[clave] || NOMBRE_PREVIO[clave] || clave;

/** Nombres de los campeones de una serie ese año, o null si no lo sabemos. */
export function campeonesDe(clave, anio) {
  const texto = PREVIOS[clave]?.[anio] || (CHAMPIONS_HISTORY[clave] || []).find((e) => e.y === anio)?.d;
  return texto ? texto.split(" / ") : null;
}

/**
 * Los títulos comprobados de un piloto, de la serie con más a la que menos.
 * @param {string[]} nombres     las formas en que se escribe su nombre
 * @param {Array} [trayectoria]  sus temporadas en nuestras tablas: aporta las series sin palmarés (F4, clases de resistencia)
 * @returns {Array<{ clave:string, serie:string, anios:number[] }>}
 */
export function titulosDe(nombres, trayectoria = []) {
  const buscados = nombres.filter((n) => n && !HOMONIMOS.includes(claveNombre(n)));
  const porSerie = new Map();
  const sumar = (clave, anio) => {
    // El título de la clase principal es el de la serie: sin esto, el campeón de
    // la ELMS salía con el doble (el del palmarés y el de la tabla de LMP2).
    const serie = nombreDeSerie(clave).replace(/ (Hypercar|LMP2)$/, "");
    if (!porSerie.has(serie)) porSerie.set(serie, { clave, serie, anios: new Set() });
    porSerie.get(serie).anios.add(anio);
  };
  const es = (texto) => texto.split(" / ").some((n) => buscados.some((b) => mismaPersona(b, n)));
  for (const [clave, anios] of Object.entries(PREVIOS)) for (const [y, d] of Object.entries(anios)) if (es(d)) sumar(clave, Number(y));
  for (const [clave, filas] of Object.entries(CHAMPIONS_HISTORY)) for (const e of filas) if (es(e.d)) sumar(clave, e.y);
  // Con palmarés de ese año manda el palmarés: la tabla puede ir por coches. Ir
  // primero en una que aún está en juego (`tipo`) no es ganarla.
  for (const [anio, clave, pos, , , , tipo] of trayectoria) if (pos === 1 && !tipo && !campeonesDe(clave, anio)) sumar(clave, anio);
  return [...porSerie.values()]
    .map((t) => ({ ...t, anios: [...t.anios].sort((a, b) => a - b) }))
    .sort((a, b) => b.anios.length - a.anios.length || b.anios.at(-1) - a.anios.at(-1));
}
