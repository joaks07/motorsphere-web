import { describe, it, expect } from "vitest";
import {
  poolCircuitos, circuitoDelDia, circuitoAleatorio, sugerenciasCircuito, distanciaYRumbo, flechaDe,
  pistasVisibles, PISTAS_CIRCUITO, poolMasOMenos, nuevaPareja, aciertaMasOMenos,
  esperaAleatoria, valorarReaccion, ESPERA_MIN_MS, ESPERA_MAX_MS,
} from "../juegosExtra.js";
import { TRAZADOS_JUEGO } from "../trazadosJuego.js";
import { FICHAS_CIRCUITOS } from "../fichasCircuitos.js";

describe("adivina el circuito", () => {
  const pool = poolCircuitos();

  it("entran los dibujados para el juego y los trazados sin texto de la ficha", () => {
    for (const id of TRAZADOS_JUEGO) expect(pool.find(c => c.id === id)?.dibujo).toBe(`/trazados/juego/${id}.svg`);
    for (const c of pool) {
      if (TRAZADOS_JUEGO.includes(c.id)) continue;
      expect(FICHAS_CIRCUITOS[c.id].trazado.rotulado, c.id).toBe(false);
    }
  });

  it("ningún diagrama con texto dentro: destaparía el nombre", () => {
    const rotulados = Object.entries(FICHAS_CIRCUITOS).filter(([, f]) => f.trazado?.rotulado !== false).map(([id]) => id);
    expect(pool.filter(c => rotulados.includes(c.id) && !TRAZADOS_JUEGO.includes(c.id))).toEqual([]);
  });

  it("los de Commons llevan su crédito; los propios, el de OpenStreetMap", () => {
    for (const c of pool) {
      if (c.dibujo.startsWith("/")) expect(c.credito).toBeNull();
      else expect(c.credito?.autor && c.credito?.licencia, c.id).toBeTruthy();
    }
  });

  it("hay variedad suficiente para un reto diario", () => {
    expect(pool.length).toBeGreaterThanOrEqual(20);
  });

  it("el reto del día es el mismo para todos y cambia de un día a otro", () => {
    expect(circuitoDelDia("2026-11-15").id).toBe(circuitoDelDia("2026-11-15").id);
    const semana = new Set(["10", "11", "12", "13", "14", "15", "16"].map(d => circuitoDelDia(`2026-11-${d}`).id));
    expect(semana.size).toBeGreaterThan(3);
  });

  it("el modo libre no repite el que se excluye", () => {
    const a = circuitoAleatorio([], pool);
    for (let i = 0; i < 20; i++) expect(circuitoAleatorio([a.id], pool).id).not.toBe(a.id);
  });

  it("sugiere por nombre, ciudad o país, sin tildes ni los ya probados", () => {
    const p = [{ id: "a", name: "Autódromo Hermanos Rodríguez", city: "Ciudad de México", country: "México" },
               { id: "b", name: "Monza", city: "Monza", country: "Italia" }];
    expect(sugerenciasCircuito("autodromo", [], p).map(c => c.id)).toEqual(["a"]);
    expect(sugerenciasCircuito("mexico", [], p).map(c => c.id)).toEqual(["a"]);
    expect(sugerenciasCircuito("monza", ["b"], p)).toEqual([]);
    expect(sugerenciasCircuito("m", [], p)).toEqual([]);
  });

  it("distancia y rumbo: de Monza a Spa, unos 520 km hacia el noroeste", () => {
    const { km, rumbo } = distanciaYRumbo({ lat: 45.62, lon: 9.28 }, { lat: 50.44, lon: 5.97 });
    expect(km).toBeGreaterThan(500);
    expect(km).toBeLessThan(620);
    expect(flechaDe(rumbo)).toBe("↖️");
  });

  it("al mismo circuito, 0 km", () => {
    expect(distanciaYRumbo({ lat: 45, lon: 9 }, { lat: 45, lon: 9 }).km).toBe(0);
  });

  it("cada fallo destapa una pista más, sin pasarse", () => {
    expect(pistasVisibles(0)).toEqual([]);
    expect(pistasVisibles(1)).toEqual(["pais"]);
    expect(pistasVisibles(9)).toEqual(PISTAS_CIRCUITO);
  });
});

describe("¿más o menos?", () => {
  const datos = {
    x: { short: "X", drivers: [
      { name: "Ana", pts: 100, flag: "🇪🇸", team: "A" },
      { name: "Bea", pts: 50, flag: "🇪🇸", team: "B" },
      { name: "Cero", pts: 0, flag: "🇪🇸", team: "C" },
      { name: "Uno / Dos", pts: 70, flag: "🏁", team: "D" },
    ] },
  };
  const pool = poolMasOMenos(["x"], datos);

  it("fuera quien no ha puntuado y las tripulaciones", () => {
    expect(pool.map(p => p.nombre)).toEqual(["Ana", "Bea"]);
  });

  it("la pareja es de la misma categoría y con puntos distintos", () => {
    const real = poolMasOMenos();
    for (let i = 0; i < 50; i++) {
      const [a, b] = nuevaPareja(real);
      expect(a.serie).toBe(b.serie);
      expect(a.pts).not.toBe(b.pts);
    }
  });

  it("acierta quien elige al de más puntos", () => {
    const [a, b] = pool;
    expect(aciertaMasOMenos([a, b], a)).toBe(true);
    expect(aciertaMasOMenos([a, b], b)).toBe(false);
  });

  it("sin categoría jugable no hay pareja", () => {
    expect(nuevaPareja([])).toBeNull();
  });
});

describe("semáforo", () => {
  it("la espera va entre el mínimo y el máximo", () => {
    expect(esperaAleatoria(() => 0)).toBe(ESPERA_MIN_MS);
    expect(esperaAleatoria(() => 0.9999)).toBeLessThanOrEqual(ESPERA_MAX_MS);
  });

  it.each([[80, "anticipada"], [180, "piloto"], [230, "rapida"], [300, "normal"], [500, "lenta"]])(
    "%d ms es %s", (ms, nivel) => {
      expect(valorarReaccion(ms)).toBe(nivel);
    });
});
