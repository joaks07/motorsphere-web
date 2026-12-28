import { describe, it, expect } from "vitest";
import { TRAYECTORIAS } from "../trayectorias.auto.js";
import { PREVIAS } from "../trayectoriasPrevias.auto.js";
import { FICHAS_HISTORICAS } from "../fichasHistoricas.auto.js";
import { SEARCH_DATA } from "../searchData.js";
import { SEASON_ARCHIVE } from "../seasonArchive.js";
import { biografiaDe } from "../biografias.js";
import { trayectoriaDe, carreraVerificada, textoDeTemporada, NOMBRE_SERIE } from "../carreraVerificada.js";
import { temporadaEnTabla, lineaDeParrilla, TEMPORADA } from "../temporadaActual.js";
import { titulosDe } from "../titulos.js";
import { mismaPersona, palabrasNombre } from "../nombres.js";
import { trayectorias } from "../../../scripts/generar-trayectorias.mjs";

const PILOTOS = [...SEARCH_DATA.filter((f) => f.type === "piloto"), ...FICHAS_HISTORICAS];

// Lo mismo que compone la ficha (ProfileSheet, en Explore.jsx).
function carreraDe(ficha) {
  const nombres = [ficha.name, biografiaDe(ficha.code, ficha)?.full].filter(Boolean);
  const archivo = trayectoriaDe(TRAYECTORIAS, ...nombres);
  const tablas = [...archivo, ...temporadaEnTabla(ficha, ficha.cat, archivo)];
  const titulos = titulosDe(nombres, tablas);
  return { titulos, carrera: carreraVerificada(tablas, trayectoriaDe(PREVIAS, ...nombres), titulos, lineaDeParrilla(ficha, tablas)) };
}
const carrera = (nombre) => carreraDe(PILOTOS.find((f) => f.name === nombre)).carrera;
const linea = (c, anio, serie) => c.find((x) => x.year === anio && x.series === serie);

describe("una ficha por piloto", () => {
  it("nadie tiene dos en la misma categoría", () => {
    const porPalabra = new Map(), dobles = [];
    for (const f of [...SEARCH_DATA, ...FICHAS_HISTORICAS].filter((x) => x.type === "piloto")) {
      const grupo = `${f.cat}|${f.subcat || ""}`;
      const vecinos = new Set(palabrasNombre(f.name).flatMap((p) => porPalabra.get(`${grupo}|${p}`) || []));
      for (const g of vecinos) if (mismaPersona(f.name, g.name)) dobles.push(`${grupo}: ${g.name} · ${f.name}`);
      for (const p of palabrasNombre(f.name)) (porPalabra.get(`${grupo}|${p}`) || porPalabra.set(`${grupo}|${p}`, []).get(`${grupo}|${p}`)).push(f);
    }
    expect(dobles).toEqual([]);
  });
});

describe("nombres de la misma persona", () => {
  it("mismas palabras en otro orden, o con un nombre de más", () => {
    expect(mismaPersona("Zhou Guanyu", "Guanyu Zhou")).toBe(true);
    expect(mismaPersona("Kimi Antonelli", "Andrea Kimi Antonelli")).toBe(true);
    expect(mismaPersona("Carlos Sainz", "Carlos Sainz Jr.")).toBe(true);
    expect(mismaPersona("A. J. Allmendinger", "AJ Allmendinger")).toBe(true);
    expect(mismaPersona("J. R. Hildebrand", "Hildebrand")).toBe(false);
  });
  it("un apellido compartido no basta", () => {
    expect(mismaPersona("Marc Márquez", "Álex Márquez")).toBe(false);
    expect(mismaPersona("Márquez", "Marc Márquez")).toBe(false);
  });
});

describe("la trayectoria sale de las tablas", () => {
  it("Antonelli: FRECA 2023 campeón y F2 2024 sexto, nada de F3", () => {
    const c = carrera("Kimi Antonelli");
    expect(linea(c, 2023, "FRECA").badge).toMatch(/^Campeón/);
    expect(linea(c, 2024, "Fórmula 2").badge).toMatch(/^6\.º/);
    expect(c.some((x) => /F3|Fórmula 3/.test(x.series))).toBe(false);
  });
  it("Hadjar no fue campeón de F2 2024", () => {
    expect(linea(carrera("Isack Hadjar"), 2024, "Fórmula 2").badge).toMatch(/^2\.º/);
  });
  it("Piastri: F3 2020 y F2 2021, sin la FRECA de 2020 que no corrió", () => {
    const c = carrera("Oscar Piastri");
    expect(linea(c, 2020, "Fórmula 3").badge).toMatch(/^Campeón/);
    expect(linea(c, 2021, "Fórmula 2").badge).toMatch(/^Campeón/);
    expect(linea(c, 2020, "FRECA")).toBeUndefined();
  });
  it("trayectorias.auto.js está al día con el Histórico", () => {
    expect(Object.keys(trayectorias(SEASON_ARCHIVE)).length).toBe(Object.keys(TRAYECTORIAS).length);
  });
});

