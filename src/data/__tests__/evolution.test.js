// La curva de evolución se reconstruye de una fuente externa: estos tests
// impiden que vuelva a quedarse desfasada respecto a la clasificación.
import { describe, it, expect } from "vitest";
import { CHAMPIONSHIP_HISTORY, STANDINGS_DATA, CHAMPIONS_HISTORY } from "../standings.js";
import { RACE_RESULTS_2026 } from "../raceResults.js";

const SERIES = Object.keys(CHAMPIONSHIP_HISTORY);

describe("evolución de puntos", () => {
  it("hay al menos una serie con curva", () => {
    expect(SERIES.length).toBeGreaterThan(0);
  });

  it.each(SERIES)("%s: cada piloto tiene un punto por ronda", (k) => {
    const d = CHAMPIONSHIP_HISTORY[k];
    expect(d.rounds.length).toBeGreaterThan(0);
    for (const dr of d.topDrivers) {
      expect(dr.pts, dr.name).toHaveLength(d.rounds.length);
      expect(dr.name.trim()).toBe(dr.name);
    }
  });

  it.each(SERIES)("%s: los puntos acumulados nunca bajan", (k) => {
    for (const dr of CHAMPIONSHIP_HISTORY[k].topDrivers) {
      for (let i = 1; i < dr.pts.length; i++) {
        expect(dr.pts[i], `${dr.name} ronda ${i + 1}`).toBeGreaterThanOrEqual(dr.pts[i - 1]);
      }
    }
  });

  it.each(SERIES)("%s: la última ronda coincide con la clasificación", (k) => {
    const std = STANDINGS_DATA[k];
    expect(std, k).toBeTruthy();
    expect(CHAMPIONSHIP_HISTORY[k].rounds).toHaveLength(std.done);
    CHAMPIONSHIP_HISTORY[k].topDrivers.forEach((dr, i) => {
      const oficial = std.drivers[i];
      expect(oficial, `${k} pos ${i + 1}`).toBeTruthy();
      expect(oficial.name, `${k} pos ${i + 1}`).toContain(dr.name.replace(/^\w\.\s/, ""));
      expect(dr.pts[dr.pts.length - 1], `${k} · ${dr.name}`).toBe(oficial.pts);
    });
  });

  it.each(SERIES)("%s: el líder de la curva es el líder de la tabla", (k) => {
    const ultimos = CHAMPIONSHIP_HISTORY[k].topDrivers.map(d => d.pts[d.pts.length - 1]);
    expect(Math.max(...ultimos)).toBe(ultimos[0]);
  });
});

describe("resultados carrera a carrera", () => {
  const CATS = Object.keys(RACE_RESULTS_2026);

  it.each(CATS)("%s: cada piloto tiene un resultado por ronda", (c) => {
    const d = RACE_RESULTS_2026[c];
    for (const [code, pos] of Object.entries(d.drivers)) {
      expect(pos, code).toHaveLength(d.rounds.length);
      // null: no llegó a correr esa ronda, que no es lo mismo que abandonar (99).
      for (const p of pos) expect(p === null || (Number.isInteger(p) && p > 0), `${code}: ${p}`).toBe(true);
    }
  });

  it.each(CATS)("%s: las rondas traen clave, nombre y bandera", (c) => {
    for (const r of RACE_RESULTS_2026[c].rounds) {
      expect(r.key).toMatch(/^[A-Z0-9]{2,5}$/);   // «ZND11»: ronda doble, carrera 1
      expect(r.gp?.length).toBeGreaterThan(2);
      expect(r.flag?.length).toBeGreaterThan(0);
    }
  });

  it("las victorias contadas en la parrilla cuadran con la clasificación", () => {
    const CLAVE = { F1:"f1", MotoGP:"motogp", Moto2:"moto2", Moto3:"moto3" };
    for (const [cat, k] of Object.entries(CLAVE)) {
      const res = RACE_RESULTS_2026[cat];
      if (!res) continue;
      const lider = STANDINGS_DATA[k].drivers[0];
      // Cada carrera tiene un solo ganador: dos "1" en la misma ronda
      // significan que dos pilotos distintos se emparejaron con la misma fila
      // de la fuente (pasó con Brian y Marcos Uriarte en Moto3).
      res.rounds.forEach((r, i) => {
        const ganadores = Object.entries(res.drivers).filter(([, pos]) => pos[i] === 1);
        expect(ganadores.length, `${cat} · ${r.key}: ${ganadores.map(g => g[0])}`)
          .toBeLessThanOrEqual(1);
      });
      expect(lider.wins, cat).toBeLessThanOrEqual(lider.podiums);
    }
  });
});

describe("palmarés", () => {
  it("no repite el mismo año dos veces en una serie", () => {
    for (const [k, lista] of Object.entries(CHAMPIONS_HISTORY)) {
      const años = lista.map(c => c.y);
      expect(new Set(años).size, k).toBe(años.length);
    }
  });

  it("va de más reciente a más antiguo", () => {
    for (const [k, lista] of Object.entries(CHAMPIONS_HISTORY)) {
      for (let i = 1; i < lista.length; i++) {
        expect(lista[i].y, `${k} · ${lista[i].y}`).toBeLessThan(lista[i - 1].y);
      }
    }
  });

  it("ningún campeón se queda sin nombre ni equipo", () => {
    for (const [k, lista] of Object.entries(CHAMPIONS_HISTORY)) {
      for (const c of lista) {
        expect(c.d?.trim(), `${k} ${c.y}`).toBeTruthy();
        expect(c.t?.trim(), `${k} ${c.y}`).toBeTruthy();
        expect(c.n?.trim(), `${k} ${c.y}`).toBeTruthy();
        if (c.w != null) expect(c.w, `${k} ${c.y}`).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
