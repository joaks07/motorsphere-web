// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · /api/calendar.ics — calendario al que suscribirse
//
//  El botón «.ics» del calendario descarga un archivo suelto: en cuanto Dorna
//  mueve un horario, lo que el usuario tiene guardado es mentira y no hay
//  forma de avisarle. Esto es lo otro: una URL que Google Calendar y Apple
//  Calendar consultan solos cada pocas horas, así que el calendario del
//  usuario se corrige cuando nosotros corregimos el dato.
//
//  FUNCIÓN ABIERTA, no de pago (decisión del 24/10/2026). Se planteó como Pro
//  y se abrió por una razón comercial: un feed suscrito vive un año entero en
//  el calendario de esa persona, con un enlace a Motorsphere en cada evento.
//  Como captación vale más que los dos euros al mes que habría dado.
//
//  PARÁMETROS (todos opcionales):
//    ?series=F1,MotoGP     solo esas categorías (claves de normRaceSeries)
//    ?sesiones=race,qualifying   qué sesiones; por defecto solo la carrera
//    ?sesiones=todas       el fin de semana completo, libres incluidos
//
//  No lleva estado ni identifica a nadie: la suscripción es la propia URL. Eso
//  significa que tampoco hay nada personal que filtrar si alguien la comparte.
// ════════════════════════════════════════════════════════════════════════════
import { UPCOMING_RACES, normRaceSeries } from "../src/data/calendar.js";
import { generarIcs } from "../src/data/ics.js";
import { TIPOS_CARRERA } from "../src/data/solapes.js";
import { SITIO } from "../src/config/sitio.js";

export const config = { runtime: "edge" };


/** Lista separada por comas → array limpio, o null si no vino nada. */
function lista(valor) {
  if (!valor) return null;
  const xs = valor.split(",").map(s => s.trim()).filter(Boolean);
  return xs.length ? xs : null;
}

export default function handler(req) {
  const url = new URL(req.url);

  // ── Qué series ────────────────────────────────────────────────────────────
  const pedidas = lista(url.searchParams.get("series"));
  let eventos = UPCOMING_RACES;
  let nombre = "Motorsphere · Motor";

  if (pedidas) {
    // Se compara en minúsculas para que ?series=motogp funcione igual que
    // ?series=MotoGP: nadie escribe una URL respetando mayúsculas.
    const quiero = new Set(pedidas.map(s => s.toLowerCase()));
    eventos = UPCOMING_RACES.filter(e => quiero.has(normRaceSeries(e.series).toLowerCase()));

    // EL NOMBRE SE CONSTRUYE CON LAS SERIES QUE EXISTEN, no con lo que vino
    // en la URL. Esto es defensa en profundidad: escapaTexto ya neutraliza
    // los saltos de línea —que es como se inyectarían eventos falsos en el
    // calendario de quien se suscriba a una URL manipulada—, pero aquí el
    // texto ni siquiera llega a salir del parámetro. Lo que no reconocemos
    // no se repite de vuelta.
    const reconocidas = [...new Set(eventos.map(e => normRaceSeries(e.series)))].sort();
    nombre = reconocidas.length
      ? `Motorsphere · ${reconocidas.slice(0, 6).join(", ")}${reconocidas.length > 6 ? "…" : ""}`
      : "Motorsphere";
  }

  // ── Qué sesiones ──────────────────────────────────────────────────────────
  const pedidasS = url.searchParams.get("sesiones");
  // TIPOS_CARRERA, no ["race"]: cinco campeonatos (F3, DTM, WorldSBK,
  // MotoAmerica y BSB) corren dos veces por fin de semana y sus sesiones se
  // llaman «race1» y «race2». Con el nombre exacto se perdían 18 eventos.
  const sesiones = !pedidasS ? TIPOS_CARRERA
    : pedidasS === "todas" ? null
    : lista(pedidasS);

  const cuerpo = generarIcs(eventos, { sesiones, nombre, sitio: SITIO });

  return new Response(cuerpo, {
    status: 200,
    headers: {
      // text/calendar es lo que hace que el navegador y el móvil ofrezcan
      // «suscribirse» en vez de descargar un archivo de texto.
      "content-type": "text/calendar; charset=utf-8",
      // Doce horas de caché: los horarios no cambian cada minuto y un feed
      // público puede recibir muchas consultas automáticas. stale-while-
      // revalidate deja servir el anterior mientras se regenera, así que
      // nadie espera.
      "cache-control": "public, max-age=43200, stale-while-revalidate=86400",
      // Permite que una web ajena lo lea; no hay nada privado que proteger.
      "access-control-allow-origin": "*",
    },
  });
}
