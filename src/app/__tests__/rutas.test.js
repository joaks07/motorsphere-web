// Las rutas tienen una trampa propia: un fallo aquí no se ve en desarrollo.
// `vite dev` sirve index.html para cualquier dirección, así que recargar en
// /standings funciona en local aunque falte la reescritura en vercel.json —
// y en producción da un 404. Por eso el test que más importa de este fichero
// no prueba código, sino que las dos listas coincidan.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { RUTAS, CAMINOS, PANTALLA_POR_DEFECTO, rutaDe, pantallaDe } from "../rutas.js";

const raiz = resolve(import.meta.dirname, "../../..");
const vercel = JSON.parse(readFileSync(resolve(raiz, "vercel.json"), "utf8"));
const shell = readFileSync(resolve(raiz, "src/app/shell.jsx"), "utf8");

/** Los ids de NAV, leídos del shell para no duplicar la lista aquí. */
function idsDeNav() {
  const bloque = shell.match(/const NAV = \[([\s\S]*?)\];/);
  if (!bloque) throw new Error("No se encontró la definición de NAV en shell.jsx");
  return [...bloque[1].matchAll(/id:\s*"([^"]+)"/g)].map(m => m[1]);
}

describe("sincronía entre las tres listas", () => {
  it("cada pantalla de NAV tiene ruta", () => {
    const sinRuta = idsDeNav().filter(id => !RUTAS[id]);
    expect(sinRuta, `pantallas sin ruta en rutas.js: ${sinRuta}`).toEqual([]);
  });

  it("cada ruta corresponde a una pantalla de NAV", () => {
    const nav = idsDeNav();
    const sobran = Object.keys(RUTAS).filter(id => !nav.includes(id));
    expect(sobran, `rutas que ya no tienen pantalla: ${sobran}`).toEqual([]);
  });

  it("cada ruta distinta de «/» tiene su reescritura en vercel.json", () => {
    // Esta es la regresión cara: sin la reescritura, recargar la página en esa
    // sección devuelve el 404 en producción, y en local no se nota.
    const reescritos = (vercel.rewrites || []).map(r => r.source);
    const faltan = CAMINOS.filter(p => !reescritos.includes(p));
    expect(faltan, `faltan reescrituras en vercel.json para: ${faltan}`).toEqual([]);
  });

  it("no hay reescrituras de más apuntando a pantallas que no existen", () => {
    const sobran = (vercel.rewrites || []).map(r => r.source).filter(s => !CAMINOS.includes(s));
    expect(sobran, `reescrituras sin ruta correspondiente: ${sobran}`).toEqual([]);
  });

  it("todas las reescrituras van a index.html", () => {
    for (const r of vercel.rewrites || []) expect(r.destination).toBe("/index.html");
  });

  it("vercel.json no lleva claves inventadas: Vercel valida el esquema y rechaza el build", () => {
    // Aprendido por las malas: se puso una clave "_rewrites" para explicar la
    // lista de al lado, como si JSON admitiera comentarios. Vercel respondió
    // «should NOT have additional property _rewrites» y el despliegue falló
    // entero — los tests pasaban y el build local también. Las explicaciones
    // van en rutas.js, que para eso es la fuente de verdad.
    const PERMITIDAS = new Set([
      "$schema", "buildCommand", "outputDirectory", "devCommand", "installCommand",
      "framework", "rewrites", "redirects", "headers", "cleanUrls", "trailingSlash",
      "functions", "crons", "regions", "images", "public", "git", "ignoreCommand",
    ]);
    const desconocidas = Object.keys(vercel).filter(k => !PERMITIDAS.has(k));
    expect(desconocidas, `Vercel rechazará el despliegue por estas claves: ${desconocidas}`).toEqual([]);
  });

  it("NO hay comodín: un comodín anularía la página 404", () => {
    // Con "/(.*)" → index.html, cualquier dirección inventada devuelve la app
    // con un 200 y public/404.html deja de servirse. Se quitó a propósito.
    const comodines = (vercel.rewrites || [])
      .map(r => r.source)
      .filter(s => s.includes("(.*)") || s === "/(.*)" || s.includes(":path*"));
    expect(comodines, `estas reescrituras se tragan el 404: ${comodines}`).toEqual([]);
  });
});

describe("rutaDe", () => {
  it("la portada es «/»", () => {
    expect(rutaDe(PANTALLA_POR_DEFECTO)).toBe("/");
  });

  it("devuelve el camino de cada pantalla", () => {
    expect(rutaDe("standings")).toBe("/standings");
    expect(rutaDe("map")).toBe("/map");
  });

  it("«feed» se publica como /news, que es la palabra que ve el usuario", () => {
    expect(rutaDe("feed")).toBe("/news");
  });

  it("una pantalla desconocida cae en la portada en vez de romper", () => {
    expect(rutaDe("no-existe")).toBe("/");
  });

  it("no hay dos pantallas compartiendo camino", () => {
    const caminos = Object.values(RUTAS);
    expect(new Set(caminos).size).toBe(caminos.length);
  });
});

describe("pantallaDe", () => {
  it("resuelve la portada", () => {
    expect(pantallaDe("/")).toBe(PANTALLA_POR_DEFECTO);
  });

  it("resuelve cada sección", () => {
    for (const [id, camino] of Object.entries(RUTAS)) {
      expect(pantallaDe(camino), `${camino} debería dar ${id}`).toBe(id);
    }
  });

  it("la barra final no cambia la pantalla", () => {
    expect(pantallaDe("/map/")).toBe("map");
    expect(pantallaDe("/standings//")).toBe("standings");
  });

  it("una dirección que no es de la app devuelve null, para que dé 404", () => {
    expect(pantallaDe("/loquesea")).toBe(null);
    expect(pantallaDe("/privacidad.html")).toBe(null);
  });

  it("sigue entendiendo los enlaces antiguos «?screen=»", () => {
    // Se repartieron al compartir circuitos antes de que hubiera rutas.
    expect(pantallaDe("/", "?screen=map&circuit=spa")).toBe("map");
    expect(pantallaDe("/", "?screen=tv")).toBe("tv");
  });

  it("un ?screen= inventado se ignora y queda la portada", () => {
    // No puede dar null: la dirección sigue siendo «/», que es el calendario.
    // Lo que se comprueba es que el valor inventado no elija pantalla.
    expect(pantallaDe("/", "?screen=../admin")).toBe(PANTALLA_POR_DEFECTO);
    expect(pantallaDe("/", "?screen=")).toBe(PANTALLA_POR_DEFECTO);
    expect(pantallaDe("/", "?screen=__proto__")).toBe(PANTALLA_POR_DEFECTO);
  });
});

describe("el sitemap lista las secciones", () => {
  it("CAMINOS excluye la portada, que el sitemap añade aparte", () => {
    expect(CAMINOS).not.toContain("/");
    expect(CAMINOS.length).toBe(Object.keys(RUTAS).length - 1);
  });
});
