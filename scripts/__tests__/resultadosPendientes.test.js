import { describe, it, expect } from "vitest";
import { sesionesQuePuntuan, pendientes, huella, ESPERA, VENTANA } from "../resultados-pendientes.mjs";
import { CLASIFICACIONES_DE, categoriaDeTabla } from "../series-calendario.js";
import { FUENTES } from "../standings-fuentes.js";
import { buildSessions } from "../../src/data/sessionFormats.js";
import { UPCOMING_RACES, normRaceSeries } from "../../src/data/calendar.js";

const H = 3600000;
const domingo = Date.UTC(2027, 4, 9, 13, 0);
const f3 = { series: "F3", name: "F3 – Test", ts: domingo };

describe("sesiones que puntúan", () => {
  it("la clasificación de F3 del viernes da la pole y la sprint y la carrera puntúan", () => {
    const s = buildSessions(f3);
    const q = s.find((x) => x.key === "qualifying");
    expect(q.puntos).toEqual({ pole: 2 });
    expect(new Date(q.ts).getUTCDay()).toBe(5); // viernes
    expect(s.filter((x) => x.puntos === true).map((x) => x.key)).toEqual(["sprint", "race"]);
    expect(s.find((x) => x.key === "practice").puntos).toBeUndefined();
  });

  it("los nombres del calendario con alias usan su plantilla («FIA WEC» → WEC)", () => {
    expect(buildSessions({ series: "FIA WEC", ts: domingo }).find((x) => x.key === "qualifying").puntos).toEqual({ pole: 1 });
  });

  it("todo evento del calendario tiene al menos una sesión que puntúa", () => {
    const sin = UPCOMING_RACES.filter((e) => !buildSessions(e).some((s) => s.puntos)).map((e) => e.name);
    expect(sin).toEqual([]);
  });
});

describe("cuándo ir a por resultados", () => {
  const sesiones = sesionesQuePuntuan([f3], (x) => x, 2027);

  it("las carreras de una temporada ya pasada no se piden", () => {
    expect(sesionesQuePuntuan([{ ...f3, ts: Date.UTC(2026, 11, 6, 13) }], (x) => x, 2027)).toEqual([]);
  });
  const finQ = sesiones.find((s) => s.sesion === "qualifying").fin;

  it("nada hasta una hora después del final de la sesión", () => {
    expect(pendientes(sesiones, {}, finQ + ESPERA - 60000)).toEqual({});
    expect(pendientes(sesiones, {}, finQ + ESPERA)).toEqual({ F3: finQ });
  });

  it("una sesión ya vista no vuelve a pedirse; la siguiente sí", () => {
    const finSprint = sesiones.find((s) => s.sesion === "sprint").fin;
    expect(pendientes(sesiones, { F3: finQ }, finQ + 2 * H)).toEqual({});
    expect(pendientes(sesiones, { F3: finQ }, finSprint + 2 * H)).toEqual({ F3: finSprint });
  });

  it("se deja de preguntar pasada la ventana", () => {
    const finCarrera = sesiones.find((s) => s.sesion === "race").fin;
    expect(pendientes(sesiones, {}, finCarrera + VENTANA + 60000)).toEqual({});
  });

  it("la huella no cambia si solo cambia la fecha de actualización", () => {
    const a = huella("F2", { f2: { actualizado: "2027-05-01", done: 3 } }, {});
    expect(huella("F2", { f2: { actualizado: "2027-05-08", done: 3 } }, {})).toBe(a);
    expect(huella("F2", { f2: { actualizado: "2027-05-08", done: 4 } }, {})).not.toBe(a);
  });
});

describe("del calendario a los datos", () => {
  it("cada serie del calendario sabe qué tablas mirar", () => {
    const cats = new Set(UPCOMING_RACES.map((r) => normRaceSeries(r.series)));
    expect([...cats].filter((c) => !(c in CLASIFICACIONES_DE))).toEqual([]);
  });

  it("cada tabla automática de una serie del calendario está en el puente", () => {
    // Las F4 y Porsche nacionales no están en el calendario.
    const sueltas = Object.keys(FUENTES).filter((k) => !/^(f4_|porsche_(?!cup))/.test(k) && !categoriaDeTabla(k));
    expect(sueltas).toEqual([]);
  });
});

describe("vigilar el texto que se publica solo", async () => {
  const { problemas, MAX_NUEVOS } = await import("../vigilar-texto.mjs");
  it("los datos actuales tienen todos pinta de nombre", async () => {
    const a = await import("../../src/data/standings.auto.js");
    const b = await import("../../src/data/raceResults.gt.js");
    expect(problemas({}, { a: { ...a }, b: { ...b } }).fuera.filter((p) => !p.includes("de una vez"))).toEqual([]);
  });
  it("frena el HTML, los textos largos y las tandas grandes", () => {
    expect(problemas({}, { x: "<script>" }).fuera).toHaveLength(1);
    expect(problemas({}, { x: "a".repeat(200) }).fuera).toHaveLength(1);
    const muchos = Array.from({ length: MAX_NUEVOS + 1 }, (_, i) => `Piloto ${i}`);
    expect(problemas({}, muchos).fuera).toHaveLength(1);
    expect(problemas({ v: ["Kimi Antonelli"] }, { v: ["Kimi Antonelli", "Rafa Câmara", "🇧🇷"] }).fuera).toEqual([]);
  });
});
