// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · resultados-pendientes — ¿qué acaba de correr y aún no está?
//
//  Lo lanza el workflow «Resultados» (.github/workflows/resultados.yml) al
//  acabar el viernes, el sábado y el domingo. Mira el calendario y, para cada sesión que da puntos
//  (las marcadas con `puntos` en src/data/sessionFormats.js), calcula cuándo
//  terminó. Si terminó hace más de UNA HORA y menos de VENTANA, la serie está
//  pendiente: toca ir a Wikipedia a por sus resultados.
//
//  POR QUÉ UNA VENTANA Y NO SOLO EL DÍA. Wikipedia no publica a la hora: a
//  veces está en veinte minutos y a veces al día siguiente, y las horas del
//  calendario de la temporada nueva son aproximadas (horaAprox). Así que una
//  serie se sigue pidiendo en las ejecuciones siguientes hasta que sus datos
//  cambian; entonces queda «vista» hasta su próxima sesión. Con 72 horas, la
//  del lunes aún reintenta lo del viernes.
//
//  DOS PASOS, PORQUE ENTRE MEDIAS VAN LAS DESCARGAS:
//    node scripts/resultados-pendientes.mjs
//        Escribe .resultados-pendientes.json con las series pendientes y la
//        huella de sus datos actuales. En GitHub Actions deja también las
//        salidas `cats` (para resultados-por-carrera --cat=) y `series` (para
//        comprobar-standings --serie=). Sin pendientes, ambas vacías.
//    node scripts/resultados-pendientes.mjs --marcar
//        Vuelve a sacar las huellas. Las series cuyos datos han cambiado
//        quedan vistas en scripts/resultados-vistos.json. Salida `cambios`:
//        true si hay algo que publicar.
//
//  La huella no incluye la fecha de «actualizado»: si solo cambia la fecha, no
//  hay nada nuevo que publicar.
// ════════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { buildSessions } from "../src/data/sessionFormats.js";
import { duracionDe } from "../src/data/solapes.js";
import { CLASIFICACIONES_DE } from "./series-calendario.js";
import { TEMPORADA } from "../src/config/temporada.js";

// Las de invierno (2026–27) corren a caballo de dos años: su carrera de
// diciembre ya es de la temporada nueva.
const DE_INVIERNO = new Set(["AsianLMS"]);

const H = 3600000;
/** Margen tras el final de la sesión: lo que pediste, «1 h después o así». */
export const ESPERA = 1 * H;
/** Hasta cuándo se sigue preguntando si los resultados no aparecen. */
export const VENTANA = 72 * H;

const VISTOS = new URL("./resultados-vistos.json", import.meta.url);
const PENDIENTES = new URL("../.resultados-pendientes.json", import.meta.url);

/**
 * Las sesiones que dan puntos, con su final, de los eventos del calendario.
 * @param {Array} eventos UPCOMING_RACES
 * @param {(s: string) => string} norm normRaceSeries
 */
export function sesionesQuePuntuan(eventos, norm, temporada = TEMPORADA) {
  const fuera = [];
  for (const ev of eventos) {
    const cat = norm(ev.series);
    // Una temporada ya cerrada no se vuelve a pedir: los scripts leen la
    // página del año en curso, donde esas carreras no están.
    if (!DE_INVIERNO.has(cat) && (ev.temporada ?? new Date(ev.ts).getUTCFullYear()) < temporada) continue;
    for (const s of buildSessions({ ...ev, series: cat })) {
      if (!s.puntos) continue;
      fuera.push({ cat, evento: ev.name, sesion: s.key, fin: s.ts + duracionDe(s, ev).minutos * 60000 });
    }
  }
  return fuera;
}

/**
 * Categorías con alguna sesión acabada hace entre ESPERA y VENTANA que no
 * esté ya vista. Devuelve { cat: final de la última sesión pendiente }.
 */
export function pendientes(sesiones, vistos, ahora) {
  const fuera = {};
  for (const s of sesiones) {
    if (s.fin + ESPERA > ahora || s.fin + VENTANA < ahora) continue;
    if (s.fin <= (vistos[s.cat] ?? 0)) continue;
    fuera[s.cat] = Math.max(fuera[s.cat] ?? 0, s.fin);
  }
  return fuera;
}

/** Huella de los datos de una categoría, sin la fecha de actualización. */
export function huella(cat, auto, resultados) {
  const tablas = (CLASIFICACIONES_DE[cat] || []).map((k) => {
    const { actualizado: _fecha, ...resto } = auto[k] || {};
    return resto;
  });
  return createHash("sha1").update(JSON.stringify([tablas, resultados[cat] ?? null])).digest("hex");
}

// Los datos se leen del disco cada vez (con un parámetro que cambia), no de la
// caché de módulos: en --marcar tienen que ser los recién escritos.
async function datosActuales() {
  const v = `?v=${Date.now()}`;
  const { AUTO } = await import(new URL("../src/data/standings.auto.js", import.meta.url).href + v);
  const { RESULTADOS_POR_CARRERA } = await import(new URL("../src/data/raceResults.gt.js", import.meta.url).href + v);
  return { auto: AUTO, resultados: RESULTADOS_POR_CARRERA };
}

function salida(nombre, valor) {
  console.log(`${nombre}=${valor}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${nombre}=${valor}\n`);
}

const leerJson = (url, vacio) => (existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : vacio);

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const vistos = leerJson(VISTOS, {});
  const { auto, resultados } = await datosActuales();

  if (process.argv.includes("--marcar")) {
    const antes = leerJson(PENDIENTES, { pendientes: {}, huellas: {} });
    const cambiadas = Object.keys(antes.pendientes).filter((cat) => huella(cat, auto, resultados) !== antes.huellas[cat]);
    for (const cat of cambiadas) vistos[cat] = antes.pendientes[cat];
    if (cambiadas.length) writeFileSync(VISTOS, JSON.stringify(vistos, null, 2) + "\n");
    console.log(cambiadas.length ? `Con datos nuevos: ${cambiadas.join(", ")}` : "Ninguna serie tiene datos nuevos todavía.");
    salida("cambios", cambiadas.length > 0);
    salida("nuevas", cambiadas.join(", "));
  } else {
    const { UPCOMING_RACES, normRaceSeries } = await import("../src/data/calendar.js");
    const ahora = Number(process.argv.find((a) => a.startsWith("--ahora="))?.slice(8)) || Date.now();
    const p = pendientes(sesionesQuePuntuan(UPCOMING_RACES, normRaceSeries), vistos, ahora);
    const cats = Object.keys(p);
    const huellas = Object.fromEntries(cats.map((cat) => [cat, huella(cat, auto, resultados)]));
    writeFileSync(PENDIENTES, JSON.stringify({ pendientes: p, huellas }, null, 2));
    for (const [cat, fin] of Object.entries(p)) console.log(`· ${cat}: sesión acabada ${new Date(fin).toISOString().slice(0, 16)} UTC`);
    if (!cats.length) console.log("Nada pendiente: ninguna sesión que puntúe acabó hace entre 1 y 72 horas.");
    salida("cats", cats.join(","));
    salida("series", cats.flatMap((c) => CLASIFICACIONES_DE[c] || []).join(","));
  }
}
