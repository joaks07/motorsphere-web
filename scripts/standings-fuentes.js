// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · fuentes de clasificación — de dónde sale cada tabla
//
//  Wikipedia es la única fuente que cubre los 51 campeonatos de la app y tiene
//  licencia clara (CC BY-SA). Las APIs que existen no sirven: OpenF1 es
//  CC BY-NC-SA —prohíbe el uso comercial y el sitio lleva publicidad— y la de
//  MotoGP no publica licencia.
//
//  POR QUÉ UN REGISTRO Y NO UN PARSER GENÉRICO: cada campeonato maqueta su
//  tabla a su manera. Unos la ponen en el artículo de la temporada, otros la
//  transcluyen desde una plantilla, y los encabezados cambian de idioma y de
//  año. Un parser que intente adivinar acierta a medias, y a medias es peor
//  que nada cuando hablamos de datos.
//
//  Aquí solo entran series cuya extracción se ha comprobado contra los datos
//  actuales. Añadir una es añadir una entrada y ejecutar el comprobador; si no
//  cuadra, no entra.
// ════════════════════════════════════════════════════════════════════════════

import { claveNombre } from "../src/data/nombres.js";
import { TEMPORADA } from "../src/config/temporada.js";

/** Dos dígitos del año final en las temporadas de invierno: «2025–26». */
const AÑO_EN_PAGINA = /\b(20\d\d)(?:[–-](\d\d))?\b/;

/**
 * Temporada de una serie de invierno (Asian LMS: de noviembre a febrero), por
 * la fecha y no por TEMPORADA: desde septiembre ya cuenta la que empieza. Se
 * nombra por el año en que acaba, como en paginaDelAnio: 2027 es «2026–27».
 */
export function temporadaDeInvierno(fecha = new Date()) {
  return fecha.getUTCFullYear() + (fecha.getUTCMonth() >= 8 ? 1 : 0);
}

/** «2026 Super GT» → «2027 Super GT»; «2025–26 Formula E…» → «2026–27 Formula E…». */
export function paginaDelAnio(pagina, anio) {
  return pagina.replace(AÑO_EN_PAGINA, (_, __, invierno) => (invierno
    ? `${anio - 1}–${String(anio).slice(2)}`
    : String(anio)));
}

/**
 * @typedef {object} Fuente
 * @property {string} pagina    título exacto del artículo o plantilla
 * @property {string} [lang]    idioma de Wikipedia (por defecto "en")
 * @property {string} [desde]   texto a partir del cual empieza a leer la tabla
 * @property {string} tabla     "drivers" | "teams" | "cars"
 * @property {boolean} [sumaDePilotos]  los puntos de equipos son la suma exacta
 *                              de los de pilotos, y por tanto se pueden cruzar
 * @property {boolean} [sustituye]  nuestra tabla mide otra cosa: la de la fuente
 *                              la reemplaza entera en vez de actualizarse
 * @property {string} [inscritos]  sección con la lista de inscritos (tripulaciones)
 * @property {boolean} [sinEquipos]  la fuente no publica tabla de equipos: la nuestra se vacía
 * @property {string} [equipoUnico]  todos los coches los lleva el mismo equipo
 * @property {boolean} [porClases]  la tabla va clase a clase y cada una empieza
 *                              de nuevo: nuestra tabla, única, se ordena por puntos
 * @property {string[]} [fueraDeOrden]  filas con una errata conocida de puntos:
 *                              se colocan por sus puntos y se avisa
 * @property {string} nota      por qué esta página y no otra
 */

/**
 * Las páginas van escritas con su año de 2026; FUENTES (abajo) las pasa a la
 * temporada de src/config/temporada.js. Cambiar de año es cambiar ese número.
 * @type {Record<string, Fuente[]>}
 */
