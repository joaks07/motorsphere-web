import { describe, it, expect } from "vitest";
import { creditoOsm, distanciaKm, mejorVuelta, svgDeVuelta, tramosDe } from "../trazados-osm.js";

// Un cuadrado de unos 4,4 km con un atajo que lo deja en unos 3,3 km.
const nodo = (id, lat, lon) => ({ type: "node", id, lat, lon });
const via = (id, nodes, tags = {}) => ({ type: "way", id, nodes, tags: { highway: "raceway", oneway: "yes", sport: "motor", ...tags } });
const NODOS = [nodo(1, 0, 0), nodo(2, 0, 0.01), nodo(3, 0.01, 0.01), nodo(4, 0.01, 0), nodo(5, 0, 0.005), nodo(6, 0.01, 0.005)];
const CIRCUITO = [
  ...NODOS,
  via(10, [1, 5, 2]), via(11, [2, 3]), via(12, [3, 6, 4]), via(13, [4, 1]),
  via(14, [5, 6], { name: "Atajo" }),
];

describe("distanciaKm", () => {
  it("un grado de latitud son unos 111 km", () => {
    expect(distanciaKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111.2, 1);
  });
});

describe("tramosDe", () => {
  it("parte las vías por los cruces", () => {
    const { tramos } = tramosDe(CIRCUITO);
    expect(tramos.filter((t) => t.via === 10).map((t) => [t.de, t.a])).toEqual([[1, 5], [5, 2]]);
  });

  it("deja fuera karting, ruinas, áreas y boxes, que se dibujan aparte", () => {
    const { tramos, boxes } = tramosDe([...CIRCUITO,
      via(20, [1, 3], { sport: "karting" }),
      via(21, [1, 3], { historic: "ruins" }),
      via(22, [1, 3], { area: "yes" }),
      via(23, [1, 3], { name: "Pit Lane" }),
    ]);
    expect(tramos.some((t) => t.via >= 20)).toBe(false);
    expect(boxes).toHaveLength(1);
  });

  it("con nombre, solo esas vías: el rallye de Alès comparte recinto con el circuito", () => {
    expect(new Set(tramosDe(CIRCUITO, { nombre: "Atajo" }).tramos.map((t) => t.via))).toEqual(new Set([14]));
  });

  it("no reconstruye una vía de la que falta un nodo", () => {
    expect(tramosDe([nodo(1, 0, 0), via(10, [1, 99])]).tramos).toEqual([]);
  });
});

describe("mejorVuelta", () => {
  const { tramos } = tramosDe(CIRCUITO);

  it("elige la vuelta de la longitud oficial, no la más larga", () => {
    expect(mejorVuelta(tramos, 4.4).vias.sort()).toEqual([10, 11, 12, 13]);
    expect(mejorVuelta(tramos, 3.3).vias).toContain(14);
  });

  it("respeta el sentido de las vías", () => {
    const opuesto = [...NODOS, via(10, [1, 2]), via(11, [1, 2])];
    expect(mejorVuelta(tramosDe(opuesto).tramos, 2)).toBeNull();
  });

  it("una vía sin sentido fijado se puede recorrer en los dos", () => {
    const doble = [...NODOS, via(10, [1, 2]), via(11, [1, 2], { oneway: "no" })];
    expect(mejorVuelta(tramosDe(doble).tramos, 2.2)).not.toBeNull();
  });

  it("una vía que ya es un anillo es una vuelta", () => {
    const anillo = [...NODOS, via(10, [1, 2, 3, 4, 1])];
    expect(mejorVuelta(tramosDe(anillo).tramos, 4.4).vias).toEqual([10]);
  });

  it("sin vuelta cerrada no inventa ninguna", () => {
    expect(mejorVuelta(tramosDe([...NODOS, via(10, [1, 2, 3])]).tramos, 2)).toBeNull();
  });
});

describe("svgDeVuelta", () => {
  const { tramos, boxes } = tramosDe(CIRCUITO);
  const vuelta = mejorVuelta(tramos, 4.4);

  it("cierra la pista y deja las coordenadas dentro del lienzo", () => {
    const svg = svgDeVuelta(vuelta, boxes);
    const [, ancho, alto] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    expect(svg).toMatch(/Z" stroke="#15151e"/);
    const numeros = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)];
    expect(numeros.length).toBeGreaterThan(3);
    for (const [, x, y] of numeros) {
      expect(+x).toBeGreaterThanOrEqual(0);
      expect(+x).toBeLessThanOrEqual(+ancho);
      expect(+y).toBeGreaterThanOrEqual(0);
      expect(+y).toBeLessThanOrEqual(+alto);
    }
  });

  it("corrige la longitud por la latitud: un cuadrado real sale cuadrado", () => {
    const k = Math.cos((60 * Math.PI) / 180);
    const norte = [nodo(1, 60, 10), nodo(2, 60, 10 + 0.01 / k), nodo(3, 60.01, 10 + 0.01 / k), nodo(4, 60.01, 10), via(10, [1, 2, 3, 4, 1])];
    const svg = svgDeVuelta(mejorVuelta(tramosDe(norte).tramos, 4.4));
    const [, ancho, alto] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    expect(Math.abs(+ancho - +alto)).toBeLessThanOrEqual(1);
  });
});

describe("creditoOsm", () => {
  it("nombra a OpenStreetMap y enlaza sus condiciones", () => {
    const c = creditoOsm("monza", { name: "Monza", lat: 45.6, lon: 9.3 });
    expect(c).toMatchObject({ src: "/trazados/monza.svg", autor: "OpenStreetMap contributors", licencia: "ODbL" });
    expect(c.licenciaUrl).toBe("https://www.openstreetmap.org/copyright");
  });
});
