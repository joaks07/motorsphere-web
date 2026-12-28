import { describe, it, expect } from "vitest";
import { tablaSiguiente, plantillaDeTemporada, parrillaDe, ANIO_PARRILLAS } from "../parrillas.js";
import { STANDINGS_DATA } from "../standings.js";
import { crearAssets } from "../fantasy.js";
import { buildWeekends, buildEntrants } from "../weekendFantasy.js";
import { sincronizarFichas } from "../fichasDesdeClasificacion.js";
import { TEMPORADA } from "../../config/temporada.js";
import { claveNombre } from "../nombres.js";

describe("tabla de la temporada siguiente", () => {
  it("hay parrilla de F1 y todos empiezan a cero", () => {
    const t = tablaSiguiente("f1", STANDINGS_DATA.f1, { serieUI: "F1" });
    expect(t.season).toBe(ANIO_PARRILLAS);
    expect(t.drivers.length).toBeGreaterThanOrEqual(20);
    expect(t.drivers.every((d) => d.pts === 0 && d.pos === "–")).toBe(true);
    expect(t.teams.every((x) => x.pts === 0)).toBe(true);
  });

  it("las clases de resistencia salen por coches, con su tripulación", () => {
    const t = tablaSiguiente("elms_lmp2", null, { porCoches: true });
    if (!t) return;   // sin parrilla publicada aún
    expect(t.cars.length).toBeGreaterThan(0);
    expect(t.cars.every((c) => c.drivers.length >= 1)).toBe(true);
  });

  it("sin parrilla, no hay tabla", () => {
    expect(tablaSiguiente("no_existe")).toBeNull();
    expect(parrillaDe("f1", ANIO_PARRILLAS + 1)).toBeNull();
  });
});

describe("plantilla del Fantasy", () => {
  const actual = {
    drivers: [{ pos: 1, name: "Ana Pérez", team: "Rojo", flag: "🇪🇸", pts: 100 }, { pos: 2, name: "Luis Gil", team: "Azul", flag: "🇪🇸", pts: 50 }],
    teams: [{ pos: 1, name: "Rojo Racing Team", pts: 120, color: "#ff0000" }],
  };

  it("en la temporada en curso es la tabla de siempre", () => {
    const p = plantillaDeTemporada("f1", { ...actual, temporada: TEMPORADA }, TEMPORADA);
    expect(p.siguiente).toBe(false);
    expect(p.drivers).toBe(actual.drivers);
  });

  it("en la siguiente es la parrilla, con la fuerza de cada uno EN ESTA serie", () => {
    const p = plantillaDeTemporada("f1", STANDINGS_DATA.f1, ANIO_PARRILLAS);
    expect(p.siguiente).toBe(true);
    const antes = new Map(STANDINGS_DATA.f1.drivers.map((d) => [claveNombre(d.name), d.pts]));
    for (const d of p.drivers) expect(d.pts).toBe(antes.get(claveNombre(d.name)) ?? 0);
  });
});

describe("Fantasy de la temporada siguiente", () => {
  const enero = Date.UTC(ANIO_PARRILLAS, 0, 15);

  it("el de F1 se juega con la parrilla nueva", () => {
    const a = crearAssets(enero);
    expect(a.anio).toBe(ANIO_PARRILLAS);
    const parrilla = parrillaDe("f1").map((p) => p.name);
    expect(a.drivers.map((d) => d.nombre).sort()).toEqual([...parrilla].sort());
    expect(a.constructors.every((c) => c.pilotos.length > 0)).toBe(true);
  });

  it("el de fin de semana ofrece a quien corre la temporada nueva", () => {
    const w = buildWeekends().find((x) => new Date(x.domingo).getUTCFullYear() === ANIO_PARRILLAS && x.series.some((s) => parrillaDe(s)));
    if (!w) return;
    const clave = w.series.find((s) => parrillaDe(s));
    const e = buildEntrants(w);
    const suyos = e.pilotos.filter((p) => p.claveSerie === clave).map((p) => p.nombre);
    expect(suyos.sort()).toEqual(parrillaDe(clave).map((p) => p.name).sort());
  });
});

describe("fichas de quien debuta", () => {
  const tabla = (drivers) => ({ cat: "F1", subcat: null, clave: "f1", datos: { drivers } });
  const proxima = (drivers) => ({ cat: "F1", subcat: null, clave: "f1", anio: 2027, datos: { drivers } });

  it("da de alta solo a quien no tiene ficha, y no toca a los demás", () => {
    const fichas = sincronizarFichas([], [tabla([{ name: "Ana Pérez", team: "Rojo", pts: 10 }])],
      [proxima([{ name: "Ana Pérez", team: "Azul", flag: "🇪🇸" }, { name: "Novata Uno", team: "Verde", flag: "🇧🇷" }])]);
    expect(fichas.find((f) => f.name === "Ana Pérez")).toMatchObject({ team: "Rojo", pts: 10 });
    expect(fichas.find((f) => f.name === "Novata Uno")).toMatchObject({ team: "Verde", pts: 0, debut: 2027, cat: "F1" });
  });
});