export const FUENTES_BASE = {
  f1: [
    {
      pagina: "Template:F1 Drivers Standings",
      tabla: "drivers",
      // El artículo de la temporada solo transcluye {{F1 Drivers Standings}};
      // la tabla vive en la plantilla, que además es más estable que una tabla
      // en línea porque la mantiene un solo sitio.
      nota: "el artículo de temporada transcluye esta plantilla",
    },
    {
      pagina: "Template:F1 Constructors Standings",
      tabla: "teams",
      sumaDePilotos: true,
      nota: "igual que la de pilotos, transcluida desde el artículo",
    },
  ],

  // ── Las 22 que faltaban ───────────────────────────────────────────────────
  //  Todas salen del artículo de la temporada, no de una plantilla, así que
  //  necesitan `desde`: sin acotar la sección, el lector se llevaría por
  //  delante el calendario y los resultados carrera a carrera.
  //
  //  Hay cinco tablas de equipos nuestras que no miden lo mismo que la fuente:
  //  gtws, porsche_cup, super_formula y supercars guardan marcas donde ella
  //  publica escuderías, y wec_gt3 marcas donde publica coches. Compararlas
  //  daría desviación para siempre, y además la clasificación oficial es la
  //  suya. Llevan `sustituye`: la de la fuente reemplaza a la nuestra.
  //
  //  Cada anclaje está comprobado contra la página real: el encabezado exacto
  //  varía más de lo que parece («standings» o «championship», con mayúscula o
  //  sin ella, en singular o en plural), y por eso se escribe literal.
  motogp: [{ pagina: "2026 MotoGP World Championship", desde: `id="Riders'_standings"`, tabla: "drivers",
    nota: "el artículo de temporada trae la tabla; la primera tabla de la sección es el sistema de puntuación, no la clasificación" },
    { pagina: "2026 MotoGP World Championship", desde: `id="Constructors'_standings"`, tabla: "teams",
      nota: "la nuestra es de fabricantes; «Teams' standings» es otra tabla, de escuderías" }],
  moto2: [{ pagina: "2026 Moto2 World Championship", desde: `id="Riders'_standings"`, tabla: "drivers",
    nota: "igual que MotoGP" },
    { pagina: "2026 Moto2 World Championship", desde: `id="Constructors'_standings"`, tabla: "teams",
      nota: "igual que MotoGP" }],
  moto3: [{ pagina: "2026 Moto3 World Championship", desde: `id="Riders'_standings"`, tabla: "drivers",
    nota: "igual que MotoGP" },
    { pagina: "2026 Moto3 World Championship", desde: `id="Constructors'_standings"`, tabla: "teams",
      nota: "igual que MotoGP" }],
  indycar: [{ pagina: "2026 IndyCar Series", desde: `id="Driver_standings"`, tabla: "drivers",
    nota: "la fila del líder lleva un tooltip con CSS dentro de la celda de puntos" },
    { pagina: "2026 IndyCar Series", desde: `id="Engine_manufacturer_standings"`, tabla: "teams",
      nota: "la nuestra es de motoristas; «Entrant standings» va por coche" }],
  worldsbk: [{ pagina: "2026 Superbike World Championship", desde: `id="Riders'_championship"`, tabla: "drivers",
    nota: "«championship» en minúscula, no «standings»" },
    { pagina: "2026 Superbike World Championship", desde: `id="Manufacturer's_championship"`, tabla: "teams",
      nota: "«Manufacturer's» en singular; «Teams' championship» es de escuderías" }],
  formula_e: [{ pagina: "2025–26 Formula E World Championship", desde: `id="Drivers'_Championship"`, tabla: "drivers",
    nota: "la temporada va a caballo de dos años y el título del artículo lo refleja" },
    { pagina: "2025–26 Formula E World Championship", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "una fila por equipo; el dorsal que lleva delante es el de su primer coche" }],
  f2: [{ pagina: "2026 Formula 2 Championship", desde: `id="Drivers'_Championship_standings"`, tabla: "drivers",
    nota: "artículo de temporada" },
    { pagina: "2026 Formula 2 Championship", desde: `id="Teams'_Championship_standings"`, tabla: "teams", sumaDePilotos: true,
      nota: "cada equipo ocupa dos filas, una por coche" }],
  f3: [{ pagina: "2026 FIA Formula 3 Championship", desde: `id="Drivers'_Championship_standings"`, tabla: "drivers",
    nota: "con «FIA» delante: «2026 Formula 3 Championship» es otra página" },
    { pagina: "2026 FIA Formula 3 Championship", desde: `id="Teams'_Championship_standings"`, tabla: "teams", sumaDePilotos: true,
      nota: "igual que F2" }],
  super_formula: [{ pagina: "2026 Super Formula Championship", desde: `id="Drivers'_championship"`, tabla: "drivers",
    nota: "puntuaciones con medios puntos (89.5)" },
    { pagina: "2026 Super Formula Championship", desde: `id="Teams'_championship"`, tabla: "teams", sustituye: true,
      nota: "nuestra tabla guardaba motoristas" }],
  f1_academy: [{ pagina: "2026 F1 Academy season", desde: `id="Drivers'_championship"`, tabla: "drivers",
    nota: "el artículo es «season», no «Championship»" },
    { pagina: "2026 F1 Academy season", desde: `id="Teams'_championship"`, tabla: "teams",
      nota: "puntúan los equipos que inscriben, no las marcas de F1 que patrocinan a cada pilota" }],
  frec: [{ pagina: "2026 Formula Regional European Championship", desde: `id="Drivers'_Championship"`, tabla: "drivers",
    nota: "artículo de temporada" },
    { pagina: "2026 Formula Regional European Championship", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "artículo de temporada" }],
  rookies_cup: [{ pagina: "2026 Red Bull MotoGP Rookies Cup", desde: `id="Riders'_championship_standings"`, tabla: "drivers",
    nota: "artículo de temporada" }],
  wec: [{ pagina: "2026 FIA World Endurance Championship", desde: `id="Drivers'_championships"`, tabla: "drivers",
    nota: "en plural: hay un título por clase y comparten sección" },
    { pagina: "2026 FIA World Endurance Championship", desde: `id="Hypercar_World_Endurance_Manufacturers'_Championship"`, tabla: "teams",
      nota: "subsección <h4>: la de LMGT3 va justo debajo y es por coche" }],
  imsa: [{ pagina: "2026 IMSA SportsCar Championship", desde: `id="Drivers'_Championships"`, tabla: "drivers",
    nota: "escala de miles de puntos" },
    { pagina: "2026 IMSA SportsCar Championship", desde: `id="Standings:_Grand_Touring_Prototype_(GTP)_3"`, tabla: "teams",
      nota: "la clase GTP; el «_3» es porque la misma subsección se repite en pilotos y equipos" }],
  dtm: [{ pagina: "2026 Deutsche Tourenwagen Masters", desde: `id="Drivers'_championship"`, tabla: "drivers",
    nota: "el nombre largo; «2026 DTM» no tiene secciones reconocibles" },
    { pagina: "2026 Deutsche Tourenwagen Masters", desde: `id="Manufacturers'_championship"`, tabla: "teams",
      nota: "la nuestra es de marcas; «Teams' championship» es de escuderías" }],
  supercars: [{ pagina: "2026 Supercars Championship", desde: `id="Driver's_Championship"`, tabla: "drivers",
    puntosQueBajan: "la Finals Series rehace los puntos de los eliminados",
    nota: "en singular y con apóstrofo antes de la ese, tal cual lo escribe la página" },
    { pagina: "2026 Supercars Championship", desde: `id="Teams'_Championship"`, tabla: "teams", sustituye: true,
      nota: "nuestra tabla guardaba marcas" }],
  gtws: [{ pagina: "2026 GT World Challenge Europe", desde: `id="Drivers'_championship_standings"`, tabla: "drivers",
    nota: "las filas son tripletas de pilotos por coche" },
    { pagina: "2026 GT World Challenge Europe", desde: `id="Teams'_championship_standings"`, tabla: "teams", sustituye: true,
      nota: "la general de equipos; nuestra tabla guardaba marcas" }],
  porsche_cup: [{ pagina: "2026 Porsche Supercup", desde: `id="Drivers'_Championship"`, tabla: "drivers",
    nota: "artículo de temporada" },
    { pagina: "2026 Porsche Supercup", desde: `id="Teams'_Championship"`, tabla: "teams", sustituye: true,
      nota: "nuestra tabla era una sola fila genérica" }],
  indynxt: [{ pagina: "2026 Indy NXT", desde: `id="Drivers'_championship"`, tabla: "drivers",
    nota: "artículo de temporada" }],
  motoamerica: [{ pagina: "2026 MotoAmerica Superbike Championship", desde: `id="Riders'_championship"`, tabla: "drivers",
    nota: "artículo de temporada" }],
  bsb: [{ pagina: "2026 British Superbike Championship", desde: `id="Riders'_Championship"`, tabla: "drivers",
    nota: "artículo de temporada" },
    { pagina: "2026 British Superbike Championship", desde: `id="Teams'_Championship_(The_Ceratizit_Trophy)"`, tabla: "teams",
      nota: "el nombre del trofeo forma parte del anclaje" }],
  supergt: [{ pagina: "2026 Super GT Series", desde: `id="Drivers'_championships"`, tabla: "drivers",
    nota: "la primera sección es GT500; GT300 va aparte, más abajo" }],
  wrc: [{ pagina: "2026 World Rally Championship", desde: `id="FIA_World_Rally_Championship_for_Drivers"`, tabla: "drivers",
    nota: "artículo de temporada; los copilotos tienen su propia tabla, que no usamos" },
    { pagina: "2026 World Rally Championship", desde: `id="FIA_World_Rally_Championship_for_Manufacturers"`, tabla: "teams",
      nota: "el de marcas es el campeonato por equipos del WRC" }],
  mxgp: [{ pagina: "2026 FIM Motocross World Championship", desde: `id="Riders_Championship"`, tabla: "drivers",
    // Kokins (22.º y 17.º en Lommel) suma 4 por resultados, pero la tabla le da
    // 5 y lo deja detrás de Slade Smith (4). Puede ser un punto de la carrera
    // clasificatoria que la tabla no muestra: se le coloca por sus puntos.
    fueraDeOrden: ["Markuss Kokins"],
    nota: "la primera tabla de pilotos es la de MXGP; la de MX2 lleva el sufijo _2" },
    { pagina: "2026 FIM Motocross World Championship", desde: `id="Manufacturers_Championship"`, tabla: "teams",
      nota: "fabricantes de MXGP (los de MX2 llevan el sufijo _2)" }],
  btcc: [{ pagina: "2026 British Touring Car Championship", desde: `id="Drivers'_Championship"`, tabla: "drivers",
    nota: "artículo de temporada" },
    { pagina: "2026 British Touring Car Championship", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "equipos, no marcas: la de marcas va aparte" }],


  // ── Clases de resistencia ─────────────────────────────────────────────────
  //  En ELMS la tabla de equipos es por coche: el dorsal va pegado al nombre y
  //  es lo que distingue dos coches de un mismo equipo. Por eso `tabla: "cars"`.
  wec_hypercar: [
    { pagina: "2026 FIA World Endurance Championship", desde: `id="Hypercar_World_Endurance_Drivers'_Championship"`, tabla: "drivers",
      nota: "subsección <h4> dentro de los campeonatos de pilotos" },
    { pagina: "2026 FIA World Endurance Championship", desde: `id="Hypercar_World_Endurance_Manufacturers'_Championship"`, tabla: "teams",
      nota: "la misma tabla que la de `wec`" },
  ],
  wec_gt3: [{ pagina: "2026 FIA World Endurance Championship", desde: `id="FIA_Endurance_Trophy_for_LMGT3_Drivers"`, tabla: "drivers",
    nota: "en LMGT3 el título es un trofeo FIA, no un campeonato del mundo" },
    { pagina: "2026 FIA World Endurance Championship", desde: `id="FIA_Endurance_Trophy_for_LMGT3_Teams"`, tabla: "teams", sustituye: true,
      nota: "el trofeo es por coche, así que un equipo con dos aparece dos veces" }],
  elms_lmp2: [{ pagina: "2026 European Le Mans Series", desde: `id="LMP2_Teams'_Championship"`, inscritos: `id="LMP2"`, tabla: "cars",
    nota: "LMP2 Pro-Am es otra subsección, con sus propios coches" }],
  elms_lmp3: [{ pagina: "2026 European Le Mans Series", desde: `id="LMP3_Teams'_Championship"`, inscritos: `id="LMP3"`, tabla: "cars",
    nota: "igual que LMP2" }],
  elms_gt3: [{ pagina: "2026 European Le Mans Series", desde: `id="LMGT3_Teams'_Championship"`, inscritos: `id="LMGT3"`, tabla: "cars",
    nota: "igual que LMP2" }],

  // ── Campeonatos que publicaban el orden pero no los puntos ────────────────
  //  Nuestras tablas de estos tres traen `pts: null` en casi todas las filas,
  //  así que la app podía nombrar líder pero nunca campeón: sin puntos no hay
  //  forma de demostrar que el título está decidido. La fuente sí los publica;
  //  lo que faltaba era registrarla.
  f4_spain: [{ pagina: "2026 F4 Spanish Championship", desde: `id="Drivers'_championship"`, tabla: "drivers",
    nota: "«F4 Spanish», no «Spanish F4»; la página lleva además una segunda tabla, la del certamen de invierno" }],
  porsche_france: [{ pagina: "2026 Porsche Carrera Cup France", desde: `id="Overall"`, tabla: "drivers",
    nota: "la sección de clasificación se divide en Overall, Pro-Am, Am y Rookie; la general es Overall" }],
  porsche_asia: [{ pagina: "2026 Porsche Carrera Cup Asia", desde: `id="Overall"`, tabla: "drivers",
    nota: "igual que la francesa; puntuaciones con medios puntos (236.5)" }],

  // ── Campeonatos nacionales ────────────────────────────────────────────────
  //  Dos cambiaron de nombre: F4 EAU es ahora la UAE4 Series y F4 Australia, el
  //  AU4 Championship. Por eso no aparecían buscando «F4 2026».
  //
  //  `sinEquipos`: la fuente no publica esa clasificación. Francia es una
  //  academia sin escuderías; la tabla que teníamos no salía de ningún sitio.
  f4_italy: [
    { pagina: "2026 Italian F4 Championship", desde: `id="Drivers'_championship"`, tabla: "drivers",
      nota: "cuatro carreras por fin de semana" },
    { pagina: "2026 Italian F4 Championship", desde: `id="Teams'_championship"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  f4_france: [
    { pagina: "2026 French F4 Championship", desde: `id="Drivers'_standings"`, tabla: "drivers", sinEquipos: true,
      equipoUnico: "FFSA Academy", nota: "academia con coches iguales: no hay escuderías" },
  ],
  f4_gb: [
    { pagina: "2026 F4 British Championship", desde: `id="Drivers'_Standings"`, tabla: "drivers",
      nota: "«Standings» con mayúscula" },
    { pagina: "2026 F4 British Championship", desde: `id="Teams'_Cup"`, tabla: "teams",
      nota: "«Cup», no «Championship»" },
  ],
  f4_uae: [
    { pagina: "2026 UAE4 Series", desde: `id="Drivers'_Championship"`, tabla: "drivers",
      nota: "F4 EAU pasó a llamarse UAE4 Series" },
    { pagina: "2026 UAE4 Series", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  f4_usa: [
    { pagina: "2026 Formula 4 United States Championship", desde: `id="Drivers'_standings"`, tabla: "drivers",
      nota: "el nombre completo: «F4 United States» no existe" },
    { pagina: "2026 Formula 4 United States Championship", desde: `id="Teams'_standings"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  f4_japan: [
    { pagina: "2026 F4 Japanese Championship", desde: `id="Drivers'_standings"`, tabla: "drivers",
      nota: "la clase principal; la sección «_2» es la Independent Cup" },
    { pagina: "2026 F4 Japanese Championship", desde: `id="Teams'_standings"`, tabla: "teams",
      nota: "igual que la de pilotos" },
  ],
  f4_brazil: [
    { pagina: "2026 F4 Brazilian Championship", desde: `id="Drivers'_standings"`, tabla: "drivers",
      nota: "artículo de temporada" },
    { pagina: "2026 F4 Brazilian Championship", desde: `id="Teams'_championship"`, tabla: "teams",
      nota: "solo tres equipos: la tabla es corta de verdad" },
  ],
  f4_australia: [
    { pagina: "2026 AU4 Australian Championship", desde: `id="Championship_standings"`, tabla: "drivers", sinEquipos: true,
      nota: "F4 Australia pasó a llamarse AU4; no publica tabla de equipos" },
  ],
  porsche_germany: [
    { pagina: "2026 Porsche Carrera Cup Germany", desde: `id="Overall"`, tabla: "drivers",
      nota: "la general; hay más clases debajo" },
    { pagina: "2026 Porsche Carrera Cup Germany", desde: `id="Teams"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  porsche_gb: [
    { pagina: "2026 Porsche Carrera Cup Great Britain", desde: `id="Drivers'_championships"`, tabla: "drivers",
      sinEquipos: true, porClases: true, nota: "Pro, Pro-Am y Masters; no publica tabla de equipos" },
  ],
  porsche_italy: [
    { pagina: "2026 Porsche Carrera Cup Italia", desde: `id="Drivers'_Championship"`, tabla: "drivers",
      nota: "«Italia», no «Italy»" },
    { pagina: "2026 Porsche Carrera Cup Italia", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  porsche_scandinavia: [
    { pagina: "2026 Porsche Carrera Cup Scandinavia", desde: `id="Overall"`, tabla: "drivers",
      nota: "como la alemana" },
    { pagina: "2026 Porsche Carrera Cup Scandinavia", desde: `id="Teams"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  porsche_northamerica: [
    { pagina: "2026 Porsche Carrera Cup North America", desde: `id="Drivers'_Championship"`, tabla: "drivers",
      nota: "algún fin de semana tiene tres carreras" },
    { pagina: "2026 Porsche Carrera Cup North America", desde: `id="Teams'_Championship"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  porsche_australia: [
    { pagina: "2026 Porsche Carrera Cup Australia", desde: `id="Championship_standings"`, tabla: "drivers",
      nota: "escala de 150; la tabla va directa bajo el encabezado" },
    { pagina: "2026 Porsche Carrera Cup Australia", desde: `id="Teams"`, tabla: "teams",
      nota: "artículo de temporada" },
  ],
  // `invierno`: la página va por temporadaDeInvierno, no por TEMPORADA. En
  // 2026–27 cambian las clases: Hypercar nueva, LMP3 pasa a la Asian Le Mans
  // Cup y GT pasa a llamarse GT3.
  asian_hypercar: [
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="Hypercar_Drivers_Championship"`, tabla: "drivers", minFilas: 2,
      nota: "la temporada es de invierno y a caballo de dos años; solo dos coches inscritos (AF Corse y Cetilar)" },
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="Hypercar_Teams_Championship"`, tabla: "teams",
      nota: "por coche" },
  ],
  asian_lmp2: [
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="LMP2_Drivers_Championship"`, tabla: "drivers",
      nota: "como Hypercar" },
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="LMP2_Teams_Championship"`, tabla: "teams",
      nota: "por coche" },
  ],
  asian_gt3: [
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="GT3_Drivers_Championship"`, tabla: "drivers",
      nota: "como Hypercar" },
    { pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="GT3_Teams_Championship"`, tabla: "teams",
      nota: "por coche" },
  ],
};

/** Las fuentes de la temporada en curso. Las plantillas sin año se quedan igual. */
export const FUENTES = Object.fromEntries(Object.entries(FUENTES_BASE).map(([serie, lista]) =>
  [serie, lista.map((f) => ({ ...f, pagina: paginaDelAnio(f.pagina, f.invierno ? temporadaDeInvierno() : TEMPORADA) }))]));

/**
 * Series que NO se intentan actualizar automáticamente, y por qué. Estar en
 * esta lista es una decisión, no un olvido: así el informe puede distinguir
 * «no cubierto todavía» de «no se debe cubrir».
 */
export const NO_AUTOMATIZABLES = {
  nascar:   "playoffs con eliminación: la tabla de puntos no decide el título",
  xfinity:  "mismo formato de playoffs que NASCAR Cup",
  trucks:   "mismo formato de playoffs que NASCAR Cup",
  // Como ELMS: la general no existe. Se publica por clases, y esas sí están
  // registradas (asian_hypercar, asian_lmp2, asian_gt3).
  asian_lms:"Asian LMS no publica clasificación general, solo por clase",
  elms:      "ELMS no publica clasificación general de pilotos, solo por clase",
};

// ── Nombres de equipo: de los de Wikipedia a los nuestros ───────────────────
//  Wikipedia nombra a los constructores como «constructor - motor» («McLaren -
//  Mercedes», «Haas - Ferrari») y a veces con el patrocinador delante
//  («Atlassian Williams»). Nosotros usamos el nombre corto.
//
//  Se resuelve en dos pasos, y el orden importa:
//
//  1. Quitar el sufijo del motor. Es seguro porque lo que queda sigue siendo
//     el nombre del equipo: «Red Bull Racing» y «Racing Bulls» son escuderías
//     distintas y siguen siéndolo después de recortar. Lo que NO se hace es
//     emparejar por prefijo, que sí las confundiría.
//  2. Una tabla explícita para las tres que aun así no coinciden, porque el
//     nombre lleva patrocinador o difiere de verdad.

/**
 * Series cuyas rondas son CARRERAS, no fines de semana.
 *
 * La misma palabra significa cosas distintas según el campeonato: nuestros
 * datos ya contaban así Supercars (38) o la DTM (16). No es cosmético, porque
 * `done` y `rounds` multiplican el tope del título, que es por fin de semana.
 * Contar carreras sobrestima lo que queda y retrasa al campeón; contar fines de
 * semana donde caben más carreras de las previstas lo adelantaría. Por eso, en
 * caso de duda, una serie va aquí.
 */
export const UNIDAD_CARRERAS = new Set([
  "indycar", "formula_e", "frec", "rookies_cup", "dtm", "supercars", "gtws",
  "indynxt", "motoamerica", "bsb", "f1_academy", "porsche_asia",
  "porsche_australia", "asian_hypercar", "asian_lmp2", "asian_gt3", "btcc",
]);

export { claveNombre as clave } from "../src/data/nombres.js";

/**
 * El nombre sin lo que la página le cuelga: novato («Hauger RY», «Collet R»,
 * «Queen (R)»), júnior del DTM («Lawson J»), trofeo femenino («Bühler R F»),
 * promoción del BSB («Rollo PW»), fallecido («Rouse †») y las comillas de un
 * apodo («" Bankcy "»). Con ellas, la misma persona tenía dos fichas.
 */
export const sinMarcas = (s) => (s || "")
  .replace(/(\s*\([A-Z]{1,3}\)|\s+(RY?|J|F|PW)|\s*[†‡])+\s*$/, "")
  .replace(/^\s*["“]\s*|\s*["”]\s*$|^'(?=.*'$)|'$/g, "")
  .replace(/,(?= Jr\.)/, "")
  .trim();

/**
 * Identidad de una fila. Con dorsal es dorsal + nombre: el dorsal solo no basta,
 * porque de un año a otro pasa a otro equipo y compararía coches distintos.
 */
export const claveDeFila = (nombre, dorsal, usaDorsal) => (usaDorsal && dorsal ? dorsal + "|" : "") + claveNombre(nombre);

// País de la bandera que pinta Wikipedia → código ISO. Solo hace falta para
// quien aún no está en nuestras tablas.
const ISO_PAIS = {
  Andorra:"AD", Angola:"AO", Argentina:"AR", Australia:"AU", Austria:"AT", Bahrain:"BH", Barbados:"BB", Belgium:"BE", Bolivia:"BO", Brazil:"BR",
  Bulgaria:"BG", Canada:"CA", Chile:"CL", China:"CN", Colombia:"CO", Croatia:"HR", Cyprus:"CY", "Czech Republic":"CZ",
  Czechia:"CZ", Denmark:"DK", Ecuador:"EC", Estonia:"EE", Finland:"FI", France:"FR", Germany:"DE", Greece:"GR",
  "Hong Kong":"HK", Hungary:"HU", Iceland:"IS", India:"IN", Indonesia:"ID", Ireland:"IE", "Republic of Ireland":"IE",
  Israel:"IL", Italy:"IT", Japan:"JP", Jordan:"JO", Kazakhstan:"KZ", Kuwait:"KW", Latvia:"LV", Lebanon:"LB",
  Liechtenstein:"LI", Lithuania:"LT", Luxembourg:"LU", Macau:"MO", Malaysia:"MY", Malta:"MT", Mexico:"MX", Monaco:"MC",
  Morocco:"MA", Netherlands:"NL", "New Zealand":"NZ", Norway:"NO", Oman:"OM", Paraguay:"PY", Peru:"PE", Philippines:"PH",
  Poland:"PL", Portugal:"PT", Qatar:"QA", Romania:"RO", Russia:"RU", "Saudi Arabia":"SA", Serbia:"RS", Singapore:"SG",
  Slovakia:"SK", Slovenia:"SI", "South Africa":"ZA", "South Korea":"KR", Spain:"ES", Sweden:"SE", Switzerland:"CH",
  Taiwan:"TW", "Chinese Taipei":"TW", Thailand:"TH", Turkey:"TR", "Türkiye":"TR", Ukraine:"UA",
  "United Arab Emirates":"AE", "United Kingdom":"GB", "Great Britain":"GB", England:"GB", Scotland:"GB", Wales:"GB",
  "Northern Ireland":"GB", "United States":"US", Uruguay:"UY", Venezuela:"VE", Vietnam:"VN",
};

/** Emoji de bandera de un país en inglés, o "" si no se conoce. */
export function banderaDe(pais) {
  const iso = ISO_PAIS[pais];
  return iso ? String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";
}

/** Equipos cuyo nombre recortado sigue sin coincidir con el nuestro. */
export const EQUIVALENCIAS_EQUIPO = {
  "red bull racing":    "Red Bull",
  "atlassian williams": "Williams",
  "aston martin aramco": "Aston Martin",
  // La clave de nombre quita los números: «WRT2» y «WRT» serían el mismo
  // equipo. TGR-WRT2 es el nombre corto con el que Toyota inscribe al segundo.
  "toyota gazoo racing wrt2": "TGR-WRT2",
};

/**
 * Filas que las tablas traen pero no son equipos: marcadores de los pilotos
 * que no tomaron la salida, pies de tabla, etc.
 */
export const FILAS_NO_EQUIPO = new Set(["dns", "dnf", "dsq", "wd", "ret", "source", "sources"]);

/**
 * Nombre de equipo de la fuente → nombre nuestro.
 * @param {string} nombre
 */
export function normalizaEquipo(nombre) {
  // El guion puede ser «-» o «–» y venir con o sin espacios.
  const sinMotor = nombre.split(/\s[-–—]\s/)[0].trim();
  const k = sinMotor.toLowerCase();
  return EQUIVALENCIAS_EQUIPO[k] || sinMotor;
}
