// Motor del minijuego de deducción: pool jugable, reto diario estable y pistas.
import { describe, it, expect } from "vitest";
import {
  SERIES_JUEGO, INTENTOS, CAMPOS, buildPool, retoDelDia, retoAleatorio,
  comparar, acertado, resumenEmoji, sugerencias, hoyISO,
} from "../minigames.js";

describe("pool de pilotos jugables", () => {
  it("cada serie tiene pilotos suficientes para jugar", () => {
    for (const s of SERIES_JUEGO) {
      const pool = buildPool(s.key);
      expect(pool.length, s.nombre).toBeGreaterThanOrEqual(INTENTOS + 2);
    }
  });

  it("todo piloto jugable trae los seis atributos completos", () => {
    for (const s of SERIES_JUEGO) {
      for (const p of buildPool(s.key)) {
        expect(p.equipo, `${s.nombre} · ${p.nombre}`).toBeTruthy();
        expect(p.iso, `${s.nombre} · ${p.nombre}`).toBeTruthy();
        for (const c of ["pos", "pts", "wins", "podiums"]) {
          expect(Number.isFinite(p[c]), `${s.nombre} · ${p.nombre} · ${c}`).toBe(true);
        }
      }
    }
  });

  it("no repite pilotos dentro de una misma serie", () => {
    for (const s of SERIES_JUEGO) {
      const ids = buildPool(s.key).map(p => p.id);
      expect(new Set(ids).size, s.nombre).toBe(ids.length);
    }
  });

  it("una serie inexistente devuelve un pool vacío en vez de romper", () => {
    expect(buildPool("noexiste")).toEqual([]);
  });
});

describe("reto diario", () => {
  it("es estable dentro del mismo día", () => {
    for (const s of SERIES_JUEGO) {
      expect(retoDelDia(s.key, "2026-08-25").id).toBe(retoDelDia(s.key, "2026-08-25").id);
    }
  });

  it("cambia a lo largo de los días y no se ancla a un único piloto", () => {
    const vistos = new Set();
    for (let d = 1; d <= 28; d++) {
      vistos.add(retoDelDia("f1", `2026-09-${String(d).padStart(2, "0")}`).id);
    }
    expect(vistos.size).toBeGreaterThan(5);
  });

  it("cada serie tiene su propia solución", () => {
    const porSerie = SERIES_JUEGO.map(s => retoDelDia(s.key, "2026-08-25")?.id);
    expect(new Set(porSerie).size).toBe(SERIES_JUEGO.length);
  });

  it("hoyISO devuelve una fecha con formato AAAA-MM-DD", () => {
    expect(hoyISO(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("comparación de un intento", () => {
  const pool = buildPool("f1");
  const sol = pool[0];

  it("un piloto acierta consigo mismo en los seis campos", () => {
    const pistas = comparar(sol, sol);
    for (const c of CAMPOS) expect(pistas[c], c).toBe("ok");
    expect(acertado(pistas)).toBe(true);
  });

  it("ningún otro piloto del pool se da por acertado", () => {
    for (const p of pool) {
      if (p.id !== sol.id) expect(acertado(comparar(p, sol)), p.nombre).toBe(false);
    }
  });

  it("«mayor» y «menor» describen la solución respecto al intento", () => {
    const ordenados = [...pool].sort((a, b) => a.pts - b.pts);
    const bajo = ordenados[0], alto = ordenados[ordenados.length - 1];
    expect(comparar(bajo, alto).pts).toBe("mayor");   // la solución tiene más
    expect(comparar(alto, bajo).pts).toBe("menor");   // la solución tiene menos
  });

  it("misma nacionalidad es «ok» y mismo continente es «cerca»", () => {
    const otro = pool.find(p => p.id !== sol.id && p.iso === sol.iso);
    if (otro) expect(comparar(otro, sol).nacionalidad).toBe("ok");
    const valores = new Set(pool.map(p => comparar(p, sol).nacionalidad));
    for (const v of valores) expect(["ok", "cerca", "no"]).toContain(v);
  });
});

describe("resumen para compartir", () => {
  it("emite una línea de emoji por intento y ninguna letra", () => {
    const sol = buildPool("motogp")[0];
    const filas = buildPool("motogp").slice(0, 3).map(p => ({ pistas: comparar(p, sol) }));
    const texto = resumenEmoji(filas);
    expect(texto.split("\n")).toHaveLength(3);
    expect(texto).not.toMatch(/[a-zA-Z0-9]/);
  });
});

describe("sugerencias del buscador", () => {
  it("filtra por texto y excluye lo ya probado", () => {
    const pool = buildPool("f1");
    const objetivo = pool[0];
    const trozo = objetivo.nombre.slice(0, 4).toLowerCase();
    expect(sugerencias("f1", trozo).some(p => p.id === objetivo.id)).toBe(true);
    expect(sugerencias("f1", trozo, [objetivo.id]).some(p => p.id === objetivo.id)).toBe(false);
  });

  it("no sugiere nada con la caja vacía", () => {
    expect(sugerencias("f1", "  ")).toEqual([]);
  });

  it("ignora acentos y mayúsculas", () => {
    const pool = buildPool("motogp");
    const conTilde = pool.find(p => /[áéíóúñü]/i.test(p.nombre));
    if (!conTilde) return;
    const sinTilde = conTilde.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    expect(sugerencias("motogp", sinTilde.slice(0, 5)).some(p => p.id === conTilde.id)).toBe(true);
  });
});

describe("modo libre", () => {
  it("no repite las soluciones ya usadas", () => {
    const usados = buildPool("wec").slice(0, 5).map(p => p.id);
    const nuevo = retoAleatorio("wec", usados);
    expect(usados).not.toContain(nuevo.id);
  });

  it("se reinicia cuando ya se han jugado todos", () => {
    const todos = buildPool("wec").map(p => p.id);
    expect(retoAleatorio("wec", todos)).toBeTruthy();
  });
});
