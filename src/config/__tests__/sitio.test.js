// Cambiar de dominio es de esas cosas que se hacen UNA vez y mal: la URL
// estaba escrita once veces en seis ficheros y la mayoría —canonical, Open
// Graph, los bloques JSON-LD— no se ven desde la interfaz, así que una que se
// quede atrás apuntando al dominio viejo no la nota nadie hasta que el
// posicionamiento o las tarjetas al compartir van mal.
//
// Estos tests hacen dos cosas: impedir que vuelva a incrustarse, y servir de
// lista de comprobación el día que se compre el dominio.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { DOMINIO, SITIO, CONTACTO_EMAIL, RESPONSABLE } from "../sitio.js";

const raiz = resolve(import.meta.dirname, "../../..");

/** Ficheros donde el dominio PUEDE aparecer escrito, y por qué. */
const PERMITIDOS = {
  "src/config/sitio.js":           "es la fuente de verdad",
  "index.html":                    "respaldo para `vite dev`; el build lo reescribe",
  "scripts/prerenderContent.js":   "guarda el literal de index.html para sustituirlo",
  "scripts/og-image.html":         "generador de un solo uso, no entra en el build",
  "src/config/__tests__/sitio.test.js": "este test",
};

function fuentes(dir, exts, acc = []) {
  for (const n of readdirSync(dir)) {
    if (n === "node_modules" || n === "dist" || n === ".git") continue;
    const p = resolve(dir, n);
    if (statSync(p).isDirectory()) fuentes(p, exts, acc);
    else if (exts.test(n)) acc.push(p);
  }
  return acc;
}

describe("el dominio se escribe en un solo sitio", () => {
  it("ningún fichero nuevo lo lleva incrustado", () => {
    const ficheros = [
      ...fuentes(resolve(raiz, "src"), /\.(js|jsx|css)$/),
      ...fuentes(resolve(raiz, "api"), /\.js$/),
      ...fuentes(resolve(raiz, "scripts"), /\.(js|mjs|html)$/),
      resolve(raiz, "index.html"),
    ];
    const culpables = ficheros
      .filter(p => readFileSync(p, "utf8").includes(DOMINIO))
      .map(p => p.slice(raiz.length + 1).replace(/\\/g, "/"))
      .filter(rel => !(rel in PERMITIDOS));

    expect(culpables,
      `escriben el dominio a mano en vez de importarlo de config/sitio.js: ${culpables}`)
      .toEqual([]);
  });

  it("robots.txt ya no es un fichero fijo con la URL dentro", () => {
    // Se emite en el build desde SITIO. Si alguien lo devuelve a public/, su
    // línea «Sitemap:» se quedará apuntando al dominio viejo.
    expect(existsSync(resolve(raiz, "public/robots.txt")),
      "public/robots.txt ha vuelto: lo genera scripts/prerenderContent.js").toBe(false);
  });

  it("el plugin sabe qué literal sustituir en index.html", () => {
    // Si alguien cambia el dominio de index.html sin tocar el plugin, la
    // sustitución del build deja de encontrar nada y falla en silencio.
    const html = readFileSync(resolve(raiz, "index.html"), "utf8");
    const plugin = readFileSync(resolve(raiz, "scripts/prerenderContent.js"), "utf8");
    const literal = plugin.match(/DOMINIO_EN_HTML = "([^"]+)"/)?.[1];
    expect(literal, "falta DOMINIO_EN_HTML en el plugin").toBeTruthy();
    expect(html, `index.html no contiene «${literal}», la sustitución no haría nada`)
      .toContain(literal);
  });
});

describe("forma de los valores", () => {
  it("DOMINIO va sin protocolo ni barra", () => {
    expect(DOMINIO).not.toMatch(/^https?:/);
    expect(DOMINIO).not.toMatch(/\/$/);
    expect(DOMINIO).toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/);
  });

  it("SITIO lleva https y no acaba en barra", () => {
    expect(SITIO).toBe(`https://${DOMINIO}`);
    expect(SITIO).not.toMatch(/\/$/);
  });

  it("hay un correo de contacto con forma válida", () => {
    expect(CONTACTO_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i);
  });

  it("el responsable publicado no es una persona", () => {
    expect(RESPONSABLE).toBe("Motorsphere");
  });
});

describe("recordatorio del buzón pendiente", () => {
  it("el correo de contacto NO vive en vercel.app, que no puede alojarlo", () => {
    // Si algún día alguien «arregla» el desajuste derivando el correo de
    // DOMINIO, acabaría con una dirección imposible que parece funcionar.
    expect(CONTACTO_EMAIL.endsWith("@" + DOMINIO) && DOMINIO.endsWith("vercel.app"),
      "el contacto no puede estar en vercel.app: no es un dominio propio").toBe(false);
  });

  it("queda anotado en el código que el buzón aún no existe", () => {
    const src = readFileSync(resolve(raiz, "src/config/sitio.js"), "utf8");
    expect(src, "se perdió el aviso de que el buzón está pendiente")
      .toMatch(/PENDIENTE|NO EXISTE/);
  });
});
