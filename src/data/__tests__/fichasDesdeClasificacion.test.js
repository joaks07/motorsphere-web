// Las fichas son una vista de la clasificación: si se separan, el buscador dice una
// cosa y la tabla otra. Pasó: Antonelli con 242 puntos aquí y 365 en la clasificación.
import { describe, it, expect } from "vitest";
import { sincronizarFichas } from "../fichasDesdeClasificacion.js";
import { SEARCH_DATA } from "../searchData.js";
import { pilotosDeCoches, tablasDePilotos } from "../tablasPilotos.js";
import { perfilDeTemporada, filaDe } from "../temporadaActual.js";
import { DRIVER_PROFILES } from "../driverProfiles.js";
import { claveNombre, esCodigoGenerado } from "../nombres.js";

const tabla = (filas, extra = {}) => ({ cat: "F2", subcat: null, clave: "f2", datos: { drivers: filas }, ...extra });
const ficha = (extra = {}) => ({ type: "piloto", code: "ANA", name: "Ana Pérez", team: "Rojo", cat: "F2", flag: "🇪🇸", pts: 10, ...extra });

describe("tripulaciones de resistencia", () => {
  const coches = [
    { pos: 1, team: "Rojo", pts: 100, wins: 2, podiums: 3, drivers: [{ name: "Ana Pérez", flag: "🇪🇸" }, { name: "Bea Ruiz", flag: "🇪🇸" }] },
    { pos: 2, team: "Azul", pts: 80, wins: 1, podiums: 2, drivers: [{ name: "Ana Perez", flag: "🇪🇸" }, { name: "Cris Gil", flag: "🇮🇹" }] },
  ];

  it("cada tripulante hereda los datos de su coche", () => {
    expect(pilotosDeCoches(coches)[1]).toEqual({ pos: 1, name: "Bea Ruiz", team: "Rojo", flag: "🇪🇸", pts: 100, wins: 2, podiums: 3 });
  });

  it("quien corrió en dos coches se queda con el mejor", () => {
    expect(pilotosDeCoches(coches).filter((f) => claveNombre(f.name) === claveNombre("Ana Pérez")).map((f) => f.team)).toEqual(["Rojo"]);
  });

  it("un coche sin tripulación no rompe nada", () => {
    expect(pilotosDeCoches([{ pos: 1, team: "Rojo" }])).toEqual([]);
  });

  it("toda la parrilla de ELMS tiene ficha con equipo y puntos", () => {
    const tablas = tablasDePilotos().filter((t) => t.cat === "ELMS");
    expect(tablas.map((t) => t.subcat)).toEqual(["LMP2", "LMP3", "GT3"]);
    for (const t of tablas) {
      for (const fila of t.datos.drivers) {
        const f = SEARCH_DATA.find((d) => d.type === "piloto" && d.cat === "ELMS" && (!d.subcat || d.subcat === t.subcat) && claveNombre(d.name) === claveNombre(fila.name));
        expect(f, fila.name).toBeTruthy();
        expect(f.team, fila.name).toBeTruthy();
        expect(f.pts, fila.name).toBe(fila.pts);
      }
    }
  });

  it("la ficha encuentra la fila de su coche y su posición", () => {
    const { subcat, datos } = tablasDePilotos().find((t) => t.cat === "ELMS");
    const piloto = SEARCH_DATA.find((d) => d.cat === "ELMS" && d.subcat === subcat && esCodigoGenerado(d.code));
    const perfil = perfilDeTemporada(piloto, "ELMS");
    expect(perfil.pts2026).toBe(piloto.pts);
    expect(perfil.pos).toBe(datos.drivers.find((f) => f.name === piloto.name).pos);
  });
});

