// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · plugin de Vite — contenido servido en el HTML
//
//  POR QUÉ EXISTE: la app es una SPA, así que el servidor entregaba
//  literalmente `<div id="root"></div>`. Cualquier rastreador que no ejecute
//  JavaScript —incluido el de AdSense— veía una página sin nada, lo que
//  incumple la política de "anuncios en pantallas sin contenido del editor".
//
//  QUÉ HACE: genera, en tiempo de compilación, un resumen del contenido real
//  del sitio y lo mete dentro de #root. React lo sustituye al montar, así que
//  el usuario con JavaScript ve la app de siempre y quien no lo tenga (o un
//  rastreador) lee el mismo contenido que la app muestra.
//
//  Se genera a partir de los propios ficheros de datos a propósito: si se
//  escribiera a mano quedaría desfasado y pasaría a ser contenido distinto del
//  que ve el usuario, que es justo lo que las políticas llaman "cloaking".
// ════════════════════════════════════════════════════════════════════════════

// Dominio y URL base: única fuente de verdad en src/config/sitio.js.
const { SITIO, DOMINIO } = await import("../src/config/sitio.js");

// Lo que index.html lleva escrito a mano. Sirve de respaldo en `vite dev`,
// donde este plugin no se ejecuta, y en el build se sustituye por SITIO. Así
// cambiar de dominio NO obliga a repasar las once URLs del <head>.
const DOMINIO_EN_HTML = "motorsphere.vercel.app";

/**
 * Contenido de robots.txt. Exportado para que el test de SEO lo compruebe sin
 * tener que construir el proyecto entero.
 * @param {string} sitio URL base, sin barra final
 */
export function robotsTxt(sitio) {
  return `# Sin robots.txt, la reescritura de la SPA devolvía el index.html como
# text/html para esta ruta: un rastreador que lo pidiera recibía HTML en vez
# de reglas.

User-agent: *
Allow: /

# Rastreador de AdSense: necesita acceso para evaluar el contenido de la
# página donde se sirven los anuncios.
User-agent: Mediapartners-Google
Allow: /

Sitemap: ${sitio}/sitemap.xml
`;
}

const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

const fecha = (ts) => new Date(ts).toLocaleDateString("es-ES", {
  day: "2-digit", month: "long", year: "numeric", timeZone: "UTC",
});

// Los textos legales llevan **negrita** estilo Markdown.
const rico = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

