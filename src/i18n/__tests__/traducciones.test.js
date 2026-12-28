// ════════════════════════════════════════════════════════════════════════════
//  Cobertura de traducciones: ningún idioma puede quedarse atrás cuando se
//  añade una clave nueva al español, ni arrastrar claves que ya no existen.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { IDIOMAS } from "../../data/idiomas.js";
import { interpolar } from "../contexto.js";
import es from "../locales/es.js";
import en from "../locales/en.js";
// `it` a secas colisionaría con el `it()` de vitest.
import italiano from "../locales/it.js";
import fr from "../locales/fr.js";
import de from "../locales/de.js";
import pt from "../locales/pt.js";

const DICCIONARIOS = { es, en, it: italiano, fr, de, pt };
const clavesEs = Object.keys(es).sort();
const otros = Object.entries(DICCIONARIOS).filter(([c]) => c !== "es");

describe("traducciones", () => {
  it("hay un diccionario por cada idioma ofrecido", () => {
    for (const { code } of IDIOMAS) {
      expect(DICCIONARIOS[code], `falta el diccionario de ${code}`).toBeDefined();
    }
  });

  it.each(otros)("%s · no le falta ninguna clave del español", (code, dict) => {
    const faltan = clavesEs.filter(k => !(k in dict));
    expect(faltan, `${code} sin traducir`).toEqual([]);
  });

  it.each(otros)("%s · no tiene claves que ya no existen", (code, dict) => {
    const sobran = Object.keys(dict).filter(k => !(k in es));
    expect(sobran, `${code} con claves huérfanas`).toEqual([]);
  });

  it.each(Object.entries(DICCIONARIOS))("%s · ningún texto vacío", (code, dict) => {
    for (const [k, v] of Object.entries(dict)) {
      expect(typeof v, `${code} · ${k}`).toBe("string");
      expect(v.trim().length, `${code} · ${k} vacío`).toBeGreaterThan(0);
    }
  });

  // Un marcador mal escrito en una traducción se vería como "{q}" en pantalla.
  it.each(otros)("%s · conserva los marcadores de interpolación", (code, dict) => {
    const marcadores = (s) => (s.match(/\{(\w+)\}/g) || []).sort();
    for (const k of clavesEs) {
      expect(marcadores(dict[k]), `${code} · ${k}`).toEqual(marcadores(es[k]));
    }
  });

  it.each(Object.entries(DICCIONARIOS))("%s · declara un locale válido", (code, dict) => {
    expect(dict["common.locale"]).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
  });

  it("la interpolación sustituye y deja intacto lo que no encuentra", () => {
    expect(interpolar("Hola {nombre}", { nombre: "Ana" })).toBe("Hola Ana");
    expect(interpolar("Sin {falta}", {})).toBe("Sin {falta}");
    expect(interpolar("Literal", null)).toBe("Literal");
  });
});
