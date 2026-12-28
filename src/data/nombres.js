// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/nombres.js — identidad de un piloto entre fuentes
// ════════════════════════════════════════════════════════════════════════════

const sinAcentos = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  // Estas dos no se descomponen con NFD y se perderían al quitar lo que no es letra.
  .replace(/ł/g, "l").replace(/ø/g, "o");
const soloLetras = (s) => sinAcentos(s)
  .replace(/\b(jr|sr|junior|senior|ii|iii)\b\.?/g, "")
  .replace(/[^a-z]/g, "");

/**
 * La misma persona escrita de dos formas que no se parecen lo bastante: sin
 * esto tenía dos fichas, cada una con media carrera. La grafía que manda es la
 * de la parrilla o la clasificación en curso, que es la que usa el Fantasy.
 */
const OTRO_NOMBRE = {
  // Comprobadas en Wikipedia: los dos nombres llevan al mismo artículo.
  "Alejandro García": "Alex García",
  "Alex Albon": "Alexander Albon",
  "Antonio Cairoli": "Tony Cairoli",
  "Benjamin Barker": "Ben Barker",
  "Cam Waters": "Cameron Waters",
  "Daniel Harper": "Dan Harper",
  "Javier Forés": "Xavi Forés",
  "Jonathan Adam": "Jonny Adam",
  "Juju": "Juju Noda",
  "Marcus Winkelhock": "Markus Winkelhock",
  "Marvin Kirchofer": "Marvin Kirchhöfer",
  "Matthew Bell": "Matt Bell",
  "Matthew Payne": "Matt Payne",
  "Michael Christopher Jr.": "Mike Christopher Jr.",
  "Newman Chi": "Zhenrui Chi",
  "Nico Varrone": "Nicolás Varrone",
  "Philip Hanson": "Phil Hanson",
  "Robert Huff": "Rob Huff",
  "Rui-Heng Yeh": "Enzo Yeh",
  "Thomas Fleming": "Tom Fleming",
  "Toprak Razgatlioglu": "Toprak Razgatlıoğlu",
  "Tymoteusz Kucharczyk": "Tymek Kucharczyk",
  // Sin artículo: erratas o diminutivos con la misma bandera y el mismo equipo
  // o campeonato, y nunca los dos como filas distintas de una tabla.
  "Carl Phillip Bernadotte": "Carl Philip Bernadotte",
  "Daniel Roos": "Daniel Ros",
  "Finlay Hutchinson": "Finlay Hutchison",
  "Ilya Mykhalchyk": "Ilya Mikhalchik",
  "Jason M. White": "Jason White",
  "Jesse van Kujk": "Jesse van Kuijk",
  "Jim McGuire": "James McGuire",
  "Kgopotso Mononyani": "Kgopotso Mononyane",
  "Kjelle Lejonkrands": "Kjelle Lejonkrans",
  "Lucas Goreneveld": "Lucas Groeneveld",
  "Maksimilian Popov": "Maximilian Popov",
  "Max Wiser": "Massimiliano Wiser",
  "Nicholas Adcock": "Nick Adcock",
  "Nick Adock": "Nick Adcock",
  "Ollie Wilkinson": "Oliver Wilkinson",
  "Patrick Rundquist": "Patrick Rundqvist",
  "Pontus Fredericsson": "Pontus Fredricsson",
  "Robert Wheldon": "Rob Wheldon",
  "Terence Woodward": "Terrence Woodward",
};
const CONOCIDOS = new Map(Object.entries(OTRO_NOMBRE).map(([otro, bueno]) => [soloLetras(otro), bueno]));
const conocido = (s) => CONOCIDOS.get(soloLetras(s)) || s;

/**
 * Clave para emparejar nombres entre fuentes.
 *
 * Quita acentos, puntuación y los sufijos de parentesco: Wikipedia escribe
 * «Carlos Sainz Jr.» donde nosotros ponemos «Carlos Sainz», y sin esto el
 * informe los daba como dos personas distintas.
 */
