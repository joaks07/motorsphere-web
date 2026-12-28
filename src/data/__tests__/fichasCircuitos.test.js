// La ficha técnica se genera de fuentes externas: estos tests fijan lo que no puede
// colarse al regenerarla, empezando por las licencias de los diagramas.
import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TRAZADOS_OSM } from "../../../scripts/trazados-osm.js";
import { FICHAS_CIRCUITOS as F, NOMBRES_SERIE } from "../fichasCircuitos.js";
import { CIRCUITS } from "../circuits.js";
import {
  anioDeCalendario, aniosDe, banderaDeIso, citasDe, fechaLegible, varianteActual,
} from "../fichaCircuito.js";

const entradas = Object.entries(F);

describe("cobertura", () => {
  it("hay una ficha por circuito, ni una más", () => {
    expect(Object.keys(F).sort()).toEqual(CIRCUITS.map((c) => c.id).sort());
  });

  it("todos tienen trazado", () => {
    expect(entradas.filter(([, f]) => !f.trazado).map(([id]) => id)).toEqual([]);
  });
});

describe("licencia de los trazados", () => {
  const trazados = entradas.filter(([, f]) => f.trazado);

  it("todos llevan autor, licencia y enlace al original", () => {
    const fallos = trazados.filter(([, { trazado: t }]) => !t.autor?.trim() || !t.licencia?.trim() || !t.title?.trim()
      || !/^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|www\.openstreetmap\.org\/)/.test(t.page || "")).map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("solo licencias que permiten usarlos en una web con anuncios", () => {
    const LIBRES = /^(CC BY(-SA)? \d\.\d|CC0|Public domain|ODbL$)/;
    const fallos = trazados.filter(([, { trazado: t }]) => !LIBRES.test(t.licencia) || /\b(NC|ND)\b/.test(t.licencia))
      .map(([id, { trazado: t }]) => `${id}: ${t.licencia}`);
    expect(fallos).toEqual([]);
  });

  it("toda licencia Creative Commons enlaza su texto", () => {
    const fallos = trazados.filter(([, { trazado: t }]) => /^CC/.test(t.licencia) && !/^https:\/\/creativecommons\.org\//.test(t.licenciaUrl || ""))
      .map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("todos se sirven desde el CDN de Wikimedia, sin parámetros, o desde la web", () => {
    const fallos = trazados.filter(([, { trazado: t }]) => !/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/|\/trazados\/)/.test(t.src) || t.src.includes("?")).map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("los dibujos propios existen y acreditan a OpenStreetMap", () => {
    const propios = trazados.filter(([, { trazado: t }]) => t.src.startsWith("/trazados/"));
    expect(propios.map(([id]) => id).sort()).toEqual(Object.keys(TRAZADOS_OSM).sort());
    const fallos = propios.filter(([, { trazado: t }]) => !existsSync(fileURLToPath(new URL(`../../../public${t.src}`, import.meta.url)))
      || t.autor !== "OpenStreetMap contributors" || t.licenciaUrl !== "https://www.openstreetmap.org/copyright").map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("no vuelve ningún diagrama calcado de un plano oficial o de un mapa comercial", () => {
    // Sus autores los declaran así en Commons; se cambiaron por dibujos propios.
    const DESCARTADOS = ["Monza track map.svg", "Fuji.svg", "Autódromo Hermanos Rodríguez 2015.svg",
      "Formula1 Circuit Miami Hard Rock Stadium.svg", "Barber Motorsports Park.svg", "Taupo Motorsports Park.svg"];
    expect(trazados.filter(([, { trazado: t }]) => DESCARTADOS.includes(t.title)).map(([id]) => id)).toEqual([]);
  });

  it("no se repite un trazado en dos circuitos distintos", () => {
    // Pasó: Bugatti enseñaba La Sarthe y Nordschleife, el GP.
    const vistos = new Map();
    const repes = [];
    for (const [id, { trazado: t }] of trazados) {
      if (vistos.has(t.src)) repes.push(`${vistos.get(t.src)} y ${id}`);
      vistos.set(t.src, id);
    }
    expect(repes).toEqual([]);
  });
});

describe("datos", () => {
  it("las webs son https y no son de Wikipedia", () => {
    const fallos = entradas.filter(([, f]) => f.web && (!/^https:\/\//.test(f.web) || /wikipedia\.org/.test(f.web))).map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("las fechas de apertura son un año, mes o día válidos", () => {
    const fallos = entradas.filter(([, f]) => f.apertura && !/^(1[89]\d\d|20\d\d)(-\d{2}){0,2}$/.test(f.apertura)).map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("las variantes tienen longitudes creíbles", () => {
    // 70 km de tope: el trazado de carretera de Mugello medía 66,2 km y es real.
    const fallos = entradas.flatMap(([id, f]) => (f.variantes || []).filter((v) => !(v.km > 0.3 && v.km < 70)).map((v) => `${id}: ${v.nombre} ${v.km}`));
    expect(fallos).toEqual([]);
  });

  it("la variante de cada ficha casa con la longitud del circuito", () => {
    // Si no casan es que el artículo no es el suyo, o que nuestro dato está mal.
    const fallos = CIRCUITS.filter((c) => F[c.id].variantes?.length).filter((c) => {
      const nuestra = parseFloat(c.length);
      return nuestra && Math.abs(varianteActual(F[c.id], c).km - nuestra) / nuestra > 0.12;
    }).map((c) => `${c.id}: ${c.length} / ${varianteActual(F[c.id], c).km}`);
    expect(fallos).toEqual([]);
  });

  it("los récords dicen tiempo, piloto y año", () => {
    const fallos = entradas.filter(([, f]) => f.record && !/^(\d+:)?\d{2}\.\d+ — \S.* \((19|20)\d\d\)$/.test(f.record)).map(([id, f]) => `${id}: ${f.record}`);
    expect(fallos).toEqual([]);
  });

  it("el mapa y la ficha dan el mismo récord", () => {
    // De 15 récords escritos a mano, 13 no coincidían con la fuente.
    const fallos = CIRCUITS.filter((c) => c.record && F[c.id].record && c.record !== F[c.id].record).map((c) => c.id);
    expect(fallos).toEqual([]);
  });

  it("las citas tienen fecha real y una serie con nombre", () => {
    const fallos = entradas.flatMap(([id, f]) => (f.carreras || [])
      .filter((c) => !/^20(25|26|27)-\d{2}-\d{2}$/.test(c.fecha) || Number.isNaN(new Date(c.fecha).getTime()) || !NOMBRES_SERIE[c.serie])
      .map((c) => `${id}: ${c.serie} ${c.fecha}`));
    expect(fallos).toEqual([]);
  });

  it("una cita no se repite el mismo fin de semana", () => {
    const fallos = entradas.flatMap(([id, f]) => {
      const claves = (f.carreras || []).map((c) => `${c.serie}|${c.fecha}`);
      return claves.filter((k, i) => claves.indexOf(k) !== i).map((k) => `${id}: ${k}`);
    });
    expect(fallos).toEqual([]);
  });

  it("F1 visita tantos circuitos como rondas tiene", () => {
    const citas = entradas.flatMap(([, f]) => (f.carreras || []).filter((c) => c.serie === "f1"));
    expect(citas).toHaveLength(23);
  });
});

describe("presentación", () => {
  it("escribe la apertura con lo que se sepa", () => {
    expect(fechaLegible("1948", "es")).toBe("1948");
    expect(fechaLegible("1921-08", "es")).toMatch(/ago.*1921/);
    expect(fechaLegible("1929-04-14", "es")).toMatch(/14.*abr.*1929/);
    expect(fechaLegible(null, "es")).toBeNull();
  });

  it("escribe los años de una variante", () => {
    expect(aniosDe({ desde: 2011 })).toBe("2011–");
    expect(aniosDe({ desde: 1995, hasta: 2003 })).toBe("1995–2003");
    expect(aniosDe({})).toBe("");
  });

  it("elige la variante en uso más parecida a la longitud del circuito", () => {
    const ficha = { variantes: [
      { nombre: "Nacional", km: 2.6 }, { nombre: "GP", km: 5.9 }, { nombre: "Antigua", km: 5.8, hasta: 2009 },
    ] };
    expect(varianteActual(ficha, { length: "5.891 km" }).nombre).toBe("GP");
  });

  it("si ninguna en uso se parece, mira también las cerradas", () => {
    const ficha = { variantes: [{ nombre: "Completo", km: 5.262, hasta: 1974 }, { nombre: "Grand East", km: 6.759 }] };
    expect(varianteActual(ficha, { length: "5.263 km" }).nombre).toBe("Completo");
  });

  it("sin variantes en uso, usa las históricas", () => {
    expect(varianteActual({ variantes: [{ nombre: "Vieja", km: 4, hasta: 1990 }] }, {}).nombre).toBe("Vieja");
    expect(varianteActual({}, {})).toBeNull();
  });

  it("ordena las citas y marca las disputadas", () => {
    const citas = citasDe({ carreras: [{ serie: "b", fecha: "2026-12-01" }, { serie: "a", fecha: "2026-03-01" }] }, new Date("2026-11-02"));
    expect(citas.map((c) => [c.serie, c.disputada])).toEqual([["a", true], ["b", false]]);
  });

  it("el calendario de invierno cruza dos años", () => {
    expect(anioDeCalendario([{ fecha: "2025-12-01" }, { fecha: "2026-02-01" }])).toBe("2025–26");
    expect(anioDeCalendario([{ fecha: "2026-05-01" }])).toBe("2026");
    expect(anioDeCalendario([])).toBe("");
  });

  it("calcula la bandera por el código de país", () => {
    expect(banderaDeIso("ES")).toBe("🇪🇸");
    expect(banderaDeIso(undefined)).toBe("🏁");
  });
});