describe("lo anterior a 2020 sale del artículo de cada piloto", () => {
  it("Norris ganó la MSA Formula en 2015, no en 2016", () => {
    const c = carrera("Lando Norris");
    expect(linea(c, 2015, "MSA Formula").badge).toMatch(/^Campeón/);
    expect(linea(c, 2016, "MSA Formula")).toBeUndefined();
    expect(linea(c, 2017, "F3 Europea").badge).toMatch(/^Campeón/);
    expect(linea(c, 2018, "Fórmula 2").badge).toMatch(/^2\.º/);
  });
  it("Marc Márquez: 125cc 2010, Moto2 2012 y MotoGP 2013", () => {
    const c = carrera("Marc Márquez");
    for (const [y, s] of [[2010, "125cc"], [2012, "Moto2"], [2013, "MotoGP"], [2019, "MotoGP"]]) expect(linea(c, y, s).campeon, `${y} ${s}`).toBe(true);
    expect(linea(c, 2011, "Moto2").badge).toMatch(/^2\.º/);
  });
  it("cada entrada está bajo su nombre y solo trae temporadas terminadas y con puesto", () => {
    for (const [k, p] of Object.entries(PREVIAS)) {
      expect(k).toBe(palabrasNombre(p.n).join(" "));
      for (const f of p.t) {
        const [anio, serie, puesto, , victorias, , tipo] = f, donde = `${p.n} ${JSON.stringify(f)}`;
        expect(anio > 1960 && anio < TEMPORADA, donde).toBe(true);
        expect(Number.isInteger(puesto) && puesto > 0 && puesto <= 200 && victorias >= 0, donde).toBe(true);
        expect((NOMBRE_SERIE[serie] || serie).length > 1 && !/[{}|<>[\]=]|https?:/.test(serie), donde).toBe(true);
        // Una prueba suelta solo si la ganó; en karting valen los podios.
        if (tipo) expect(tipo === "p" && puesto <= (/^Karting/.test(serie) ? 3 : 1), donde).toBe(true);
      }
    }
  });
});

describe("textos de una temporada", () => {
  it("campeón solo el de un campeonato terminado", () => {
    expect(textoDeTemporada([2024, "f1", 1, 437, 9, ""])).toBe("Campeón 🏆 · 437 pts · 9 victorias");
    expect(textoDeTemporada([2027, "f1", 1, 43, 1, "", "c"])).toBe("1.º · 43 pts · 1 victoria");
    expect(textoDeTemporada([2016, "Macau Grand Prix", 1, null, 1, "", "p"])).toBe("Ganador");
  });
});

describe("un título que ya está en la trayectoria no sale dos veces", () => {
  const titulo = [{ clave: "gtws", serie: "GT World Challenge", anios: [2021] }];
  it("aunque la copa lleve su nombre completo", () => {
    expect(carreraVerificada([], [[2021, "GT World Challenge Europe Sprint Cup", 1, 103.5, 4, "WRT"]], titulo)).toHaveLength(1);
  });
  it("si ese año no la ganó en ninguna tabla, sale suelto", () => {
    const c = carreraVerificada([], [[2021, "GT World Challenge Europe Endurance Cup", 3, 79, 0, "WRT"]], titulo);
    expect(c.map((x) => x.badge.split(" · ")[0])).toEqual(["3.º", "Campeón 🏆"]);
  });
});

describe("todas las fichas", () => {
  const todas = PILOTOS.map((f) => ({ f, ...carreraDe(f) }));
  it("ninguna repite una temporada", () => {
    const repes = todas.flatMap(({ f, carrera: c }) => {
      const vistas = new Set();
      return c.filter((x) => { const k = `${x.year} ${x.series}`; if (vistas.has(k)) return true; vistas.add(k); return false; }).map((x) => `${f.name} ${x.year} ${x.series}`);
    });
    expect(repes).toEqual([]);
  });
  it("todo título de la cabecera tiene su temporada debajo", () => {
    expect(todas.flatMap(({ f, titulos, carrera: c }) => titulos.flatMap((t) => t.anios.filter((y) => !c.some((x) => x.year === y)).map((y) => `${f.name} ${t.serie} ${y}`)))).toEqual([]);
  });
  it("van en orden", () => {
    expect(todas.filter(({ carrera: c }) => c.some((x, i) => i && x.year < c[i - 1].year)).map(({ f }) => f.name)).toEqual([]);
  });
});

describe("la temporada de ahora", () => {
  const de = (clave) => PILOTOS.map((f) => temporadaEnTabla(f, f.cat)[0]).find((x) => x?.[1] === clave && x[2] === 1);
  it("la de una serie que no se archiva sale de su clasificación, y cerrada hace campeón", () => {
    expect(textoDeTemporada(de("f4_italy"))).toMatch(/^Campeón/);
  });
  it("con carreras por disputar, el primero no es campeón", () => {
    const f = de("asian_lmp2");
    expect(f[6]).toBe("c");
    expect(textoDeTemporada(f)).toMatch(/^1\.º/);
    expect(titulosDe(["Nadie Conocido"], [f])).toEqual([]);
  });
  it("si ya está archivada no se repite", () => {
    const norris = SEARCH_DATA.find((f) => f.name === "Lando Norris");
    expect(temporadaEnTabla(norris, "F1", trayectoriaDe(TRAYECTORIAS, norris.name))).toEqual([]);
  });
});

describe("fichas", () => {
  it("ninguna ficha es un coche («A / B»)", () => {
    expect(SEARCH_DATA.filter((f) => f.type === "piloto" && f.name.includes("/")).map((f) => f.name)).toEqual([]);
  });
  it("quien solo está en el Histórico tiene ficha, y no repetida", () => {
    const r = FICHAS_HISTORICAS.find((f) => f.name === "Kimi Räikkönen");
    expect(r.cats).toContain("F1");
    const actuales = new Set(SEARCH_DATA.filter((f) => f.type === "piloto").map((f) => f.name));
    expect(FICHAS_HISTORICAS.filter((f) => actuales.has(f.name)).map((f) => f.name)).toEqual([]);
    expect(new Set(FICHAS_HISTORICAS.map((f) => f.code)).size).toBe(FICHAS_HISTORICAS.length);
  });
});