export const claveNombre = (s) => soloLetras(conocido(s));

/**
 * Código de un piloto que solo conocemos por la clasificación.
 *
 * Lleva la serie porque el mismo piloto puede correr en dos campeonatos, y la
 * tilde para distinguirlo de los códigos escritos a mano (ANT, RUS…).
 */
export const codigoDeFila = (serie, nombre) => `${serie}~${claveNombre(nombre)}`;

/** true si el código salió de una clasificación y no es una abreviatura real. */
export const esCodigoGenerado = (codigo) => (codigo || "").includes("~");

/**
 * Las palabras de un nombre, normalizadas y en orden alfabético.
 *
 * claveNombre pega las palabras, y así «Zhou Guanyu» y «Guanyu Zhou» son dos
 * claves distintas. Con las palabras ordenadas son la misma, y además se puede
 * reconocer a «Andrea Kimi Antonelli» como «Kimi Antonelli» (ver mismaPersona).
 * Las iniciales seguidas van juntas: «A. J. Allmendinger» es «AJ Allmendinger».
 */
const INICIALES = /\b([a-z])[.\s]+(?=[a-z]\b)/g;
export const palabrasNombre = (s) => sinAcentos(conocido(s))
  .replace(INICIALES, "$1")
  .split(/[^a-z]+/).filter((p, i) => p && !(i > 0 && /^(jr|sr|junior|senior|ii|iii)$/.test(p)))
  .sort();

// Como se teclea en un buscador: sin acentos, puntos ni apóstrofos.
const comoSeTeclea = (s) => sinAcentos(s).replace(INICIALES, "$1").replace(/['’.]/g, "")
  .replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/đ/g, "d").replace(/ı/g, "i")
  .replace(/[^a-z0-9]+/g, " ").trim();

/**
 * ¿Sale `texto` al buscar `busqueda`? Casi nadie teclea los acentos, y «perez»
 * no encontraba a Pérez ni «hulkenberg» a Hülkenberg. Vale en cualquier orden
 * («verstappen max») y con el otro nombre de quien tiene dos.
 */
export function coincide(texto, busqueda) {
  const t = comoSeTeclea(texto), q = comoSeTeclea(conocido(busqueda));
  return !!q && q.split(" ").every((p) => t.includes(p));
}

/** «A», «A y B», «A, B y C». */
export const enLista = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`);

// Un nombre cabe en el otro y aun así son dos. Los Hill y los Felbermayr (padre
// e hijo) corren en la misma tabla; el Jack Miller de MotoGP salía con las
// temporadas de Indy NXT del estadounidense; los Berg son de Canadá y Noruega,
// y «Jason A. White» es el estadounidense («Jason White» es el canadiense).
const DISTINTOS = new Set([
  ["Austin Hill", "Austin J. Hill"],
  ["Horst Felbermayr Jr.", "Horst Felix Felbermayr"],
  ["Jack Miller", "Jack William Miller"],
  ["Alexander Berg", "Alexander Hagen Berg"],
  ["Jason White", "Jason A. White"],
].map(([a, b]) => `${palabrasNombre(a).join(" ")}|${palabrasNombre(b).join(" ")}`));

/**
 * ¿Son la misma persona? Mismas palabras en cualquier orden, o un nombre con
 * al menos dos palabras contenido en el otro («Kimi Antonelli» ⊂ «Andrea Kimi
 * Antonelli»). Con una sola palabra no basta: «Márquez» son dos hermanos.
 */
export function mismaPersona(a, b) {
  const pa = palabrasNombre(a), pb = palabrasNombre(b);
  const [menor, mayor] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  if (menor.length < 2 || menor.length === mayor.length) return pa.join(" ") === pb.join(" ") && pa.length > 0;
  return menor.every((p) => mayor.includes(p)) && !DISTINTOS.has(`${menor.join(" ")}|${mayor.join(" ")}`);
}
