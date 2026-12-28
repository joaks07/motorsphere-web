// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/temporadaActual.js
//  Resumen de la temporada en curso de un piloto, compuesto al vuelo desde la
//  clasificación.
//
//  POR QUÉ NO ES TEXTO GUARDADO: la línea de 2026 de cada biografía estaba
//  escrita a mano y se quedó congelada en Mónaco (ronda 6) — decía cosas como
//  "P4 campeonato" o "4 victorias en 5 carreras" mientras la tabla de al lado
//  ya iba por la ronda 12. Derivándola de STANDINGS_DATA no puede volver a
//  desfasarse: se actualiza sola cada vez que se actualiza la clasificación.
// ════════════════════════════════════════════════════════════════════════════
import { SEARCH_DATA } from "./searchData.js";
import { tablasDePilotos, parrillasDePilotos } from "./tablasPilotos.js";
import { temporadaDeDatos } from "./temporadaDeDatos.js";
import { claveNombre } from "./nombres.js";
import { yaEnTablas } from "./carreraVerificada.js";

export { TEMPORADA } from "../config/temporada.js";
import { TEMPORADA } from "../config/temporada.js";

// code → { serie, nombre } para poder localizar al piloto en su clasificación
// aunque la ficha se abra desde otra categoría.
let _porCodigo = null;
function porCodigo() {
  if (_porCodigo) return _porCodigo;
  _porCodigo = {};
  for (const d of SEARCH_DATA) {
    if (d.type === "piloto" && d.code) _porCodigo[d.code] = d;
  }
  return _porCodigo;
}

/** Fila de la clasificación del piloto `code`, o null si no compite este año. */
export function filaDe(code, serieUI) {
  const ficha = porCodigo()[code];
  if (!ficha) return null;
  const cat = ficha.cat || serieUI;
  const nombre = claveNombre(ficha.name);
  for (const t of tablasDePilotos()) {
    if (t.cat !== cat || (ficha.subcat && t.subcat !== ficha.subcat)) continue;
    const fila = t.datos.drivers.find(d => d.name.split(" / ").some(n => claveNombre(n) === nombre));
    if (fila) return { ...fila, clave: t.clave, serie: t.datos };
  }
  return null;
}

/**
 * Ficha de quien no tiene biografía escrita: solo lo que dice la clasificación.
 * Número, edad y trayectoria se quedan sin definir, que es lo que sabemos.
 */
export function perfilDeTemporada(item, serieUI) {
  const fila = filaDe(item.code, serieUI);
  return {
    soloTemporada: true, full: item.name, champ: 0, career: [],
    // Quien solo está en la parrilla de la temporada siguiente aún no tiene
    // puntos: un 0 diría que corrió y no sumó.
    pos: fila?.pos, wins: fila?.wins, podiums: fila?.podiums, pts2026: fila?.pts ?? (item.debut ? null : item.pts),
    ...(item.debut ? { debut: item.debut } : {}),
  };
}

/** true si el piloto lidera su campeonato en curso (no el de una temporada ya cerrada). */
export function esLider(code, serieUI) {
  const fila = filaDe(code, serieUI);
  return !!fila && fila.pos === 1 && temporadaDeDatos(fila.serie) >= TEMPORADA;
}

/** Su equipo en la parrilla de la temporada siguiente (o en curso) de su categoría. */
export function equipoEnParrilla(ficha) {
  if (!ficha) return null;
  const nombre = claveNombre(ficha.name);
  for (const p of parrillasDePilotos()) {
    if (p.cat !== ficha.cat || (ficha.subcat && p.subcat && p.subcat !== ficha.subcat)) continue;
    const fila = p.datos.drivers.find((d) => claveNombre(d.name) === nombre);
    if (fila) return { anio: p.anio, cat: p.subcat ? `${p.cat} ${p.subcat}` : p.cat, team: fila.team };
  }
  return null;
}

/**
 * La temporada que corre ahora en su tabla, con el formato de las trayectorias,
 * si el Histórico no la tiene: la que está en juego y las cerradas de las series
 * que no se archivan año a año (F4, copas Porsche, clases del WEC).
 * @param {Array} trayectoria  la de trayectoriaDe
 * @returns {Array}  una línea o ninguna
 */
export function temporadaEnTabla(ficha, serieUI, trayectoria = []) {
  const fila = ficha && filaDe(ficha.code, serieUI);
  if (!fila) return [];
  const anio = temporadaDeDatos(fila.serie);
  if (yaEnTablas(trayectoria, [anio, fila.clave])) return [];
  const terminada = anio < TEMPORADA && fila.serie.done >= fila.serie.rounds;
  return [[anio, fila.clave, fila.pos, fila.pts ?? null, fila.wins ?? 0, fila.team || "", ...(terminada ? [] : ["c"])]];
}

/** La línea de la parrilla del año que viene, o null si no está o ya corre. */
export function lineaDeParrilla(ficha, tablas = []) {
  const p = equipoEnParrilla(ficha);
  if (!p || tablas.some((f) => f[0] === p.anio && f[6] === "c")) return null;
  return { year: p.anio, series: p.cat, team: p.team, inscrito: true };
}

const MESES = { ene: 0, jan: 0, feb: 1, mar: 2, abr: 3, apr: 3, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, sep: 8, oct: 9, nov: 10, dic: 11, dec: 11 };

/** Edad hoy a partir de «25 Ago 2006»; null si la fecha no está completa. */
export function edadDesde(dob, hoy = new Date()) {
  const m = /^(\d{1,2}) (\p{L}{3})\p{L}* (\d{4})$/u.exec((dob || "").trim());
  const mes = m && MESES[m[2].toLowerCase()];
  if (mes == null) return null;
  const edad = hoy.getFullYear() - Number(m[3]);
  const cumplidos = hoy.getMonth() > mes || (hoy.getMonth() === mes && hoy.getDate() >= Number(m[1]));
  return cumplidos ? edad : edad - 1;
}

/** La biografía con la edad de hoy: la escrita caducaba en cada cumpleaños. */
export function perfilAlDia(escrito) {
  const edad = edadDesde(escrito?.dob);
  return edad != null && edad !== escrito.age ? { ...escrito, age: edad } : escrito;
}

/**
 * Las cifras de la cabecera de una ficha, con su año. Salen siempre de una
 * tabla: la de su categoría o, si ya no está en ella, la última archivada.
 *
 * Las escritas a mano no valían: casi todas eran las de 2026 paradas a mitad de
 * año, otras las de toda la carrera (Sainz, «31 podios») y ninguna lo decía.
 * Las poles y las carreras disputadas no se enseñan porque ninguna fuente
 * nuestra las da para todas las series.
 * @param {Array} [trayectoria]  la de trayectoriaDe
 * @returns {{ anio:number, serie?:string, pos?:number, wins?:number, podiums?:number, pts?:number }|null}
 */
export function cifrasDeCabecera(code, serieUI, trayectoria = []) {
  const fila = filaDe(code, serieUI);
  if (fila) return { anio: temporadaDeDatos(fila.serie), pos: fila.pos, wins: fila.wins, podiums: fila.podiums, pts: fila.pts };
  const ultima = trayectoria.at(-1);
  if (!ultima) return null;
  const [anio, serie, pos, pts, wins] = ultima;
  return { anio, serie, pos, wins, pts };
}
