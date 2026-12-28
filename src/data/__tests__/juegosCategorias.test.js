// Selector común de categorías, ¿Quién ganó? y tabla personal del Semáforo.
import { describe, it, expect } from "vitest";
import { normalizarSeleccion, alternarCategoria, claveSeleccion, categoriasActivas } from "../categoriasJuego.js";
import { preguntasPosibles, nuevaRonda, esGanador, categoriasQuienGano, OPCIONES } from "../quienGano.js";
import { anadirMarca, topInicial, MARCAS_PERSONALES, categoriasCircuito, filtrarCircuitos, poolCircuitos, circuitoDelDia } from "../juegosExtra.js";
import { SERIES_KEY } from "../seriesKeys.js";
import { poolDe, retoDelDia, comparar, acertado, categoriasPiloto, buildPool } from "../minigames.js";

const D = ["F1", "MotoGP", "WEC"];

describe("selección de categorías", () => {
  it("null es global; todas o ninguna también", () => {
    expect(normalizarSeleccion(null, D)).toBeNull();
    expect(normalizarSeleccion([], D)).toBeNull();
    expect(normalizarSeleccion(["WEC", "F1", "MotoGP"], D)).toBeNull();
    expect(normalizarSeleccion(["Nada"], D)).toBeNull();
  });
  it("ordena como las disponibles: la clave no depende del orden de los clics", () => {
    const a = alternarCategoria(alternarCategoria(null, "WEC", D), "F1", D);
    expect(a).toEqual(["F1", "WEC"]);
    expect(claveSeleccion(a)).toBe("F1+WEC");
    expect(claveSeleccion(null)).toBe("global");
  });
  it("quitar la última vuelve a global", () => {
    expect(alternarCategoria(["F1"], "F1", D)).toBeNull();
    expect(categoriasActivas(null, D)).toBe(D);
  });
});

describe("adivina el piloto con varias categorías", () => {
  it("junta los pools y no mete tripulaciones", () => {
    const p = poolDe(["f1", "motogp"]);
    expect(p.length).toBe(buildPool("f1").length + buildPool("motogp").length);
    const todas = categoriasPiloto().map(k => SERIES_KEY[k]);
    expect(todas.every(k => buildPool(k).length >= 10)).toBe(true);
    expect(poolDe(todas).some(x => x.nombre.includes(" / "))).toBe(false);
  });
  it("una sola categoría da el mismo reto que antes", () => {
    expect(retoDelDia(["f1"], "2026-05-01").id).toBe(retoDelDia("f1", "2026-05-01").id);
  });
  it("la categoría cuenta para acertar", () => {
    const a = buildPool("f1")[0];
    const otro = { ...a, serie: "motogp" };
    expect(acertado(comparar(a, a))).toBe(true);
    expect(acertado(comparar(otro, a))).toBe(false);
  });
});

describe("adivina el circuito por categorías", () => {
  it("filtra los trazados y cambia el reto del día según la selección", () => {
    const pool = poolCircuitos();
    const cats = categoriasCircuito(pool);
    expect(cats).toContain("F1");
    const f1 = filtrarCircuitos(pool, ["F1"]);
    expect(f1.length).toBeGreaterThan(2);
    expect(f1.every(c => c.categories.includes("F1"))).toBe(true);
    expect(filtrarCircuitos(pool, null)).toBe(pool);
    expect(f1.map(c => c.id)).toContain(circuitoDelDia("2026-05-01", f1, "F1").id);
  });
});

describe("¿Quién ganó?", () => {
  const preguntas = preguntasPosibles();
  it("hay preguntas en muchas categorías y todas con ganador y rivales", () => {
    expect(categoriasQuienGano(preguntas).length).toBeGreaterThan(10);
    for (const p of preguntas) {
      expect(p.ganadores.length).toBeGreaterThan(0);
      expect(p.otros.length).toBeGreaterThanOrEqual(OPCIONES - 1);
      expect(p.otros.some(n => p.ganadores.includes(n))).toBe(false);
    }
  });
  it("cada pregunta de la ronda tiene una sola respuesta buena entre cuatro distintas", () => {
    const ronda = nuevaRonda(preguntas, { n: 10 });
    expect(ronda).toHaveLength(10);
    expect(new Set(ronda.map(p => p.id)).size).toBe(10);
    for (const p of ronda) {
      expect(new Set(p.opciones).size).toBe(OPCIONES);
      expect(p.opciones.filter(n => esGanador(p, n))).toHaveLength(1);
    }
  });
  it("resistencia: el ganador es de la clase principal", () => {
    const wec = preguntas.find(p => p.id === "WEC:IMO");
    expect(wec.ganadores.length).toBeGreaterThan(1);   // la tripulación entera
  });
  it("con una fuente sin fichas no inventa preguntas", () => {
    const datos = { X: { rounds: [{ key: "A", gp: "A" }], drivers: { AAA: [1], BBB: [2], CCC: [3], DDD: [4] } } };
    expect(preguntasPosibles(datos, [])).toEqual([]);
  });
});

describe("tabla personal del Semáforo", () => {
  it("ordena, desempata por fecha y se queda con las diez mejores", () => {
    let top = [];
    for (let i = 0; i < 15; i++) top = anadirMarca(top, 300 - i, `2026-12-0${(i % 9) + 1}`);
    expect(top).toHaveLength(MARCAS_PERSONALES);
    expect(top[0].ms).toBe(286);
    top = anadirMarca([{ ms: 250, fecha: "2026-12-02" }], 250, "2026-12-01");
    expect(top[0].fecha).toBe("2026-12-01");
  });
  it("quien ya jugaba la estrena con su mejor y sus últimas, sin repetir la misma salida", () => {
    expect(topInicial(177, [208, 177, 194]).map(m => m.ms)).toEqual([177, 194, 208]);
    expect(topInicial(177, [208, 213]).map(m => m.ms)).toEqual([177, 208, 213]);
    expect(topInicial(177, [208]).every(m => m.fecha === null)).toBe(true);
    expect(topInicial(null, [])).toEqual([]);
  });
});