describe("sincronizar fichas", () => {
  it("los puntos y el equipo salen de la clasificación", () => {
    const [f] = sincronizarFichas([ficha()], [tabla([{ name: "Ana Perez", team: "Azul", flag: "🇪🇸", pts: 99 }])]);
    expect(f).toMatchObject({ code: "ANA", pts: 99, team: "Azul" });
  });

  it("no borra el equipo si la clasificación no lo sabe", () => {
    for (const team of ["", "—", undefined]) {
      const [f] = sincronizarFichas([ficha()], [tabla([{ name: "Ana Pérez", team, pts: 20 }])]);
      expect(f.team).toBe("Rojo");
    }
  });

  it("no pisa puntos conocidos con una fila sin puntos", () => {
    const [f] = sincronizarFichas([ficha()], [tabla([{ name: "Ana Pérez", pts: null }])]);
    expect(f.pts).toBe(10);
  });

  it("deja en paz equipos y circuitos", () => {
    const equipo = { type: "equipo", name: "Ana Pérez", cat: "F2" };
    const salida = sincronizarFichas([equipo], [tabla([{ name: "Ana Pérez", pts: 5 }])]);
    expect(salida[0]).toBe(equipo);
  });

  it("no modifica las fichas originales", () => {
    const original = ficha();
    sincronizarFichas([original], [tabla([{ name: "Ana Pérez", pts: 99 }])]);
    expect(original.pts).toBe(10);
  });

  it("crea la ficha de quien corre y no la tiene", () => {
    const salida = sincronizarFichas([], [tabla([{ name: "Dani Nuevo", team: "—", flag: "🇫🇷", pts: 3 }])]);
    expect(salida).toEqual([{ type: "piloto", code: "f2~daninuevo", name: "Dani Nuevo", team: "", cat: "F2", flag: "🇫🇷", pts: 3 }]);
  });

  it("guarda el sub-campeonato de las series con varios", () => {
    const [f] = sincronizarFichas([], [tabla([{ name: "Dani", pts: 3 }], { cat: "F4", subcat: "Italia", clave: "f4_italy" })]);
    expect(f).toMatchObject({ cat: "F4", subcat: "Italia", code: "f4_italy~dani" });
  });

  it("quien corre en dos sub-campeonatos tiene una ficha en cada uno", () => {
    const salida = sincronizarFichas([], [
      tabla([{ name: "Dani", pts: 3 }], { cat: "F4", subcat: "Italia", clave: "f4_italy" }),
      tabla([{ name: "Dani", pts: 8 }], { cat: "F4", subcat: "España", clave: "f4_spain" }),
    ]);
    expect(salida.map((f) => f.subcat)).toEqual(["Italia", "España"]);
  });

  it("separa las parejas de Super GT", () => {
    const salida = sincronizarFichas([ficha({ name: "Sho Tsuboi", cat: "SuperGT" })], [
      tabla([{ name: "Sho Tsuboi / Kenta Yamashita", pts: 61 }], { cat: "SuperGT", clave: "supergt" }),
    ]);
    expect(salida.map((f) => [f.name, f.pts])).toEqual([["Sho Tsuboi", 61], ["Kenta Yamashita", 61]]);
  });

  it("una bandera genérica cede ante la real", () => {
    const [f] = sincronizarFichas([ficha({ flag: "🏳️" })], [tabla([{ name: "Ana Pérez", flag: "🇪🇸", pts: 1 }])]);
    expect(f.flag).toBe("🇪🇸");
  });
});

describe("con los datos reales", () => {
  it("todo el que está en una clasificación tiene ficha", () => {
    const fichas = new Set(SEARCH_DATA.filter((f) => f.type === "piloto").map((f) => `${f.cat}|${claveNombre(f.name)}`));
    const faltan = tablasDePilotos().flatMap((t) => t.datos.drivers.flatMap((d) => d.name.split(" / ")
      .filter((n) => !fichas.has(`${t.cat}|${claveNombre(n)}`)).map((n) => `${t.clave}: ${n}`)));
    expect(faltan).toEqual([]);
  });

  it("los puntos del buscador coinciden con la clasificación", () => {
    const distintos = tablasDePilotos().filter((t) => !t.subcat).flatMap((t) => t.datos.drivers
      .filter((d) => typeof d.pts === "number" && !d.name.includes(" / "))
      .filter((d) => SEARCH_DATA.find((f) => f.type === "piloto" && f.cat === t.cat && claveNombre(f.name) === claveNombre(d.name))?.pts !== d.pts)
      .map((d) => `${t.cat}: ${d.name}`));
    expect(distintos).toEqual([]);
  });

  it("toda ficha generada se puede abrir con datos de verdad", () => {
    // Las de quien solo está en la parrilla de la temporada siguiente no
    // tienen fila todavía (debut), ni la del retirado que solo está en el
    // Histórico: su ficha lo dice.
    const generadas = SEARCH_DATA.filter((f) => esCodigoGenerado(f.code) && !f.debut && !(f.retirado && f.pts == null));
    expect(generadas.length).toBeGreaterThan(0);
    const sinFila = generadas.filter((f) => !filaDe(f.code, f.cat)).map((f) => f.code);
    expect(sinFila).toEqual([]);
  });
});

describe("ficha de temporada", () => {
  const primera = () => SEARCH_DATA.find((f) => esCodigoGenerado(f.code) && !f.name.includes(" / "));

  it("usa lo que dice la clasificación", () => {
    const item = primera();
    const fila = filaDe(item.code, item.cat);
    expect(perfilDeTemporada(item, item.cat)).toMatchObject({ soloTemporada: true, full: item.name, pos: fila.pos, pts2026: fila.pts });
  });

  it("no se inventa la biografía", () => {
    const p = perfilDeTemporada(primera(), primera().cat);
    for (const campo of ["number", "dob", "age"]) expect(p[campo]).toBeUndefined();
    expect(p.career).toEqual([]);
  });

  it("los pilotos con perfil escrito no pasan por aquí", () => {
    expect(DRIVER_PROFILES.ANT).toBeTruthy();
    expect(esCodigoGenerado("ANT")).toBe(false);
  });
});