/** Página HTML estática, autocontenida, para un documento legal. */
function paginaLegal(doc, ultimaRevision) {
  const secciones = doc.secciones.map(s => {
    const parrafos = (s.p || []).map(p => `<p>${rico(p)}</p>`).join("");
    const lista = s.lista?.length
      ? `<ul>${s.lista.map(x => `<li>${rico(x)}</li>`).join("")}</ul>` : "";
    return `<section><h2>${esc(s.h)}</h2>${parrafos}${lista}</section>`;
  }).join("\n");

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(doc.titulo)} · MOTORSPHERE</title>
<meta name="description" content="${esc(doc.intro)}">
<style>
 body{margin:0;background:#121416;color:#e2e2e5;font:16px/1.65 system-ui,sans-serif}
 .w{max-width:760px;margin:0 auto;padding:40px 20px}
 h1{font-size:28px;margin:0 0 6px} h2{font-size:18px;margin:30px 0 8px;color:#f2ca50}
 p,li{color:#c9c2b8} a{color:#f2ca50} ul{padding-left:20px}
 .meta{color:#8b7e60;font-size:13px;margin:0 0 28px}
 nav{margin:0 0 26px;font-size:14px} nav a{margin-right:14px}
</style></head><body><div class="w">
<nav><a href="/">← Volver a Motorsphere</a></nav>
<h1>${esc(doc.titulo)}</h1>
<p class="meta">${esc(doc.intro)} · Última revisión: ${esc(ultimaRevision)}</p>
${secciones}
<p class="meta" style="margin-top:34px">Proyecto independiente · No asociado con FIA, Formula One, Dorna Sports, NASCAR LLC ni ninguna otra organización de motorsport.</p>
</div></body></html>`;
}

export function prerenderContent() {
  return {
    name: "motorsphere-prerender-content",
    apply: "build",

    // Los textos legales viven dentro de un panel de la app, sin dirección
    // propia. AdSense (y el RGPD) piden una política de privacidad accesible,
    // así que se emite además como página estática con URL real.
    async generateBundle() {
      const { LEGAL, ULTIMA_REVISION } = await import("../src/data/legal.js");
      for (const [clave, doc] of Object.entries(LEGAL)) {
        this.emitFile({
          type: "asset",
          fileName: `${clave}.html`,
          source: paginaLegal(doc, ULTIMA_REVISION),
        });
      }

      // El sitemap se emite aquí y no como fichero fijo en public/ para que
      // liste siempre las páginas legales y las secciones que existan de
      // verdad, en vez de una lista copiada a mano que se queda vieja.
      const { CAMINOS } = await import("../src/app/rutas.js");
      // Una página por piloto, equipo, circuito y campeonato: ver paginas-fijas.js.
      const { paginasFijas, htmlDePagina, CSS_PAGINAS } = await import("./paginas-fijas.js");
      const fijas = paginasFijas();
      for (const p of fijas) {
        this.emitFile({ type: "asset", fileName: `${p.ruta.slice(1)}/index.html`, source: htmlDePagina(p) });
      }
      this.emitFile({ type: "asset", fileName: "paginas.css", source: CSS_PAGINAS });
      const hoy = new Date().toISOString().slice(0, 10);
      const urls = [
        "",                                        // la portada
        ...CAMINOS.map(p => p.replace(/^\//, "")), // una entrada por sección
        ...fijas.map(p => p.ruta.slice(1)),
        ...Object.keys(LEGAL).map(k => `${k}.html`),
      ]
        .map(u => `  <url><loc>${SITIO}/${u}</loc><lastmod>${hoy}</lastmod></url>`)
        .join("\n");
      // robots.txt se emite aquí, y no como fichero fijo en public/, por lo
      // mismo que el sitemap: su línea «Sitemap:» lleva el dominio, y escrito
      // a mano se queda apuntando al viejo el día que se cambie.
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsTxt(SITIO) });

      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`,
      });
    },

    async transformIndexHtml(html) {
      const [{ STANDINGS_DATA }, { UPCOMING_RACES }, { paginasFijas, ENLACES }, circuitos, { LEGAL }] =
        await Promise.all([
          import("../src/data/standings.js"),
          import("../src/data/calendar.js"),
          import("./paginas-fijas.js"),
          import("../src/data/circuits.js"),
          import("../src/data/legal.js"),
        ]);

      const partes = [];

      // ── Campeonatos y líder actual ─────────────────────────────────────────
      const series = Object.values(STANDINGS_DATA)
        .filter(d => d.drivers?.length)
        .map(d => {
          const l = d.drivers[0];
          // En resistencia, la tripulación entera comparte el primer puesto.
          const lideres = d.drivers.filter(x => x.pos === 1).map(x => x.name);
          return `<li><strong>${esc(d.name)}</strong> — ${esc(d.season)}, ronda ${d.done} de ${d.rounds}. ` +
            `Líder: ${esc(lideres.join(", ") || l.name)}${l.team ? ` (${esc(l.team)})` : ""}` +
            `${Number.isFinite(l.pts) ? ` con ${l.pts} puntos` : ""}. ` +
            `Última prueba disputada: ${esc(d.last)}.</li>`;
        });
      partes.push(`<section><h2>Campeonatos que seguimos (${series.length})</h2>
        <p>Clasificación de pilotos y equipos, palmarés histórico y sistema de puntuación de cada categoría.</p>
        <ul>${series.join("")}</ul></section>`);

      // ── Próximas carreras ──────────────────────────────────────────────────
      const ahora = Date.now();
      const proximas = [...UPCOMING_RACES]
        .filter(r => r.ts > ahora)
        .sort((a, b) => a.ts - b.ts)
        .slice(0, 20)
        .map(r => `<li>${fecha(r.ts)} — <strong>${esc(r.name)}</strong> (${esc(r.series)}) · ${esc(r.circuit)}</li>`);
      if (proximas.length) {
        partes.push(`<section><h2>Próximas carreras</h2>
          <p>Calendario con horarios de cada sesión del fin de semana y cuenta atrás.</p>
          <ul>${proximas.join("")}</ul></section>`);
      }

      // ── Fichas de pilotos ──────────────────────────────────────────────────
      // Los de la clasificación de F1 y MotoGP, enlazados a su página fija.
      const fijas = new Map(paginasFijas().map(p => [p.migas.at(-1)[0], p]));
      const pilotos = ["f1", "motogp"].flatMap(k => STANDINGS_DATA[k].drivers || [])
        .map(d => fijas.get(d.name)).filter(Boolean)
        .map(p => `<li><a href="${p.ruta}" style="color:#f2ca50">${esc(p.migas.at(-1)[0])}</a> — ${esc(p.descripcion)}</li>`);
      partes.push(`<section><h2>Fichas de pilotos</h2>
        <p>Trayectoria temporada a temporada, títulos y equipos. <a href="/pilotos" style="color:#f2ca50">Ver todos los pilotos</a>.</p>
        <ul>${pilotos.join("")}</ul></section>`);

      // ── Circuitos ──────────────────────────────────────────────────────────
      const CIRCUITS = circuitos.CIRCUITS || [];
      const trazados = CIRCUITS.slice(0, 40).map(c =>
        `<li><strong>${esc(c.name)}</strong>${c.country ? ` · ${esc(c.country)}` : ""}` +
        `${c.length ? ` — ${esc(c.length)}` : ""}</li>`);
      if (trazados.length) {
        partes.push(`<section><h2>Circuitos (${CIRCUITS.length})</h2>
          <p>Mapa mundial con trazado, longitud, récord de vuelta y categorías que compiten en cada uno.</p>
          <ul>${trazados.join("")}</ul></section>`);
      }

      const bloque = `<div id="ms-contenido" style="max-width:900px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;color:#e2e2e5;line-height:1.6">
  <h1 style="font-size:28px;margin:0 0 8px">MOTORSPHERE</h1>
  <p style="color:#99907c;margin:0 0 28px">Hub de motorsport: clasificaciones, calendario, fichas de pilotos y equipos, circuitos y juegos Fantasy de más de veinte campeonatos.</p>
  ${partes.join("\n")}
  <nav style="margin-top:30px;font-size:14px">${
    ENLACES.map(([r, t]) => `<a href="${r}" style="color:#f2ca50;margin-right:16px">${esc(t)}</a>`).join("")
  }</nav>
  <nav style="margin-top:30px;font-size:14px">${
    Object.entries(LEGAL).map(([k, d]) =>
      `<a href="/${k}.html" style="color:#f2ca50;margin-right:16px">${esc(d.titulo)}</a>`).join("")
  }</nav>
  <p style="color:#8b7e60;font-size:12px;margin-top:32px">Proyecto independiente · No asociado con FIA, Formula One, Dorna Sports, NASCAR LLC ni ninguna otra organización de motorsport. Los nombres de series, equipos y pilotos son marcas de sus respectivos propietarios.</p>
</div>`;

      const conContenido = html.replace('<div id="root"></div>', `<div id="root">${bloque}</div>`);

      // Y por último el dominio. index.html tiene la URL escrita once veces
      // —canonical, Open Graph, Twitter y los tres bloques JSON-LD— y ninguna
      // se ve desde la interfaz, así que un dominio viejo ahí pasa inadvertido
      // y envenena el posicionamiento y las tarjetas al compartir. Aquí se
      // reescriben todas de golpe desde config/sitio.js.
      return conContenido.replaceAll(`https://${DOMINIO_EN_HTML}`, SITIO)
                         .replaceAll(DOMINIO_EN_HTML, DOMINIO);
    },
  };
}
