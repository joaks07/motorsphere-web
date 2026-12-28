// El riesgo de esta función no es equivocarse, es cansar: si avisa de cosas
// que no son conflictos, la gente deja de mirarla y entonces tampoco ve los
// avisos buenos. Por eso la mitad de estos tests comprueban lo que NO debe
// salir. La primera versión daba 23 solapes en 45 días y 16 eran basura.
import { describe, it, expect } from "vitest";
import {
  solapes, duracionDelNombre, duracionDe, sesionesDe, esCarrera, TIPOS_CARRERA,
  DURACION_CARRERA, DURACION_SUPUESTA,
} from "../solapes.js";

const H = 3600000;
const base = Date.UTC(2026, 5, 7, 14, 0);

/** Evento mínimo con la forma de UPCOMING_RACES. */
const ev = (series, name, circuit, horas) =>
  ({ key: series.toLowerCase(), series, name, circuit, ts: base + horas * H });

describe("duracionDelNombre: leer, no suponer", () => {
  it("lee las resistencias que lo dicen en el nombre", () => {
    expect(duracionDelNombre("24 Horas de Le Mans")).toBe(1440);
    expect(duracionDelNombre("6H Monza")).toBe(360);
    expect(duracionDelNombre("12 Hours of Sebring")).toBe(720);
    expect(duracionDelNombre("6 Ore di Imola")).toBe(360);
    expect(duracionDelNombre("24 Heures du Mans")).toBe(1440);
  });

  it("no confunde un número del nombre con una duración", () => {
    // «500» es el nombre de la prueba, no 500 horas.
    expect(duracionDelNombre("Gold Coast 500")).toBe(null);
    expect(duracionDelNombre("YellaWood 500")).toBe(null);
    expect(duracionDelNombre("GP EEUU (Austin)")).toBe(null);
    expect(duracionDelNombre("Indianapolis 500")).toBe(null);
  });

  it("sin nombre no revienta", () => {
    expect(duracionDelNombre("")).toBe(null);
    expect(duracionDelNombre(undefined)).toBe(null);
  });
});

describe("duracionDe", () => {
  it("la duración del nombre solo vale para la carrera", () => {
    const lemans = ev("FIA WEC", "24 Horas de Le Mans", "La Sarthe", 0);
    expect(duracionDe({ key: "race" }, lemans)).toEqual({ minutos: 1440, leida: true });
    // Los libres de Le Mans no duran 24 horas.
    expect(duracionDe({ key: "fp1" }, lemans).minutos).toBe(DURACION_SUPUESTA.fp1);
    expect(duracionDe({ key: "fp1" }, lemans).leida).toBe(false);
  });

  it("cada serie tiene su duración de carrera, no una única", () => {
    // El fallo original: 120 minutos para todo, que es la medida de F1.
    const moto = duracionDe({ key: "race" }, ev("Moto3", "Moto3 Australia", "Phillip Island", 0));
    const f1   = duracionDe({ key: "race" }, ev("F1", "GP Australia", "Albert Park", 0));
    expect(moto.minutos).toBe(DURACION_CARRERA.Moto3);
    expect(f1.minutos).toBe(DURACION_CARRERA.F1);
    expect(moto.minutos).toBeLessThan(f1.minutos);
  });

  it("marca como supuesta toda duración que no venga del nombre", () => {
    expect(duracionDe({ key: "race" }, ev("F1", "GP Mónaco", "Mónaco", 0)).leida).toBe(false);
  });
});

describe("solapes: lo que SÍ debe detectar", () => {
  it("dos carreras a la vez en circuitos distintos", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),
      ev("NASCAR", "Homestead", "Homestead-Miami", 1),
    ];
    const r = solapes({ eventos, desde: base - H, dias: 10 });
    expect(r).toHaveLength(1);
    expect(r[0].minutos).toBeGreaterThan(0);
  });

  it("una resistencia larga se come lo que caiga dentro", () => {
    const eventos = [
      ev("FIA WEC", "24 Horas de Le Mans", "La Sarthe", 0),
      ev("MotoGP", "GP Cataluña", "Montmeló", 6),   // 6 h después: dentro de las 24
    ];
    const r = solapes({ eventos, desde: base - H, dias: 10 });
    expect(r).toHaveLength(1);
  });

  it("dice cuánto dura el cruce y cuándo empieza", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),        // 120 min
      ev("NASCAR", "Homestead", "Homestead-Miami", 1), // empieza 1 h después
    ];
    const [s] = solapes({ eventos, desde: base - H, dias: 10 });
    expect(s.minutos).toBe(60);          // la última hora de F1
    expect(s.desde).toBe(base + 1 * H);
  });
});

describe("solapes: lo que NO debe salir", () => {
  it("el mismo gran premio no es un conflicto", () => {
    // Moto3, Moto2 y MotoGP en Phillip Island corren seguidas a propósito:
    // se ven del tirón. La primera versión las daba como tres solapes.
    const eventos = [
      ev("Moto3", "Moto3 Australia", "Phillip Island", 0),
      ev("Moto2", "Moto2 Australia", "Phillip Island", 0.25),
      ev("MotoGP", "GP Australia", "Phillip Island", 2),
    ];
    expect(solapes({ eventos, desde: base - H, dias: 10 })).toEqual([]);
  });

  it("dos sesiones de la misma serie tampoco", () => {
    const eventos = [ev("F1", "GP Brasil", "Interlagos", 0)];
    expect(solapes({ eventos, desde: base - H, dias: 10, tipos: null })).toEqual([]);
  });

  it("un roce de un minuto no es un solape", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),            // 120 min: acaba en +2 h
      ev("NASCAR", "Homestead", "Homestead-Miami", 1.98), // entra 1 min antes del final
    ];
    expect(solapes({ eventos, desde: base - H, dias: 10 })).toEqual([]);
  });

  it("carreras seguidas pero sin cruce, nada", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),      // acaba en +2 h
      ev("NASCAR", "Homestead", "Homestead", 3),   // empieza en +3 h
    ];
    expect(solapes({ eventos, desde: base - H, dias: 10 })).toEqual([]);
  });
});

