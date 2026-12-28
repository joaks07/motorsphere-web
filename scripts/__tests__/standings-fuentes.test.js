// La normalización de nombres de equipo es poca lógica y mucho riesgo: si
// empareja mal, el informe atribuye los puntos de una escudería a otra y
// nadie lo nota, porque el número que sale es plausible. Estos tests fijan
// sobre todo lo que NO debe confundirse.
import { describe, it, expect } from "vitest";
import {
  normalizaEquipo, EQUIVALENCIAS_EQUIPO, FILAS_NO_EQUIPO,
  FUENTES, NO_AUTOMATIZABLES, temporadaDeInvierno, paginaDelAnio, sinMarcas,
} from "../standings-fuentes.js";
import { STANDINGS_DATA } from "../../src/data/standings.js";
import { MULTI_CHAMP, SUB_STANDINGS_DATA } from "../../src/data/subChampionships.js";

describe("quitar el motor del nombre", () => {
  it("recorta «constructor - motor»", () => {
    expect(normalizaEquipo("McLaren - Mercedes")).toBe("McLaren");
    expect(normalizaEquipo("Haas - Ferrari")).toBe("Haas");
    expect(normalizaEquipo("Cadillac - Ferrari")).toBe("Cadillac");
  });

  it("acepta guion normal, medio y largo", () => {
    expect(normalizaEquipo("Alpine - Mercedes")).toBe("Alpine");
    expect(normalizaEquipo("Alpine – Mercedes")).toBe("Alpine");
    expect(normalizaEquipo("Alpine — Mercedes")).toBe("Alpine");
  });

  it("un nombre sin motor se deja igual", () => {
    expect(normalizaEquipo("Ferrari")).toBe("Ferrari");
    expect(normalizaEquipo("Mercedes")).toBe("Mercedes");
  });

  it("no parte nombres que llevan guion sin espacios", () => {
    // Solo se recorta en « - », nunca en un guion pegado, que forma parte del
    // nombre: «Mercedes-AMG» no es «Mercedes» con motor «AMG».
    expect(normalizaEquipo("Mercedes-AMG")).toBe("Mercedes-AMG");
  });
});

describe("las dos escuderías de Red Bull NO se confunden", () => {
  // Es el caso que desaconsejaba emparejar por prefijo: comparten patrocinador
  // y motor, y mezclarlas atribuiría los puntos de una a la otra.
  it("Red Bull Racing y Racing Bulls dan equipos distintos", () => {
    const a = normalizaEquipo("Red Bull Racing - Red Bull Ford");
    const b = normalizaEquipo("Racing Bulls - Red Bull Ford");
    expect(a).toBe("Red Bull");
    expect(b).toBe("Racing Bulls");
    expect(a).not.toBe(b);
  });
});

describe("tabla de equivalencias", () => {
  it("traduce los nombres con patrocinador delante", () => {
    expect(normalizaEquipo("Atlassian Williams - Mercedes")).toBe("Williams");
    expect(normalizaEquipo("Aston Martin Aramco - Honda")).toBe("Aston Martin");
  });

  it("sus claves van en minúsculas, o nunca casarían", () => {
    for (const k of Object.keys(EQUIVALENCIAS_EQUIPO)) {
      expect(k, `«${k}» debe ir en minúsculas`).toBe(k.toLowerCase());
    }
  });
});

describe("filas que no son equipos", () => {
  it("se reconocen las marcas de abandono y los pies de tabla", () => {
    for (const x of ["dns", "dnf", "source"]) expect(FILAS_NO_EQUIPO.has(x)).toBe(true);
  });

  it("van en minúsculas, porque se comparan en minúsculas", () => {
    for (const x of FILAS_NO_EQUIPO) expect(x).toBe(x.toLowerCase());
  });
});

