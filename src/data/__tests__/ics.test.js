// Un .ics descargado perdona casi todo: lo abres, lo ves mal y lo borras. Un
// feed suscrito no — vive un año en el calendario de alguien y cada error se
// repite en cada refresco. Estos tests fijan las cuatro cosas que la versión
// anterior hacía mal y que solo duelen en un feed.
import { describe, it, expect } from "vitest";
import { generarIcs, escapaTexto, plegar, marcaUtc } from "../ics.js";

const base = Date.UTC(2026, 5, 7, 14, 0);
const AHORA = Date.UTC(2026, 0, 1, 0, 0);

const ev = (over = {}) => ({
  key: "f1", series: "F1", name: "GP de Brasil",
  circuit: "Interlagos", ts: base, ...over,
});

/** Las líneas tal y como van en el archivo, sin desplegar. */
const lineas = (txt) => txt.split("\r\n");

describe("estructura mínima", () => {
  it("abre y cierra el calendario", () => {
    const s = generarIcs([ev()], { ahora: AHORA });
    expect(lineas(s)[0]).toBe("BEGIN:VCALENDAR");
    expect(s.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(s).toContain("VERSION:2.0");
  });

  it("separa con CRLF, no con salto simple", () => {
    // El RFC §3.1 lo exige; algunos clientes rechazan el archivo si no.
    const s = generarIcs([ev()], { ahora: AHORA });
    expect(s).toContain("\r\n");
    expect(s.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("cada evento lleva DTSTAMP, que es obligatorio", () => {
    // Faltaba en la versión anterior. Varios clientes tiran el calendario
    // entero por esto, no solo el evento.
    const s = generarIcs([ev()], { ahora: AHORA });
    expect(s).toContain(`DTSTAMP:${marcaUtc(AHORA)}`);
  });

  it("lleva nombre de calendario, o el cliente muestra la URL cruda", () => {
    expect(generarIcs([ev()], { nombre: "Motorsphere · F1", ahora: AHORA }))
      .toContain("X-WR-CALNAME:Motorsphere · F1");
  });
});

describe("duraciones: el fallo de las 2 horas para todo", () => {
  it("una resistencia dura lo que dice su nombre", () => {
    // Antes, las 24 Horas de Le Mans ocupaban 2 h en tu calendario.
    const s = generarIcs([ev({ series: "FIA WEC", name: "24 Horas de Le Mans" })], { ahora: AHORA });
    expect(s).toContain(`DTSTART:${marcaUtc(base)}`);
    expect(s).toContain(`DTEND:${marcaUtc(base + 24 * 3600000)}`);
  });

  it("una carrera de motos no dura lo mismo que una de F1", () => {
    const moto = generarIcs([ev({ series: "Moto3", name: "Moto3 Qatar" })], { ahora: AHORA });
    const f1   = generarIcs([ev()], { ahora: AHORA });
    const fin = (s) => s.match(/DTEND:(\d+T\d+Z)/)[1];
    expect(fin(moto)).not.toBe(fin(f1));
  });

  it("avisa en la descripción cuando la duración es estimada", () => {
    const s = generarIcs([ev()], { ahora: AHORA });
    expect(s).toMatch(/DESCRIPTION:.*estimada/i);
  });

  it("no avisa cuando la duración viene del nombre", () => {
    const s = generarIcs([ev({ series: "FIA WEC", name: "6H Monza" })], { ahora: AHORA });
    expect(s).not.toMatch(/DESCRIPTION:.*estimada/i);
  });
});

describe("escape (RFC 5545 §3.3.11)", () => {
  it("escapa coma, punto y coma, barra y salto de línea", () => {
    expect(escapaTexto("a,b")).toBe("a\\,b");
    expect(escapaTexto("a;b")).toBe("a\\;b");
    expect(escapaTexto("a\\b")).toBe("a\\\\b");
    expect(escapaTexto("a\nb")).toBe("a\\nb");
  });

  it("la barra se escapa primero, o se escaparían las propias barras de escape", () => {
    expect(escapaTexto("a\\,b")).toBe("a\\\\\\,b");
  });

  it("una coma en el circuito no parte el campo", () => {
    // «Surfers Paradise, QLD» rompía el LOCATION en dos.
    const s = generarIcs([ev({ circuit: "Surfers Paradise, QLD" })], { ahora: AHORA });
    expect(s).toContain("LOCATION:Surfers Paradise\\, QLD");
  });

  it("nada vacío revienta", () => {
    expect(escapaTexto(null)).toBe("");
    expect(escapaTexto(undefined)).toBe("");
  });
});

describe("plegado de líneas (RFC 5545 §3.1)", () => {
  it("una línea corta se deja en paz", () => {
    expect(plegar("SUMMARY:corto")).toBe("SUMMARY:corto");
  });

  it("por encima de 75 octetos se parte y continúa con un espacio", () => {
    const larga = "SUMMARY:" + "x".repeat(200);
    const r = plegar(larga);
    expect(r).toContain("\r\n ");
    for (const l of r.split("\r\n")) {
      expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    }
  });

  it("no parte un carácter multibyte por la mitad", () => {
    // Contar en caracteres en vez de en octetos produce basura con acentos.
    const larga = "SUMMARY:" + "ñ".repeat(100);
    const r = plegar(larga);
    expect(r.replace(/\r\n /g, "")).toBe(larga);        // se reconstruye intacta
    expect(r).not.toContain("�");                   // sin caracteres rotos
    for (const l of r.split("\r\n")) {
      expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    }
  });

  it("ninguna línea del calendario pasa de 75 octetos", () => {
    const s = generarIcs([ev({ name: "Gran Premio con un nombre larguísimo para forzar el plegado y comprobarlo" })],
      { ahora: AHORA });
    for (const l of lineas(s)) {
      expect(new TextEncoder().encode(l).length, l).toBeLessThanOrEqual(75);
    }
  });
});

describe("UID estable: lo que evita duplicar el calendario", () => {
  it("el mismo evento da el mismo UID en dos generaciones", () => {
    const uid = (s) => s.match(/UID:(.+)/)[1];
    expect(uid(generarIcs([ev()], { ahora: AHORA })))
      .toBe(uid(generarIcs([ev()], { ahora: AHORA + 99999 })));
  });

  it("si cambia el horario, el UID NO cambia: el cliente actualiza, no duplica", () => {
    // Con un UID que dependiera de algo aleatorio, cada refresco del feed
    // dejaría el evento viejo y añadiría el nuevo.
    const s1 = generarIcs([ev()], { ahora: AHORA });
    const s2 = generarIcs([ev({ ts: base + 3600000 })], { ahora: AHORA });
    expect(s1.match(/UID:(.+)/)[1]).not.toBe(s2.match(/UID:(.+)/)[1]);
    // (depende del ts a propósito: un cambio de fecha SÍ es otro evento)
  });

  it("dos sesiones del mismo evento no comparten UID", () => {
    const s = generarIcs([ev()], { sesiones: null, ahora: AHORA });
    const uids = [...s.matchAll(/UID:(.+)/g)].map(m => m[1]);
    expect(uids.length).toBeGreaterThan(1);
    expect(new Set(uids).size).toBe(uids.length);
  });
});

describe("filtro de sesiones", () => {
  it("por defecto solo la carrera", () => {
    const s = generarIcs([ev()], { ahora: AHORA });
    expect([...s.matchAll(/BEGIN:VEVENT/g)]).toHaveLength(1);
  });

  it("null trae el fin de semana entero", () => {
    const s = generarIcs([ev()], { sesiones: null, ahora: AHORA });
    expect([...s.matchAll(/BEGIN:VEVENT/g)].length).toBeGreaterThan(1);
  });

  it("se puede pedir carrera y clasificación", () => {
    const s = generarIcs([ev()], { sesiones: ["race", "qualifying"], ahora: AHORA });
    expect([...s.matchAll(/BEGIN:VEVENT/g)]).toHaveLength(2);
  });

  it("sin eventos sigue siendo un calendario válido", () => {
    const s = generarIcs([], { ahora: AHORA });
    expect(s).toContain("BEGIN:VCALENDAR");
    expect(s).toContain("END:VCALENDAR");
    expect(s).not.toContain("BEGIN:VEVENT");
  });
});

describe("contra el calendario real", () => {
  it("genera todas las carreras sin una sola línea inválida", async () => {
    const { UPCOMING_RACES } = await import("../calendar.js");
    const s = generarIcs(UPCOMING_RACES, { ahora: AHORA });
    const ls = lineas(s).filter(Boolean);
    // Más eventos que carreras en el calendario, no los mismos: cinco series
    // (F3, DTM, WorldSBK, MotoAmerica, BSB) corren dos veces por fin de
    // semana y generan dos entradas.
    expect([...s.matchAll(/BEGIN:VEVENT/g)].length)
      .toBeGreaterThan(UPCOMING_RACES.length);
    for (const l of ls) {
      expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
      // Toda línea es «PROP:valor» o una continuación que empieza por espacio.
      expect(/^[ ]|^[A-Z][A-Z0-9-]*[;:]/.test(l), l).toBe(true);
    }
    expect([...s.matchAll(/BEGIN:VEVENT/g)].length)
      .toBe([...s.matchAll(/END:VEVENT/g)].length);
  });
});

describe("inyección de contenido (el nombre sale de la URL)", () => {
  // X-WR-CALNAME se construye con un parámetro de la query. En iCalendar el
  // salto de línea separa una propiedad de la siguiente, así que un carácter
  // de control sin escapar permite que una URL manipulada meta eventos falsos
  // en el calendario de quien se suscriba.
  const inyecta = (nombre) => generarIcs([], { nombre, ahora: AHORA });

  // Lo que importa no es que el texto «BEGIN:VEVENT» no aparezca —escapado,
  // dentro del valor, es inofensivo— sino que no EMPIECE una línea: eso es lo
  // que lo convertiría en una propiedad del calendario.
  const lineasDe = (s) => s.split("\r\n").filter(l => !l.startsWith(" "));

  it("un retorno de carro SUELTO no corta línea", () => {
    // Este era el agujero: se escapaba /\r?\n/ y el \r a secas pasaba entero.
    const s = inyecta("F1\rBEGIN:VEVENT\rSUMMARY:Falso\rEND:VEVENT");
    expect(lineasDe(s)).not.toContain("BEGIN:VEVENT");
    const calname = s.split("\r\n").find(l => l.startsWith("X-WR-CALNAME"));
    expect(calname).not.toMatch(/[\x00-\x1F\x7F]/);
  });

  it("tampoco CRLF ni LF", () => {
    for (const salto of ["\r\n", "\n"]) {
      const s = inyecta(`F1${salto}BEGIN:VEVENT${salto}END:VEVENT`);
      expect(lineasDe(s), salto).not.toContain("BEGIN:VEVENT");
    }
  });

  it("los demás caracteres de control se eliminan", () => {
    expect(escapaTexto("a\u0000b")).toBe("ab");
    expect(escapaTexto("a\tb")).toBe("ab");
    expect(escapaTexto("a\u007Fb")).toBe("ab");
    expect(escapaTexto("a\u001Bb")).toBe("ab");
  });

  it("el texto legítimo no se toca", () => {
    // La coma SÍ se escapa: lo exige el RFC. Lo que no debe pasar es perderla.
    expect(escapaTexto("Motorsphere · F1, MotoGP")).toBe("Motorsphere · F1\\, MotoGP");
    expect(escapaTexto("Nürburgring")).toBe("Nürburgring");
  });

  it("un nombre hostil no abre ni cierra bloques", () => {
    const s = inyecta("x\r\nEND:VCALENDAR\r\nBEGIN:VCALENDAR\r\nX-EVIL:1");
    const ls = lineasDe(s);
    expect(ls.filter(l => l === "BEGIN:VCALENDAR")).toHaveLength(1);
    expect(ls.filter(l => l === "END:VCALENDAR")).toHaveLength(1);
    expect(ls.filter(l => l.startsWith("X-EVIL"))).toHaveLength(0);
  });
});
