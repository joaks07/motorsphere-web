import { describe, it, expect } from "vitest";
import { claveNombre, coincide, mismaPersona } from "../nombres.js";

describe("el buscador", () => {
  it("encuentra sin acentos, puntos ni apóstrofos y en cualquier orden", () => {
    expect(coincide("Sergio Pérez", "perez")).toBe(true);
    expect(coincide("Nico Hülkenberg", "hulkenberg")).toBe(true);
    expect(coincide("Kimi Räikkönen", "raikkonen kimi")).toBe(true);
    expect(coincide("A. J. Allmendinger", "aj allmendinger")).toBe(true);
    expect(coincide("Pato O'Ward", "oward")).toBe(true);
    expect(coincide("Marco Sørensen", "sorensen")).toBe(true);
    expect(coincide("Ayhancan Güven", "guven")).toBe(true);
  });

  it("encuentra a quien se escribe de dos formas por la otra", () => {
    expect(coincide("Tom Fleming", "Thomas Fleming")).toBe(true);
  });

  it("no lo saca todo", () => {
    expect(coincide("Carlos Sainz", "alonso")).toBe(false);
    expect(coincide("Carlos Sainz", "")).toBe(false);
  });
});

describe("una persona, una clave", () => {
  it("junta las dos grafías con la que usa la parrilla en curso", () => {
    for (const [otra, buena] of [["Cam Waters", "Cameron Waters"], ["Matthew Payne", "Matt Payne"], ["Daniel Harper", "Dan Harper"],
      ["Marcus Winkelhock", "Markus Winkelhock"], ["Juju", "Juju Noda"], ["Nick Adock", "Nick Adcock"], ["Jason M. White", "Jason White"]]) {
      expect(claveNombre(otra), otra).toBe(claveNombre(buena));
    }
  });

  it("no junta a dos que se llaman casi igual", () => {
    for (const [a, b] of [["Jason White", "Jason A. White"], ["Jack Miller", "Jack William Miller"], ["Austin Hill", "Austin J. Hill"],
      ["Mikkel O. Pedersen", "Mikkel Gaarde Pedersen"], ["Hamda Al Qubaisi", "Amna Al Qubaisi"]]) {
      expect(mismaPersona(a, b), `${a} / ${b}`).toBe(false);
      expect(claveNombre(a)).not.toBe(claveNombre(b));
    }
  });
});
