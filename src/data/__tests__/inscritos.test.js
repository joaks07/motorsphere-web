// La lista de inscritos decide a quién se puede fichar. Un fallo aquí deja
// fuera a un titular (peor) o deja fichar a quien no corre (lo que se arregló).
import { describe, it, expect } from "vitest";
import { filtroDeInscritos, rondaDeReferencia } from "../inscritos.js";

const lista = {
  "Ana Pérez": [1, 2, 3, 4, 5],
  "Bea Ruiz": [1, 2, 3, 4, 5],
  "Cris Gil": [1, 2, 3, 4],          // dejó de correr
  "Dani Sol": [5],                   // sustituto en la última
  "Eva Mar": [2],                    // sustituta de hace tiempo
  "Fito Paz": "todas",
};

describe("ronda de referencia", () => {
  it("es la última con la parrilla casi entera", () => {
    expect(rondaDeReferencia(lista)).toBe(5);
  });

  it("una ronda a medio rellenar no cuenta", () => {
    // Pasó en MotoGP: Wikipedia había anotado la ronda 20 a 18 de 22 pilotos.
    const l = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`P${i}`, i < 6 ? [1, 2, 3] : [1, 2]]));
    expect(rondaDeReferencia(l)).toBe(2);
  });

  it("sin rondas numeradas no hay referencia", () => {
    expect(rondaDeReferencia({ A: "todas" })).toBeNull();
  });
});

describe("filtro de inscritos", () => {
  const corre = filtroDeInscritos("x", { x: lista });

  it("corre quien estuvo en la última ronda, y el sustituto de esa ronda", () => {
    expect(corre("Ana Pérez")).toBe(true);
    expect(corre("Dani Sol")).toBe(true);
  });

  it("no corre quien lo dejó ni la sustituta de hace meses", () => {
    expect(corre("Cris Gil")).toBe(false);
    expect(corre("Eva Mar")).toBe(false);
  });

  it("toda la temporada siempre corre", () => {
    expect(corre("Fito Paz")).toBe(true);
  });

  it("un nombre que la lista no conoce no se expulsa", () => {
    expect(corre("Nadie Conocido")).toBe(true);
  });

  it("casa sin tildes ni mayúsculas", () => {
    expect(corre("ana perez")).toBe(true);
  });

  it("sin datos de una serie no hay filtro", () => {
    expect(filtroDeInscritos("nada", { x: lista })).toBeNull();
  });
});
