// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/minigames.js — motor del juego de deducción
//
//  Se adivina un piloto en 8 intentos. Cada intento devuelve pistas por
//  atributo: equipo y nacionalidad aciertan o no, y posición, puntos,
//  victorias y podios dicen si la solución está por encima o por debajo.
//
//  POR QUÉ ESTOS SEIS ATRIBUTOS: son los únicos con cobertura del 100 % en las
//  cinco categorías. El número de dorsal, la edad y los títulos solo existen
//  para ~70 % de los pilotos, y usarlos filtraría información por la puerta de
//  atrás: un "—" delataría que es un piloto poco documentado.
//
//  El reto diario sale de la fecha, así que todos juegan el mismo sin
//  necesidad de servidor.
// ════════════════════════════════════════════════════════════════════════════
import { STANDINGS_DATA } from "./standings.js";
import { isoFromEmoji } from "../lib/flagIso.js";
import { SERIES_KEY } from "./seriesKeys.js";

export const INTENTOS = 8;

export const SERIES_JUEGO = [
  { key: "f1",      nombre: "F1" },
  { key: "motogp",  nombre: "MotoGP" },
  { key: "nascar",  nombre: "NASCAR" },
  { key: "indycar", nombre: "IndyCar" },
  { key: "wec",     nombre: "WEC" },
];

// Por debajo de esto una categoría no da para un juego de deducción: con
// pocos pilotos las pistas lo resuelven solas.
const MIN_PILOTOS = 10;

// Continente por país, solo para la pista intermedia de nacionalidad (ámbar).
// Un país que no esté aquí simplemente no da pista parcial: se prefiere no
// decir nada a decir algo mal.
const CONTINENTES = {
  eu: ["es","fr","it","gb","de","nl","be","pt","ch","at","dk","se","no","fi","ie","pl","cz","mc","tr","ua","hu","ee","lv","lt","sk","si","hr","gr","ro","bg","lu"],
  am: ["us","ca","mx","br","ar","co","cl","uy","pe","ve","bb","tt","ec","py"],
  as: ["jp","th","my","id","cn","in","kr","sg","ph","vn","ae","sa","qa","bh","il"],
  oc: ["au","nz","fj"],
  af: ["za","ma","ke","ng","eg","tn"],
};
const CONTINENTE_POR_ISO = Object.fromEntries(
  Object.entries(CONTINENTES).flatMap(([c, paises]) => paises.map(p => [p, c]))
);

const _cache = new Map();

/**
 * Pilotos jugables de una categoría. Se descartan los que no tengan los seis
 * atributos completos: sin ellos las pistas serían inconsistentes.
 */
export function buildPool(serieKey) {
  if (_cache.has(serieKey)) return _cache.get(serieKey);
  const d = STANDINGS_DATA[serieKey];
  const pool = !d?.drivers ? [] : d.drivers
    .filter(x =>
      // «A / B» es un coche con su tripulación, no un piloto: en GT y
      // resistencia la tabla a veces viene así.
      x.name?.trim() && !x.name.includes(" / ") && x.team && x.team !== "—" &&
      x.flag && x.flag !== "🏳️" &&
      Number.isFinite(x.pos) && Number.isFinite(x.pts) &&
      Number.isFinite(x.wins) && Number.isFinite(x.podiums))
    .map(x => {
      const iso = isoFromEmoji(x.flag);
      return {
        id: `${serieKey}:${x.name}`,
        serie: serieKey,
        serieNombre: d.short || d.name || serieKey,
        nombre: x.name,
        equipo: x.team,
        bandera: x.flag,
        iso,
        continente: iso ? CONTINENTE_POR_ISO[iso] || null : null,
        pos: x.pos,
        pts: x.pts,
        wins: x.wins,
        podiums: x.podiums,
      };
    });
  _cache.set(serieKey, pool);
  return pool;
}

