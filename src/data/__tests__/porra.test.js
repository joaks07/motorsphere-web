// La porra del fin de semana: qué se juega y cómo puntúa.
import { describe, it, expect } from "vitest";
import { carrerasDePorra, porraAbierta, candidatos, podioOficial, puntuarPorra, pronosticoValido } from "../porra.js";
import { resultadosOficiales, carrerasDe } from "../weekendFantasy.js";

describe("porra", () => {
  const carreras = carrerasDePorra();

  it("solo series con resultado oficial automático", () => {
    expect(carreras.length).toBeGreaterThan(0);
    expect(carreras.every(c => ["f1", "motogp", "moto2", "moto3", "dtm", "gtws", "worldsbk", "rookies_cup", "f2", "f3", "formula_e", "frec", "porsche_cup", "super_formula", "indycar", "f1_academy", "nascar", "xfinity", "trucks", "supergt", "bsb", "motoamerica", "indynxt", "supercars", "wec", "imsa", "elms", "asian_lms", "wrc", "mxgp", "btcc"].includes(c.claveSerie))).toBe(true);
  });

  it("con la sprint hecha y la carrera larga pendiente, aún no hay podio", () => {
    const partida = carreras.find(c => {
      const r = resultadosOficiales(c.weekend)[c.key];
      return r?.total > 1 && carrerasDe(r).length < r.total;
    });
    if (!partida) return;   // ningún fin de semana a medias en los datos de hoy
    expect(podioOficial(partida)).toBeNull();
  });

  it("se juega el próximo fin de semana abierto", () => {
    const abiertas = porraAbierta(carreras, Date.UTC(2026, 10, 21));
    expect(abiertas.length).toBeGreaterThan(0);
    expect(new Set(abiertas.map(c => c.weekend.id)).size).toBe(1);
    expect(candidatos(abiertas[0]).length).toBeGreaterThan(3);
  });

  it("puntúa puesto exacto, podio y pleno", () => {
    const podio = ["Ana", "Bea", "Cris"];
    expect(puntuarPorra(["Ana", "Bea", "Cris"], podio).total).toBe(40);
    expect(puntuarPorra(["Bea", "Ana", "Dani"], podio)).toEqual({ total: 8, aciertos: ["podio", "podio", null] });
    expect(puntuarPorra(["Ana", "Dani", "Eva"], podio).total).toBe(10);
  });

  it("con coche compartido el podio es por coches y cada puesto se acierta una vez", () => {
    const podio = [["Ana", "Bea"], ["Cris"], ["Dani", "Eva"]];
    expect(puntuarPorra(["Bea", "Cris", "Eva"], podio).total).toBe(40);
    // Dos del coche ganador: el segundo no cuenta como otro acierto de podio.
    expect(puntuarPorra(["Ana", "Bea", "Zoe"], podio)).toEqual({ total: 10, aciertos: ["exacto", null, null] });
  });

  it("en WEC el podio es de Hypercar y solo se eligen pilotos de Hypercar", () => {
    const monza = carreras.find(c => c.key === "wec_mon");
    const podio = podioOficial(monza);
    expect(podio[0]).toEqual(["Earl Bamber", "Sébastien Bourdais", "Jack Aitken"]);
    expect(candidatos(monza)).not.toContain("Richard Lietz");
  });

  it("un pronóstico necesita tres pilotos distintos", () => {
    expect(pronosticoValido(["A", "B", "C"])).toBe(true);
    expect(pronosticoValido(["A", "A", "C"])).toBe(false);
    expect(pronosticoValido(["A", "", "C"])).toBe(false);
  });

  it("una carrera ya corrida tiene su podio oficial", () => {
    const corrida = carreras.find(c => c.weekend.cierre < Date.UTC(2026, 10, 1) && podioOficial(c));
    expect(podioOficial(corrida)).toHaveLength(3);
  });
});