describe("solapes: honestidad sobre lo que sabemos", () => {
  it("si alguna duración es supuesta, el solape va marcado como aproximado", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),
      ev("NASCAR", "Homestead", "Homestead", 1),
    ];
    expect(solapes({ eventos, desde: base - H, dias: 10 })[0].aproximado).toBe(true);
  });

  it("con las dos duraciones leídas del nombre, no es aproximado", () => {
    const eventos = [
      ev("FIA WEC", "24 Horas de Le Mans", "La Sarthe", 0),
      ev("IMSA", "12 Hours of Sebring", "Sebring", 1),
    ];
    expect(solapes({ eventos, desde: base - H, dias: 10 })[0].aproximado).toBe(false);
  });
});

describe("filtros", () => {
  it("se puede mirar solo las series que sigues", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 0),
      ev("NASCAR", "Homestead", "Homestead", 1),
      ev("MotoGP", "GP Qatar", "Lusail", 1),
    ];
    const todas = solapes({ eventos, desde: base - H, dias: 10 });
    const solo  = solapes({ eventos, desde: base - H, dias: 10, series: ["F1", "MotoGP"] });
    expect(todas.length).toBeGreaterThan(solo.length);
    expect(solo).toHaveLength(1);
  });

  it("la ventana de días recorta", () => {
    const eventos = [
      ev("F1", "GP Brasil", "Interlagos", 24 * 40),
      ev("NASCAR", "Homestead", "Homestead", 24 * 40 + 1),
    ];
    expect(solapes({ eventos, desde: base, dias: 30 })).toEqual([]);
    expect(solapes({ eventos, desde: base, dias: 60 })).toHaveLength(1);
  });

  it("sesionesDe filtra por tipo", () => {
    const soloCarrera = sesionesDe([ev("F1", "GP Brasil", "Interlagos", 0)], { tipos: ["race"] });
    expect(soloCarrera).toHaveLength(1);
    expect(soloCarrera[0].sesion).toBe("race");
  });
});

describe("contra el calendario de verdad", () => {
  it("encuentra conflictos reales y ninguno del mismo circuito", () => {
    const r = solapes({ desde: Date.UTC(2026, 9, 24), dias: 45 });
    expect(r.length).toBeGreaterThan(0);
    for (const s of r) {
      expect(s.a.circuito).not.toBe(s.b.circuito);
      expect(s.a.serieKey).not.toBe(s.b.serieKey);
      expect(s.minutos).toBeGreaterThanOrEqual(5);
    }
  });

  it("salen ordenados por cuándo ocurren", () => {
    const r = solapes({ desde: Date.UTC(2026, 9, 24), dias: 60 });
    for (let i = 1; i < r.length; i++) expect(r[i].desde).toBeGreaterThanOrEqual(r[i - 1].desde);
  });
});

describe("fines de semana de dos carreras", () => {
  // F3, DTM, WorldSBK, MotoAmerica y BSB corren DOS veces por fin de semana y
  // sus sesiones se llaman «race1» y «race2». Filtrar por el nombre exacto
  // «race» dejaba 18 eventos fuera y hacía que esas cinco series no salieran
  // nunca ni aquí ni en el calendario exportado.
  it("esCarrera reconoce race, race1, race2…", () => {
    expect(esCarrera("race")).toBe(true);
    expect(esCarrera("race1")).toBe(true);
    expect(esCarrera("race2")).toBe(true);
    expect(esCarrera("qualifying")).toBe(false);
    expect(esCarrera("fp1")).toBe(false);
    expect(esCarrera("sprint")).toBe(false);
    expect(esCarrera("racecourse")).toBe(false);   // no vale un prefijo suelto
  });

  it("el filtro por defecto las incluye", () => {
    expect(TIPOS_CARRERA).toContain("race");
    expect(TIPOS_CARRERA).toContain("race1");
    expect(TIPOS_CARRERA).toContain("race2");
  });

  it("una segunda carrera también coge la duración de su serie", () => {
    const dtm = { series: "DTM", name: "DTM Hockenheim", circuit: "Hockenheim", ts: base };
    expect(duracionDe({ key: "race2" }, dtm).minutos).toBe(DURACION_CARRERA.DTM);
  });

  it("las series de dos carreras aparecen en los solapes", async () => {
    // Sus temporadas acaban en octubre, así que se mira una ventana donde sí
    // corren; con la fecha de hoy no tendrían nada que mostrar igualmente.
    const r = solapes({ desde: Date.UTC(2026, 8, 1), dias: 60 });
    const series = new Set(r.flatMap(x => [x.a.serie, x.b.serie]));
    for (const s of ["WorldSBK", "DTM", "BSB", "MotoAmerica"]) {
      expect(series.has(s), `${s} no aparece en ningún solape`).toBe(true);
    }
  });

  it("ningún evento del calendario se queda sin sesión de carrera", async () => {
    const { UPCOMING_RACES } = await import("../calendar.js");
    const { buildSessions } = await import("../sessionFormats.js");
    const huerfanos = UPCOMING_RACES
      .filter(e => !buildSessions(e).some(s => esCarrera(s.key)))
      .map(e => `${e.series}/${e.name}`);
    expect(huerfanos, `sin carrera reconocible: ${huerfanos.slice(0, 5)}`).toEqual([]);
  });
});