/**
 * Categorías con pilotos suficientes para jugar, con la clave de la interfaz
 * (F1, MotoGP…), que es la que usa el selector común de los juegos.
 */
export function categoriasPiloto() {
  return Object.entries(SERIES_KEY)
    .filter(([, k]) => buildPool(k).length >= MIN_PILOTOS)
    .map(([ui]) => ui);
}

const lista = (claves) => (Array.isArray(claves) ? claves : [claves]);
const claveDe = (claves) => lista(claves).join("+");

/**
 * Pilotos de una o varias categorías (claves de STANDINGS_DATA). Acepta una
 * clave suelta, como antes, o una lista.
 */
export function poolDe(claves) {
  const ks = lista(claves);
  return ks.length === 1 ? buildPool(ks[0]) : ks.flatMap(k => buildPool(k));
}

// ── Reto del día ────────────────────────────────────────────────────────────
// Hash FNV-1a: barato y estable entre navegadores. La lista se ordena por
// nombre —no por posición— para que actualizar la clasificación no cambie el
// piloto del día a mitad de partida.
export function hash(txt) {
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) {
    h ^= txt.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export const hoyISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function retoDelDia(claves, fecha = hoyISO()) {
  const pool = [...poolDe(claves)].sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id));
  if (!pool.length) return null;
  return pool[hash(`${claveDe(claves)}:${fecha}`) % pool.length];
}

export function retoAleatorio(claves, excluirIds = []) {
  const todos = poolDe(claves);
  const quedan = todos.filter(p => !excluirIds.includes(p.id));
  const de = quedan.length ? quedan : todos;
  return de.length ? de[Math.floor(Math.random() * de.length)] : null;
}

// ── Comparación ─────────────────────────────────────────────────────────────
// "mayor"/"menor" describen SIEMPRE a la solución respecto al intento: "mayor"
// significa que el piloto buscado tiene un valor más alto que el que probaste.
const cmpNum = (intento, solucion) =>
  intento === solucion ? "ok" : (solucion > intento ? "mayor" : "menor");

export function comparar(intento, solucion) {
  return {
    // Solo se enseña cuando se juega con varias categorías; con una sola
    // siempre acierta.
    serie: intento.serie === solucion.serie ? "ok" : "no",
    equipo: intento.equipo === solucion.equipo ? "ok" : "no",
    nacionalidad: intento.bandera === solucion.bandera
      ? "ok"
      : (intento.continente && intento.continente === solucion.continente ? "cerca" : "no"),
    pos: cmpNum(intento.pos, solucion.pos),
    pts: cmpNum(intento.pts, solucion.pts),
    wins: cmpNum(intento.wins, solucion.wins),
    podiums: cmpNum(intento.podiums, solucion.podiums),
  };
}

export const CAMPOS = ["equipo", "nacionalidad", "pos", "pts", "wins", "podiums"];

// La categoría cuenta aparte: dos pilotos de series distintas pueden empatar
// en todo lo demás (mismo equipo «Ferrari», mismos puntos…).
export const acertado = (pistas) => pistas.serie !== "no" && CAMPOS.every(c => pistas[c] === "ok");

/** Cuadrícula de emojis para compartir, al estilo del Wordle. */
export function resumenEmoji(filas) {
  const icono = (estado) =>
    estado === "ok" ? "🟩" : estado === "cerca" ? "🟨" : estado === "mayor" ? "🔼" : estado === "menor" ? "🔽" : "⬛";
  return filas.map(f => CAMPOS.map(c => icono(f.pistas[c])).join("")).join("\n");
}

/**
 * Sugerencias para el buscador del juego. Se excluye lo ya probado para no
 * dejar repetir un intento sin querer.
 */
export function sugerencias(claves, texto, yaProbados = []) {
  const q = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  if (!q) return [];
  return poolDe(claves)
    .filter(p => !yaProbados.includes(p.id))
    .filter(p => p.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q))
    .slice(0, 8);
}
