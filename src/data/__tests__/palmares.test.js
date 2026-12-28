import { describe, it, expect } from "vitest";
import { corregirPalmares } from "../palmares.js";
import { correccionesDePalmares } from "../../../scripts/archivo-temporada.js";
import { mismoCampeon } from "../../../scripts/temporada-pasada.js";

const manual = {
  f2: [
    { y: 2024, d: "Isack Hadjar", n: "🇫🇷", t: "Hitech", w: 4, star: "nota" },
    { y: 2023, d: "Théo Pourchaire", n: "🇫🇷", t: "ART", w: 3 },
  ],
};
const archivo = {
  f2: {
    2024: { drivers: [{ pos: 1, name: "Gabriel Bortoleto", team: "Invicta Racing", flag: "🇧🇷", wins: 2 }] },
    2023: { drivers: [{ pos: 1, name: "Théo Pourchaire", team: "ART Grand Prix", flag: "🇫🇷", wins: 1 }] },
    2022: { drivers: [{ pos: 1, name: "Felipe Drugovich", team: "MP Motorsport", flag: "🇧🇷", wins: 5 }] },
  },
  sin_palmares: { 2024: { drivers: [{ pos: 1, name: "X" }] } },
};

describe("correcciones del palmarés", () => {
  it("corrige el campeón equivocado y añade el año que falta, nada más", () => {
    const c = correccionesDePalmares(archivo, manual, mismoCampeon);
    expect(Object.keys(c)).toEqual(["f2"]);
    expect(c.f2[2024]).toEqual({ d: "Gabriel Bortoleto", n: "🇧🇷", t: "Invicta Racing", w: 2 });
    expect(c.f2[2023]).toBeUndefined();
    expect(c.f2[2022].d).toBe("Felipe Drugovich");
  });

  it("lee el palmarés de ELMS en la tabla de LMP2 y da la tripulación entera", () => {
    const c = correccionesDePalmares({
      elms_lmp2: { 2020: { drivers: [{ pos: 1, name: "Filipe Albuquerque / Phil Hanson", team: "United Autosports #22", pts: 99 }] } },
      supergt: { 2024: { drivers: [
        { pos: 1, name: "Sho Tsuboi", team: "TOM'S", pts: 80, flag: "🇯🇵" },
        { pos: 1, name: "Kenta Yamashita", team: "TOM'S", pts: 80 },
        { pos: 2, name: "Otro", team: "Otro", pts: 80 },
      ] } },
    }, {
      elms: [{ y: 2020, d: "Allen / Guedes" }],
      supergt: [{ y: 2024, d: "Nadie" }],
    }, mismoCampeon);
    expect(c.elms[2020]).toMatchObject({ d: "Filipe Albuquerque / Phil Hanson", t: "United Autosports" });
    expect(c.supergt[2024].d).toBe("Sho Tsuboi / Kenta Yamashita");
  });

  it("corregirPalmares aplica las correcciones, quita la nota y ordena", () => {
    const p = corregirPalmares(manual, correccionesDePalmares(archivo, manual, mismoCampeon));
    expect(p.f2.map((e) => e.y)).toEqual([2024, 2023, 2022]);
    expect(p.f2[0]).toEqual({ y: 2024, d: "Gabriel Bortoleto", n: "🇧🇷", t: "Invicta Racing", w: 2 });
    expect(p.f2[1]).toBe(manual.f2[1]);
  });
});

describe("un año sin temporada no es un hueco", () => {
  const de = (d) => ({ d, n: "🇩🇪", t: "Porsche Team", w: 4 });

  it("el WEC de 2017 enlaza con el de 2019, porque 2018 contó como 2019", () => {
    const p = corregirPalmares({ wec: [{ y: 2019, ...de("Ana") }] }, { wec: { 2017: de("Bea") } });
    expect(p.wec.map((e) => e.y)).toEqual([2019, 2017]);
  });

  it("en otra serie, un año suelto sigue sin entrar", () => {
    const p = corregirPalmares({ f2: [{ y: 2019, ...de("Ana") }] }, { f2: { 2017: de("Bea") } });
    expect(p.f2.map((e) => e.y)).toEqual([2019]);
  });
});
