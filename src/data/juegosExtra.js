// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/juegosExtra.js — motor de los minijuegos rápidos
//
//   · Adivina el circuito: el trazado sin nombre; cada fallo dice a cuántos
//     kilómetros y hacia dónde está el bueno, y destapa una pista.
//   · ¿Más o menos?: dos pilotos de la misma categoría, ¿quién lleva más
//     puntos este año? Se juega a racha.
//   · Semáforo: los cinco rojos de la salida; se mide la reacción al apagarse.
//
//  Como el juego del piloto, el reto diario sale de la fecha: todos juegan el
//  mismo sin servidor.
// ════════════════════════════════════════════════════════════════════════════
import { CIRCUITS } from "./circuits.js";
import { STANDINGS_DATA } from "./standings.js";
import { TRAZADOS_JUEGO } from "./trazadosJuego.js";
import { FICHAS_CIRCUITOS } from "./fichasCircuitos.js";
import { hash, hoyISO } from "./minigames.js";

const sinTildes = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ── Adivina el circuito ─────────────────────────────────────────────────────
export const INTENTOS_CIRCUITO = 6;

/**
 * Circuitos jugables: los dibujados para el juego (trazadosJuego.js) y los de
 * la ficha que no llevan texto. `credito` es null en los dibujos propios
 * (crédito de OpenStreetMap) y el del autor en los de Commons.
 */
