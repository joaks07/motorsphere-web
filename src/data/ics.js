// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · ics — generar calendarios iCalendar (RFC 5545)
//
//  Lo usan dos sitios y por eso vive aparte:
//    · el botón «.ics» del calendario, que descarga un archivo suelto;
//    · /api/calendar.ics, el feed al que Google Calendar y Apple Calendar se
//      suscriben y que consultan solos cada pocas horas.
//
//  La versión anterior vivía dentro de Calendar.jsx y tenía cuatro problemas
//  de formato que un archivo descargado perdona y un feed suscrito no:
//
//   1. DTEND = inicio + 2 h para TODO. Las 24 Horas de Le Mans ocupaban dos
//      horas en tu calendario y una carrera de Moto3 también.
//   2. Sin DTSTAMP, que el RFC marca como obligatorio en cada VEVENT. Varios
//      clientes rechazan el calendario entero por eso.
//   3. Sin escapar. Una coma o un punto y coma en el nombre de un circuito
//      —«Surfers Paradise, QLD»— parte el campo en dos y descoloca el evento.
//   4. Sin plegar líneas. El RFC limita a 75 octetos por línea; por encima,
//      algunos clientes truncan el resumen.
//
//  Todo texto que entra aquí viene de nuestros propios datos, pero se escapa
//  igualmente: el día que un nombre llegue de una API o de un usuario, el
//  escape ya está puesto.
// ════════════════════════════════════════════════════════════════════════════
import { buildSessions } from "./sessionFormats.js";
import { duracionDe, esCarrera, TIPOS_CARRERA } from "./solapes.js";
import { normRaceSeries } from "./calendar.js";

/**
 * Escape de TEXT según RFC 5545 §3.3.11. El orden importa: la barra primero.
 *
 * TAMBIÉN ES UNA DEFENSA, no solo formato. El nombre del calendario sale de
 * un parámetro de la URL, y el salto de línea es lo que separa una propiedad
 * de la siguiente en iCalendar. Si un carácter de control se cuela, quien
 * monte una URL con «...%0DBEGIN:VEVENT...» y consiga que alguien se suscriba
 * le mete eventos falsos en su calendario.
 *
 * La primera versión escapaba /\r?\n/ y dejaba pasar el RETORNO DE CARRO
 * SUELTO —comprobado: se colaba tal cual—, que los lectores permisivos tratan
 * igualmente como salto de línea. Aquí se normalizan las tres formas (\r\n,
 * \r y \n) y se quita cualquier otro carácter de control.
 */
export function escapaTexto(v) {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    // Las tres formas de salto, no solo \r\n: un \r suelto también corta línea.
    .replace(/\r\n|\r|\n/g, "\\n")
    // Resto de caracteres de control (NUL, tabulador, DEL…): fuera. No
    // aportan nada a un nombre y algunos parten el campo según el lector.
    .replace(/[\x00-\x1F\x7F]/g, "");
}

/**
 * Plegado de líneas (RFC 5545 §3.1): máximo 75 octetos, y las siguientes
 * empiezan por un espacio. Se cuenta en OCTETOS, no en caracteres, y se corta
 * solo entre caracteres completos: partir una «ñ» por la mitad produce basura.
 */
export function plegar(linea) {
  const bytes = new TextEncoder().encode(linea);
  if (bytes.length <= 75) return linea;

  const trozos = [];
  let actual = "";
  let octetos = 0;
  let limite = 75;                       // la primera línea; las demás, 74 + espacio

  for (const ch of linea) {              // itera por caracteres, no por unidades UTF-16
    const n = new TextEncoder().encode(ch).length;
    if (octetos + n > limite) {
      trozos.push(actual);
      actual = "";
      octetos = 1;                       // el espacio inicial de continuación
      limite = 75;
    }
    actual += ch;
    octetos += n;
  }
  if (actual) trozos.push(actual);
  return trozos[0] + trozos.slice(1).map(t => "\r\n " + t).join("");
}

/** Marca de tiempo UTC en el formato del RFC: 20260607T140000Z */
export function marcaUtc(ts) {
  return new Date(ts).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Calendario iCalendar a partir de eventos de UPCOMING_RACES.
 *
 * @param {Array} eventos
 * @param {object} [opciones]
 * @param {string[]|null} [opciones.sesiones] tipos de sesión a incluir;
 *        por defecto solo la carrera. null = todas las del fin de semana.
 * @param {string} [opciones.nombre] nombre que ve el usuario en su calendario
 * @param {string} [opciones.sitio]  URL base, para enlazar cada evento
 * @param {number} [opciones.ahora]  para que los tests sean deterministas
 * @returns {string}
 */
export function generarIcs(eventos, {
  sesiones = TIPOS_CARRERA, nombre = "Motorsphere", sitio = "", ahora = Date.now(),
} = {}) {
  const L = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Motorsphere//Calendario de motor//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    // Nombre del calendario. No es del RFC, pero es lo que Google y Apple
    // leen para titularlo; sin esto aparece como la URL cruda.
    `X-WR-CALNAME:${escapaTexto(nombre)}`,
    "X-WR-TIMEZONE:UTC",
    // Cada cuánto conviene releer el feed. Es una sugerencia: los clientes
    // hacen bastante lo que quieren, pero sin ella algunos consultan a diario.
    "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
    "X-PUBLISHED-TTL:PT12H",
  ];

  const sello = marcaUtc(ahora);

  for (const ev of eventos) {
    for (const s of buildSessions(ev)) {
      if (sesiones && !sesiones.includes(s.key)) continue;
      const { minutos, leida } = duracionDe(s, ev);
      const titulo = esCarrera(s.key)
        ? `${ev.name} (${ev.series})`
        : `${ev.series} · ${ev.name} — ${s.key}`;

      L.push(
        "BEGIN:VEVENT",
        // UID estable: si cambia el horario, el cliente ACTUALIZA el evento
        // en vez de crear uno nuevo y dejar el viejo. Con un UID aleatorio,
        // cada refresco duplicaría el calendario entero.
        `UID:${ev.key || normRaceSeries(ev.series)}-${s.key}-${ev.ts}@motorsphere`,
        `DTSTAMP:${sello}`,
        `DTSTART:${marcaUtc(s.ts)}`,
        `DTEND:${marcaUtc(s.ts + minutos * 60000)}`,
        `SUMMARY:${escapaTexto(titulo)}`,
        `LOCATION:${escapaTexto(ev.circuit || "")}`,
      );
      // Si la duración es supuesta se dice en la descripción, igual que en la
      // pantalla de solapes: el calendario no debe afirmar una hora de fin
      // que no tenemos.
      const notas = leida ? "" : "Duración estimada; consulta el horario oficial.";
      const enlace = sitio ? `${sitio}/` : "";
      if (notas || enlace) {
        L.push(`DESCRIPTION:${escapaTexto([notas, enlace].filter(Boolean).join(" "))}`);
      }
      if (enlace) L.push(`URL:${enlace}`);
      L.push("END:VEVENT");
    }
  }

  L.push("END:VCALENDAR");
  // CRLF obligatorio entre líneas (RFC 5545 §3.1), no "\n".
  return L.map(plegar).join("\r\n") + "\r\n";
}
