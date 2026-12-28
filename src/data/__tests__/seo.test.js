// Los metadatos no se ven en la app: si alguien rompe la imagen social o el
// canonical, nadie se entera hasta que un enlace compartido sale en blanco.
// Estos tests leen index.html y los ficheros estáticos tal cual se publican.
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

const raiz = resolve(import.meta.dirname, "../../..");
const leer = (p) => readFileSync(resolve(raiz, p), "utf8");
const html = leer("index.html");

const meta = (attr, valor) => {
  const re = new RegExp(
    `<meta[^>]*${attr}=["']${valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]*>`, "i");
  const m = html.match(re);
  if (!m) return null;
  const c = m[0].match(/content=["']([^"']*)["']/i);
  return c ? c[1] : null;
};

describe("metadatos de la portada", () => {
  it("tiene título y descripción", () => {
    expect(html).toMatch(/<title>[^<]{10,70}<\/title>/);
    const d = meta("name", "description");
    expect(d, "falta la meta description").toBeTruthy();
    // Google corta alrededor de 160 caracteres.
    expect(d.length).toBeGreaterThan(70);
    expect(d.length).toBeLessThanOrEqual(200);
  });

  it("declara el idioma y el viewport", () => {
    expect(html).toMatch(/<html[^>]+lang=["']es["']/);
    expect(meta("name", "viewport")).toContain("width=device-width");
  });

  it("tiene canonical absoluto", () => {
    const m = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i);
    expect(m, "falta el canonical").toBeTruthy();
    expect(m[0]).toMatch(/href=["']https:\/\//);
  });

  it("tiene favicon", () => {
    expect(html).toMatch(/<link[^>]+rel=["']icon["']/i);
  });
});

describe("tarjeta social", () => {
  // Un SVG o una ruta relativa hacen que WhatsApp, X y LinkedIn no muestren
  // nada. Es el fallo que tenía antes y por eso se comprueba explícitamente.
  const og = meta("property", "og:image");

  it("og:image existe, es absoluta y no es un SVG", () => {
    expect(og, "falta og:image").toBeTruthy();
    expect(og.startsWith("https://"), `og:image debe ser absoluta: ${og}`).toBe(true);
    expect(og.endsWith(".svg"), "og:image no puede ser SVG").toBe(false);
    expect(og).toMatch(/\.(png|jpe?g)$/);
  });

  it("declara tipo y medidas, que es lo que acelera el primer scrapeo", () => {
    expect(meta("property", "og:image:width")).toBe("1200");
    expect(meta("property", "og:image:height")).toBe("630");
    expect(meta("property", "og:image:type")).toMatch(/image\/(png|jpeg)/);
  });

  it("trae el resto de Open Graph", () => {
    for (const p of ["og:type", "og:title", "og:description", "og:url", "og:site_name"]) {
      expect(meta("property", p), `falta ${p}`).toBeTruthy();
    }
    expect(meta("property", "og:url")).toMatch(/^https:\/\//);
  });

  it("la tarjeta de X es grande y tiene texto alternativo", () => {
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
    expect(meta("name", "twitter:image")).toMatch(/^https:\/\//);
    expect(meta("property", "og:image:alt")).toBeTruthy();
  });

  it("el PNG existe, mide 1200×630 y no pesa de más", () => {
    const ruta = resolve(raiz, "public/og-image.png");
    expect(existsSync(ruta), "falta public/og-image.png").toBe(true);
    const b = readFileSync(ruta);
    expect(b.subarray(1, 4).toString()).toBe("PNG");
    // Las medidas van en la cabecera IHDR, en los bytes 16 y 20.
    expect(b.readUInt32BE(16)).toBe(1200);
    expect(b.readUInt32BE(20)).toBe(630);
    // X rechaza por encima de 5 MB; el límite de aquí es muy inferior porque
    // una tarjeta de 93 kB ya se ve perfecta y la carga es instantánea.
    expect(statSync(ruta).size).toBeLessThan(300 * 1024);
  });
});

describe("ficheros para rastreadores", () => {
  it("robots.txt permite el rastreo y apunta al sitemap", async () => {
    // Ya no es un fichero fijo en public/: lo emite el build desde
    // config/sitio.js, para que su línea «Sitemap:» siga al dominio en vez de
    // quedarse apuntando al viejo. Se comprueba la función que lo genera.
    const { robotsTxt } = await import("../../../scripts/prerenderContent.js");
    const { SITIO } = await import("../../config/sitio.js");
    const r = robotsTxt(SITIO);
    expect(r).toMatch(/User-agent:\s*\*/i);
    expect(r, "el sitemap debe apuntar al dominio configurado").toContain(`${SITIO}/sitemap.xml`);
    expect(r, "no debe bloquear todo el sitio").not.toMatch(/^\s*Disallow:\s*\/\s*$/mi);
    expect(r, "AdSense necesita su propia regla").toMatch(/Mediapartners-Google/);
  });

  it("la página 404 existe, no se indexa y vuelve al inicio", () => {
    const p = leer("public/404.html");
    expect(p).toMatch(/<meta[^>]+name=["']robots["'][^>]*noindex/i);
    expect(p).toMatch(/href=["']\/["']/);
    expect(p).toMatch(/<title>[^<]+<\/title>/);
  });
});

describe("cabeceras de despliegue", () => {
  const vercel = JSON.parse(leer("vercel.json"));
  const todas = (vercel.headers || []).flatMap(h => h.headers || []);
  const buscar = (k) => todas.find(h => h.key.toLowerCase() === k.toLowerCase());

  it("fuerza HTTPS con HSTS de al menos un año", () => {
    const h = buscar("Strict-Transport-Security");
    expect(h, "falta Strict-Transport-Security").toBeTruthy();
    const m = h.value.match(/max-age=(\d+)/);
    expect(m).toBeTruthy();
    expect(Number(m[1])).toBeGreaterThanOrEqual(31536000);
  });

  it("trae las cabeceras de seguridad básicas", () => {
    expect(buscar("X-Content-Type-Options")?.value).toBe("nosniff");
    expect(buscar("Referrer-Policy")).toBeTruthy();
    expect(buscar("X-Frame-Options")).toBeTruthy();
    expect(buscar("Permissions-Policy")).toBeTruthy();
  });

  it("no reescribe todo a index.html, o el 404 nunca se serviría", () => {
    const pillaTodo = (vercel.rewrites || [])
      .some(r => r.destination === "/index.html" && /^\/\(\(\?!/.test(r.source || ""));
    expect(pillaTodo,
      "con un rewrite comodín Vercel devuelve 200 y la app en vez de la página 404").toBe(false);
  });

  it("cachea los assets con hash para siempre y el HTML nunca", () => {
    const assets = (vercel.headers || []).find(h => h.source.includes("/assets/"));
    expect(assets?.headers?.[0]?.value).toMatch(/immutable/);
    const index = (vercel.headers || []).find(h => h.source.includes("index.html"));
    expect(index?.headers?.[0]?.value).toMatch(/max-age=0|no-cache/);
  });
});