export function poolCircuitos(dibujados = TRAZADOS_JUEGO, fichas = FICHAS_CIRCUITOS) {
  const propios = new Set(dibujados);
  return CIRCUITS
    .filter(c => Number.isFinite(c.lat) && Number.isFinite(c.lon))
    .map(c => {
      if (propios.has(c.id)) return { ...c, dibujo: `/trazados/juego/${c.id}.svg`, credito: null };
      const t = fichas[c.id]?.trazado;
      if (t?.rotulado !== false) return null;
      return { ...c, dibujo: t.src, credito: t.src.startsWith("/") ? null : t };
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Categorías con trazados suficientes para jugar (claves de la interfaz: F1,
 * MotoGP…). Con menos de tres circuitos se adivinaría a la primera.
 */
export function categoriasCircuito(pool = poolCircuitos(), minimo = 3) {
  const cuenta = {};
  for (const c of pool) for (const k of c.categories || []) cuenta[k] = (cuenta[k] || 0) + 1;
  return Object.keys(cuenta).filter(k => cuenta[k] >= minimo).sort((a, b) => cuenta[b] - cuenta[a] || a.localeCompare(b));
}

/** Los circuitos del pool en los que corre alguna de estas categorías. */
export const filtrarCircuitos = (pool, categorias) =>
  categorias ? pool.filter(c => (c.categories || []).some(k => categorias.includes(k))) : pool;

export function circuitoDelDia(fecha = hoyISO(), pool = poolCircuitos(), semilla = "") {
  // Sin semilla, la de siempre: el reto global de hoy no cambia con esto.
  return pool.length ? pool[hash(`circuito:${semilla ? semilla + ":" : ""}${fecha}`) % pool.length] : null;
}

export function circuitoAleatorio(excluir = [], pool = poolCircuitos()) {
  const lista = pool.filter(c => !excluir.includes(c.id));
  const de = lista.length ? lista : pool;
  return de.length ? de[Math.floor(Math.random() * de.length)] : null;
}

/** Circuitos que casan con lo escrito (nombre, ciudad o país), sin los ya probados. */
export function sugerenciasCircuito(texto, probados = [], pool = poolCircuitos()) {
  const q = sinTildes(texto.trim());
  if (q.length < 2) return [];
  return pool
    .filter(c => !probados.includes(c.id))
    .filter(c => [c.name, c.city, c.country].some(x => sinTildes(x).includes(q)))
    .slice(0, 8);
}

const rad = (g) => (g * Math.PI) / 180;

/** Kilómetros y rumbo (0° = norte) de un circuito al otro. */
export function distanciaYRumbo(desde, hasta) {
  const [la1, la2] = [rad(desde.lat), rad(hasta.lat)];
  const dLa = la2 - la1, dLo = rad(hasta.lon - desde.lon);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLo / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  const y = Math.sin(dLo) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLo);
  const rumbo = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return { km: Math.round(km), rumbo };
}

const FLECHAS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"];
export const flechaDe = (rumbo) => FLECHAS[Math.round(rumbo / 45) % 8];

/**
 * Pistas que se destapan con cada fallo, en este orden: país, longitud,
 * categorías y ciudad. Con cero fallos no se da ninguna.
 */
export const PISTAS_CIRCUITO = ["pais", "longitud", "categorias", "ciudad"];
export const pistasVisibles = (fallos) => PISTAS_CIRCUITO.slice(0, Math.min(fallos, PISTAS_CIRCUITO.length));

// ── ¿Más o menos? ───────────────────────────────────────────────────────────
// Solo categorías grandes y con puntos: en una tabla de 30 con la mitad a cero
// la pregunta se volvería una lotería.
export const SERIES_MAS_O_MENOS = ["f1", "motogp", "moto2", "moto3", "indycar", "nascar", "wec", "worldsbk", "formula_e", "f2", "f3", "supergt", "dtm", "supercars"];

export function poolMasOMenos(series = SERIES_MAS_O_MENOS, datos = STANDINGS_DATA) {
  const pool = [];
  for (const clave of series) {
    const d = datos[clave];
    for (const x of d?.drivers || []) {
      if (!Number.isFinite(x.pts) || x.pts <= 0 || !x.name || x.name.includes(" / ")) continue;
      pool.push({ id: `${clave}:${x.name}`, nombre: x.name, bandera: x.flag, equipo: x.team,
        serie: clave, serieNombre: d.short || d.name || clave, pts: x.pts });
    }
  }
  return pool;
}

/**
 * Dos pilotos de la misma categoría con puntos distintos. `azar` es una
 * función que devuelve [0, 1), para poder probarlo.
 */
export function nuevaPareja(pool, azar = Math.random) {
  const porSerie = {};
  for (const p of pool) (porSerie[p.serie] ||= []).push(p);
  const series = Object.keys(porSerie).filter(s => new Set(porSerie[s].map(p => p.pts)).size >= 2);
  if (!series.length) return null;
  const lista = porSerie[series[Math.floor(azar() * series.length)]];
  for (let i = 0; i < 50; i++) {
    const a = lista[Math.floor(azar() * lista.length)];
    const b = lista[Math.floor(azar() * lista.length)];
    if (a.id !== b.id && a.pts !== b.pts) return [a, b];
  }
  const ordenada = [...lista].sort((x, y) => y.pts - x.pts);
  return [ordenada[0], ordenada.at(-1)];
}

/** ¿Acertó quien eligió `elegido` como el de más puntos? */
export const aciertaMasOMenos = ([a, b], elegido) => elegido.pts === Math.max(a.pts, b.pts);

// ── Semáforo ────────────────────────────────────────────────────────────────
// Se encienden cinco luces, una por segundo, y se apagan todas a la vez tras
// una espera al azar: es lo que hace imposible anticiparse.
export const LUZ_MS = 1000;
export const ESPERA_MIN_MS = 200;
export const ESPERA_MAX_MS = 3000;

export const esperaAleatoria = (azar = Math.random) =>
  Math.round(ESPERA_MIN_MS + azar() * (ESPERA_MAX_MS - ESPERA_MIN_MS));

/**
 * Nivel de una reacción, en ms. Un piloto de F1 sale en torno a 0,2 s; por
 * debajo de 0,1 s es imposible reaccionar a un estímulo y se cuenta como
 * anticipación (salida en falso).
 */
export function valorarReaccion(ms) {
  if (ms < 100) return "anticipada";
  if (ms < 200) return "piloto";
  if (ms < 260) return "rapida";
  if (ms < 350) return "normal";
  return "lenta";
}

/** Cuántas marcas guarda la tabla personal. */
export const MARCAS_PERSONALES = 10;

/**
 * Añade una marca a la tabla personal: ordenada de mejor a peor, con las
 * `MARCAS_PERSONALES` mejores. A igual tiempo va antes la más antigua, que
 * llegó primero.
 */
export function anadirMarca(top = [], ms, fecha) {
  return [...top, { ms, fecha }]
    .sort((a, b) => a.ms - b.ms || String(a.fecha ?? "").localeCompare(String(b.fecha ?? "")))
    .slice(0, MARCAS_PERSONALES);
}

/**
 * Tabla personal de quien ya jugaba antes de que existiera: su mejor marca y
 * sus últimas salidas, sin fecha. La mejor puede estar también entre las
 * últimas (es la misma salida): se cuenta una sola vez.
 */
export function topInicial(mejor, ultimos = []) {
  const resto = ultimos.filter(Number.isFinite);
  if (Number.isFinite(mejor)) {
    const i = resto.indexOf(mejor);
    if (i >= 0) resto.splice(i, 1);
    resto.unshift(mejor);
  }
  return resto.reduce((top, ms) => anadirMarca(top, ms, null), []);
}
