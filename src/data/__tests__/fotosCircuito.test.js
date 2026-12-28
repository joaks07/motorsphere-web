// Una foto en el circuito equivocado no rompe nada: la ficha carga, se ve una
// imagen bonita y es de otro sitio. Pasó mientras se montaba esta tabla —la
// foto de Cremona acabó en Magny-Cours— y solo se vio mirándolo a mano. Estos
// tests comprueban que cada URL corresponde al circuito al que está asignada.
import { describe, it, expect } from "vitest";
import { CIRCUITS, FOTOS_CIRCUITO, SIN_FOTO } from "../circuits.js";
import { CREDITOS_FOTO } from "../creditosFotos.js";

const porId = Object.fromEntries(CIRCUITS.map(c => [c.id, c]));

/** Quita acentos, signos y palabras de relleno para comparar nombres. */
const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

describe("cada foto pertenece a su circuito", () => {
  it("todos los ids de la tabla existen", () => {
    const fantasmas = Object.keys(FOTOS_CIRCUITO).filter(id => !porId[id]);
    expect(fantasmas, `ids que no son de ningún circuito: ${fantasmas}`).toEqual([]);
  });

  it("el nombre del fichero menciona el circuito al que se asigna", () => {
    // Es la comprobación que habría cazado lo de Cremona en Magny-Cours.
    // Se exige que alguna palabra significativa del nombre del circuito (o de
    // su ciudad) aparezca en la URL del fichero.
    const RELLENO = new Set(["circuit", "circuito", "international", "internacional",
      "autodromo", "autodrom", "raceway", "speedway", "park", "street", "de", "del",
      "la", "el", "of", "the", "motorsport", "racing", "course", "city", "corniche"]);
    // Su fichero no nombra el circuito («2 Farraris 1.jpg»). Cada una se comprobó
    // aparte: está en la categoría de Commons del circuito, y esa categoría se
    // emparejó con él por coordenadas a menos de 500 m. Añadir aquí exige lo mismo.
    const POR_CATEGORIA = new Set(["imola", "laguna-seca", "charlotte", "adelaide",
      "road-america", "ricardo-tormo", "homestead"]);
    const fallos = [];
    for (const [id, url] of Object.entries(FOTOS_CIRCUITO)) {
      const c = porId[id];
      if (!c || POR_CATEGORIA.has(id)) continue;
      const enUrl = norm(decodeURIComponent(url));
      const palabras = [...norm(c.name).split(" "), ...norm(c.city || "").split(" ")]
        .filter(w => w.length > 3 && !RELLENO.has(w));
      if (!palabras.length) continue;
      if (!palabras.some(p => enUrl.includes(p))) {
        fallos.push(`${id} (${c.name}) → ${url.split("/").pop().slice(0, 50)}`);
      }
    }
    expect(fallos, `la foto no menciona su circuito:\n  ${fallos.join("\n  ")}`).toEqual([]);
  });

  it("ningún circuito aparece dos veces", () => {
    const urls = Object.values(FOTOS_CIRCUITO);
    const repes = urls.filter((u, i) => urls.indexOf(u) !== i);
    expect(repes, `la misma foto en varios circuitos: ${repes}`).toEqual([]);
  });
});

describe("forma de las URLs", () => {
  it("todas apuntan al CDN de Wikimedia y son miniaturas", () => {
    for (const [id, url] of Object.entries(FOTOS_CIRCUITO)) {
      expect(url, id).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
      expect(url, `${id}: debe ser una miniatura, no el original a tamaño completo`)
        .toMatch(/\/\d{3,4}px-/);
    }
  });

  it("son JPEG: un SVG sería otra vez un diagrama", () => {
    for (const [id, url] of Object.entries(FOTOS_CIRCUITO)) {
      expect(url, `${id} no es JPEG`).toMatch(/\.jpe?g$/i);
      expect(url, `${id} es un SVG, que es justo lo que se quería evitar`).not.toMatch(/\.svg/i);
    }
  });

  it("no llevan parámetros de seguimiento pegados", () => {
    // La redirección de Commons añade ?utm_source=…; se guardan limpias.
    for (const [id, url] of Object.entries(FOTOS_CIRCUITO)) {
      expect(url, `${id} arrastra query`).not.toContain("?");
    }
  });
});

