// Un contraste insuficiente no se ve revisando el código ni mirando la
// pantalla: hay que medirlo. Estos tests calculan la relación WCAG de cada
// color de texto contra TODOS los fondos sobre los que puede pintarse, no solo
// contra el fondo de página — que es el error que dejaba textMuted en 3,60:1
// encima de una fila resaltada mientras el comentario decía 4,62:1.
//
// Referencia: WCAG 2.1 · 1.4.3 (texto 4,5:1 · texto grande 3:1) y 1.4.11
// (elementos no textuales 3:1).
import { describe, it, expect } from "vitest";
import { color } from "../tokens.js";

const FONDOS = ["bg", "surface", "surface2", "surface3"];
// Texto pequeño: tiene que llegar a 4,5:1 contra cualquier fondo.
const TEXTO_NORMAL = ["text", "textDim", "textMuted"];
// Colores de acento: se usan en cifras y etiquetas grandes o en negrita, así
// que el mínimo que les aplica es 3:1. Aun así se comprueba que no bajen de ahí.
const ACENTOS = ["gold", "red", "green", "blue", "purple"];

function canal(v) {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function aRgb(hex) {
  let h = String(hex).replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

function luminancia(hex) {
  const [r, g, b] = aRgb(hex).map(canal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a, b) {
  const la = luminancia(a), lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const temas = Object.entries(color).filter(([, v]) => v && v.bg);

describe("contraste de la paleta (WCAG 2.1 AA)", () => {
  it("hay al menos un tema definido", () => {
    expect(temas.length).toBeGreaterThan(0);
  });

  it.each(temas)("%s · el texto normal llega a 4,5:1 sobre cualquier fondo", (nombre, p) => {
    const fallos = [];
    for (const f of TEXTO_NORMAL) {
      if (!p[f]) continue;
      for (const b of FONDOS) {
        if (!p[b]) continue;
        const r = contraste(p[f], p[b]);
        if (r < 4.5) fallos.push(`${f} (${p[f]}) sobre ${b} (${p[b]}): ${r.toFixed(2)}:1`);
      }
    }
    expect(fallos, `${nombre}\n  ` + fallos.join("\n  ")).toEqual([]);
  });

  it.each(temas)("%s · los acentos llegan a 3:1 sobre cualquier fondo", (nombre, p) => {
    const fallos = [];
    for (const f of ACENTOS) {
      if (!p[f]) continue;
      for (const b of FONDOS) {
        if (!p[b]) continue;
        const r = contraste(p[f], p[b]);
        if (r < 3) fallos.push(`${f} (${p[f]}) sobre ${b}: ${r.toFixed(2)}:1`);
      }
    }
    expect(fallos, `${nombre}\n  ` + fallos.join("\n  ")).toEqual([]);
  });

  // El botón dorado estuvo en 4,21:1 en tema claro, por debajo del 4,5 de AA,
  // porque `gold` hacía de color de texto (quiere ser oscuro) y de fondo de
  // botón (quiere ser claro) con un único valor. Al partirlo en `gold` y
  // `goldSurface` los dos usos pueden cumplir, así que ya no hay excepción.


  it.each(temas)("%s · el texto sobre el botón dorado llega a AA", (nombre, p) => {
    if (!p.onGold || !p.goldSurface) return;
    expect(+contraste(p.onGold, p.goldSurface).toFixed(2),
      `${nombre}: ${p.onGold} sobre ${p.goldSurface}`)
      .toBeGreaterThanOrEqual(4.5);
  });

  it.each(temas)("%s · el botón dorado se distingue de lo que lo rodea", (nombre, p) => {
    // WCAG 1.4.11: un control debe separarse 3:1 de su fondo. Es la condición
    // que impide resolver lo de arriba aclarando el botón sin más hasta que el
    // texto negro contraste: se volvería invisible sobre la página.
    if (!p.goldSurface || !p.surface3) return;
    expect(+contraste(p.goldSurface, p.surface3).toFixed(2),
      `${nombre}: botón ${p.goldSurface} sobre ${p.surface3}`)
      .toBeGreaterThanOrEqual(3);
  });

  it("goldSurface existe en los dos temas, o el botón se queda sin fondo", () => {
    for (const [nombre, p] of temas) {
      expect(p.goldSurface, `falta goldSurface en ${nombre}`).toBeTruthy();
    }
  });

  it.each(temas)("%s · las líneas separadoras llegan a 3:1 (WCAG 1.4.11)", (nombre, p) => {
    if (!p.line) return;
    // La hairline delimita controles, así que le aplica el mínimo no textual.
    //
    // Se mide contra las TRES superficies y no solo contra bg, por lo mismo
    // que con el texto: un botón puede estar sobre la base, dentro de una
    // tarjeta o sobre una fila resaltada, y el fondo más claro es el caso
    // peor. Medir solo contra bg dejaba pasar valores que desaparecían encima
    // de una tarjeta.
    for (const fondo of ["bg", "surface2", "surface3"]) {
      if (!p[fondo]) continue;
      expect(+contraste(p.line, p[fondo]).toFixed(2), `${nombre}: line sobre ${fondo}`)
        .toBeGreaterThanOrEqual(3);
    }
  });

  it.each(temas)("%s · lineSubtle es decorativo y NO pretende cumplir 1.4.11", (nombre, p) => {
    // Deliberadamente por debajo de 3:1: es el filo de una tarjeta, que ya se
    // identifica por su superficie. Si algún día alguien lo sube pensando que
    // «cumple mejor», se habrá quedado sin el token discreto y las tarjetas
    // parecerán cajas. El que delimita controles es `line`.
    if (!p.lineSubtle) return;
    expect(+contraste(p.lineSubtle, p.surface2).toFixed(2),
      `${nombre}: lineSubtle debería ser sutil; para controles está line`)
      .toBeLessThan(3);
  });
});
