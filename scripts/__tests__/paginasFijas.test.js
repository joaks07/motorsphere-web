import { describe, it, expect } from "vitest";
import { construir, htmlDePagina, merecePagina, ENLACES, slug } from "../paginas-fijas.js";
import { STANDINGS_DATA } from "../../src/data/standings.js";
import { PRESENTACIONES } from "../../src/data/presentaciones.js";
import { CAMINOS } from "../../src/app/rutas.js";
import { CONTACTO_ACTIVO } from "../../src/config/sitio.js";

const paginas = construir(Date.UTC(2026, 11, 23));
const rutas = new Set(paginas.map((p) => p.ruta));
const texto = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("páginas fijas", () => {
  it("cada dirección es única y no pisa una pantalla de la app", () => {
    expect(rutas.size).toBe(paginas.length);
    for (const c of CAMINOS) expect(rutas.has(c), c).toBe(false);
    for (const r of rutas) expect(r).toMatch(/^(\/[a-z0-9-]+)+$/);
  });

  it("los títulos no se repiten", () => {
    const vistos = new Map();
    for (const p of paginas) vistos.set(p.titulo, [...(vistos.get(p.titulo) || []), p.ruta]);
    expect([...vistos.values()].filter((r) => r.length > 1)).toEqual([]);
  });

  it("todos los enlaces internos llevan a algo que existe", () => {
    const validas = new Set([...rutas, "/", "/privacidad.html", "/cookies.html", "/terminos.html"]);
    const rotos = new Set();
    for (const p of paginas) for (const [, h] of htmlDePagina(p).matchAll(/<a [^>]*?href="(\/[^"]*)"/g)) {
      const camino = h.split("?")[0];
      if (!validas.has(camino) && !CAMINOS.includes(camino)) rotos.add(h);
    }
    expect([...rotos]).toEqual([]);
    for (const [r] of ENLACES) expect(rutas.has(r), r).toBe(true);
  });

  it("ninguna se queda en una línea ni enseña un dato vacío", () => {
    for (const p of paginas) {
      expect(texto(p.cuerpo).length, p.ruta).toBeGreaterThan(220);
      expect(p.cuerpo, p.ruta).not.toMatch(/undefined|NaN|\bnull\b/);
      expect(p.descripcion.length, p.ruta).toBeGreaterThan(40);
    }
  });

  it("cada campeonato tiene su presentación", () => {
    expect(Object.keys(STANDINGS_DATA).filter((k) => !PRESENTACIONES[k])).toEqual([]);
  });

  it("la ficha dice lo que dice la tabla", () => {
    const antonelli = paginas.find((p) => p.ruta === "/pilotos/kimi-antonelli");
    expect(texto(antonelli.cuerpo)).toContain("En 2026 ganó el campeonato de Fórmula 1 con Mercedes, con 442 puntos");
  });

  it("contacto solo se publica cuando el buzón funciona", () => {
    expect(rutas.has("/contacto")).toBe(CONTACTO_ACTIVO);
  });
});

it("con pocas temporadas no hay página", () => {
  expect(merecePagina(4, 0)).toBe(false);
  expect(merecePagina(3, 1)).toBe(true);
  expect(slug("Mattia Drudi — Ø")).toBe("mattia-drudi-o");
});