describe("licencias", () => {
  // Usar una foto CC sin nombrar a su autor incumple la licencia, por libre que
  // sea. Las 49 primeras estuvieron publicadas sin crédito por esto mismo.
  it("toda foto tiene autor, licencia y enlace al original", () => {
    const fallos = Object.keys(FOTOS_CIRCUITO).filter(id => {
      const c = CREDITOS_FOTO[id];
      return !c?.autor?.trim() || !c?.licencia?.trim() || !c?.title?.trim()
        || !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(c?.page || "");
    });
    expect(fallos, `sin crédito completo: ${fallos}`).toEqual([]);
  });

  it("el crédito llega a cada circuito", () => {
    const fallos = CIRCUITS.filter(c => c.image && !c.credito).map(c => c.id);
    expect(fallos).toEqual([]);
  });

  it("no quedan créditos de fotos que ya no se usan", () => {
    const sobran = Object.keys(CREDITOS_FOTO).filter(id => !FOTOS_CIRCUITO[id]);
    expect(sobran).toEqual([]);
  });

  it("solo licencias que permiten usarlas en una web con anuncios", () => {
    const LIBRES = /^(CC BY(-SA)? \d\.\d|CC0|Public domain|Attribution)/;
    const fallos = Object.entries(CREDITOS_FOTO)
      .filter(([, c]) => !LIBRES.test(c.licencia) || /\b(NC|ND)\b/.test(c.licencia))
      .map(([id, c]) => `${id}: ${c.licencia}`);
    expect(fallos).toEqual([]);
  });

  it("toda licencia Creative Commons enlaza su texto", () => {
    const fallos = Object.entries(CREDITOS_FOTO)
      .filter(([, c]) => /^CC/.test(c.licencia) && !/^https:\/\/creativecommons\.org\//.test(c.licenciaUrl || ""))
      .map(([id]) => id);
    expect(fallos).toEqual([]);
  });

  it("no vuelven las fotos con permiso sin demostrar", () => {
    for (const id of ["las-vegas-ms", "nurburgring-gp", "fe-jakarta", "mugello", "knutstorp", "magny-cours"]) {
      expect(FOTOS_CIRCUITO[id], id).toBeUndefined();
      expect(SIN_FOTO.has(id), id).toBe(true);
    }
  });
});

describe("los que van sin foto a propósito", () => {
  it("todos existen y están marcados", () => {
    for (const id of SIN_FOTO) {
      expect(porId[id], `${id} no es un circuito`).toBeTruthy();
      expect(porId[id].sinFoto, `${id} no quedó marcado`).toBe(true);
    }
  });

  it("no se les asigna además una foto: sería contradictorio", () => {
    const choque = [...SIN_FOTO].filter(id => FOTOS_CIRCUITO[id] || porId[id]?.image);
    expect(choque, `marcados sin foto pero con foto asignada: ${choque}`).toEqual([]);
  });

  it("el resto de circuitos NO está marcado", () => {
    const marcadosDeMas = CIRCUITS.filter(c => c.sinFoto && !SIN_FOTO.has(c.id)).map(c => c.id);
    expect(marcadosDeMas).toEqual([]);
  });
});

describe("cobertura", () => {
  it("los circuitos de F1 tienen foto, que son los más visitados", () => {
    const f1 = CIRCUITS.filter(c => c.categories?.includes("F1"));
    const sinFoto = f1.filter(c => !c.image && !c.sinFoto).map(c => c.id);
    // No se exige el 100 %: algunos no tienen foto libre en Commons. Lo que se
    // vigila es que no RETROCEDA respecto a lo conseguido.
    expect(sinFoto.length, `circuitos de F1 sin foto: ${sinFoto}`).toBeLessThanOrEqual(3);  // las-vegas, lusail y madring: Commons no tiene foto libre
  });

  it("hay al menos 20 fichas con foto real", () => {
    expect(CIRCUITS.filter(c => c.image).length).toBeGreaterThanOrEqual(20);
  });
});