describe("el registro de fuentes", () => {
  it("cada fuente declara página, tabla y por qué", () => {
    for (const [serie, lista] of Object.entries(FUENTES)) {
      expect(Array.isArray(lista), serie).toBe(true);
      for (const f of lista) {
        expect(f.pagina, `${serie}: falta la página`).toBeTruthy();
        expect(["drivers", "teams", "cars"]).toContain(f.tabla);
        expect(f.nota, `${serie}/${f.tabla}: falta la nota que explica la elección`).toBeTruthy();
      }
    }
  });

  it("toda clasificación tiene fuente o un motivo escrito para no tenerla", () => {
    // Lo que no esté en ninguna de las dos listas envejece sin que nada avise.
    const todas = Object.keys({ ...STANDINGS_DATA, ...SUB_STANDINGS_DATA });
    expect(todas.filter((k) => !FUENTES[k] && !NO_AUTOMATIZABLES[k])).toEqual([]);
  });

  it("toda fuente apunta a una clasificación que la app tiene", () => {
    const todas = { ...STANDINGS_DATA, ...SUB_STANDINGS_DATA };
    expect(Object.keys(FUENTES).filter((k) => !todas[k])).toEqual([]);
  });

  it("no vuelve F4 Alemania: esa temporada no se disputa", () => {
    // La ADAC F4 terminó en 2022 y su sucesor empieza en 2027. La tabla «2026»
    // que había no podía salir de ninguna fuente.
    expect(SUB_STANDINGS_DATA.f4_germany).toBeUndefined();
    expect(MULTI_CHAMP.F4.subs).not.toContain("Alemania");
  });

  it("Asian LMS se muestra por clases, como ELMS (2026–27: Hypercar, LMP2 y GT3)", () => {
    expect(MULTI_CHAMP.AsianLMS.subs).toEqual(["Hypercar", "LMP2", "GT3"]);
    for (const k of Object.values(MULTI_CHAMP.AsianLMS.standingsKey)) expect(SUB_STANDINGS_DATA[k], k).toBeTruthy();
  });

  it("ninguna serie está a la vez registrada y declarada no automatizable", () => {
    const choque = Object.keys(FUENTES).filter((k) => NO_AUTOMATIZABLES[k]);
    expect(choque, `contradicción: ${choque}`).toEqual([]);
  });

  it("los motivos de no automatizar están explicados", () => {
    for (const [k, motivo] of Object.entries(NO_AUTOMATIZABLES)) {
      expect(motivo.length, `${k}: el motivo debe explicarse, no ser una etiqueta`).toBeGreaterThan(20);
    }
  });
});

describe("temporadas de invierno", () => {
  it("desde septiembre cuenta la que empieza, nombrada por el año en que acaba", () => {
    expect(temporadaDeInvierno(new Date(Date.UTC(2026, 11, 5)))).toBe(2027);
    expect(temporadaDeInvierno(new Date(Date.UTC(2027, 1, 20)))).toBe(2027);
    expect(temporadaDeInvierno(new Date(Date.UTC(2027, 8, 1)))).toBe(2028);
    expect(paginaDelAnio("2025–26 Asian Le Mans Series", 2027)).toBe("2026–27 Asian Le Mans Series");
  });

  it("Asian LMS va por su temporada de invierno y Fórmula E sigue con TEMPORADA", () => {
    const hy = FUENTES.asian_hypercar[0];
    expect(hy.invierno).toBe(true);
    expect(hy.pagina).toBe(paginaDelAnio("2025–26 Asian Le Mans Series", temporadaDeInvierno()));
    expect(FUENTES.asian_lmp3).toBeUndefined();
    expect(FUENTES.formula_e?.[0]?.invierno).toBeUndefined();
  });
});

describe("quitar las marcas del nombre", () => {
  it.each([
    ["Feeney (SC)", "Feeney"], ["Hauger RY", "Hauger"], ["Collet R", "Collet"], ["Liam Lawson J", "Liam Lawson"],
    ["Jason Dupasquier‡", "Jason Dupasquier"], ["Chrissy Rouse †", "Chrissy Rouse"], ["“Bankcy”", "Bankcy"],
    ["Lewis Rollo PW", "Lewis Rollo"], ["'Hash'", "Hash"], ["David Dalton, Jr.", "David Dalton Jr."],
  ])("«%s» es «%s»", (con, sin) => expect(sinMarcas(con)).toBe(sin));

  it("no se come una inicial que es parte del nombre", () => {
    for (const n of ["J. J. Yeley", "Marc Márquez", "Carlos Sainz Jr.", "Pato O'Ward", "Fabio Di Giannantonio"]) expect(sinMarcas(n)).toBe(n);
  });
});
