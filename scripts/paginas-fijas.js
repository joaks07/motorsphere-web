// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/paginas-fijas.js — una página con dirección propia
//  por piloto, equipo, circuito y campeonato
//
//  POR QUÉ: la app es una sola página. Un buscador veía doce direcciones para
//  miles de fichas, así que nadie podía llegar a la de un piloto desde Google.
//
//  QUÉ ENTRA Y QUÉ NO: solo fichas con contenido de sobra. Publicar los 3.400
//  pilotos del índice serían miles de páginas con una línea de tabla, que es
//  lo que Google y AdSense tratan como contenido de poco valor. El corte está
//  en merecePagina() y en equipos().
//
//  DE DÓNDE SALE EL TEXTO: de las tablas (clasificaciones archivadas, palmarés,
//  fichas de circuito) y de data/presentaciones.js. NO de las biografías de
//  driverProfiles.js ni de teamProfiles.js: están escritas a mano y lo que no
//  tiene tabla no se ha podido contrastar.
//
//  Este módulo solo construye los datos y el HTML; quien los escribe en dist/
//  es prerenderContent.js. Cada página se emite como «ruta/index.html», que
//  Vercel sirve en /ruta sin tocar vercel.json.
// ════════════════════════════════════════════════════════════════════════════
import { SITIO, CONTACTO_ACTIVO } from "../src/config/sitio.js";
import { TEMPORADA } from "../src/config/temporada.js";
import { STANDINGS_DATA, CHAMPIONS_HISTORY } from "../src/data/standings.js";
import { SERIES_KEY } from "../src/data/seriesKeys.js";
import { temporadaDeDatos } from "../src/data/temporadaDeDatos.js";
import { TRAYECTORIAS } from "../src/data/trayectorias.auto.js";
import { SEARCH_DATA } from "../src/data/searchData.js";
import { FICHAS_HISTORICAS } from "../src/data/fichasHistoricas.auto.js";
import { titulosDe, nombreDeSerie } from "../src/data/titulos.js";
import { claveNombre, enLista as lista, palabrasNombre, mismaPersona } from "../src/data/nombres.js";
import { mismoEquipo } from "../src/data/equiposAlDia.js";
import { CIRCUITS, CATEGORIES } from "../src/data/circuits.js";
import { FICHAS_CIRCUITOS } from "../src/data/fichasCircuitos.js";
import { UPCOMING_RACES, normRaceSeries } from "../src/data/calendar.js";
import { PRESENTACIONES } from "../src/data/presentaciones.js";
import { SOBRE, CONTACTO } from "../src/data/sobre.js";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rico = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
export const slug = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss").replace(/æ/g, "ae")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const num = (n) => (n == null ? n : String(n).replace(".", ","));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const enlace = (ruta, texto) => `<a href="${ruta}">${esc(texto)}</a>`;
const fechaLarga = (v) => new Date(v).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const tabla = (cabecera, filas) => `<div class="t"><table><thead><tr>${cabecera.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>`
  + `<tbody>${filas.map((f) => `<tr>${f.map((c) => `<td>${c ?? "—"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

// ── Pilotos ──────────────────────────────────────────────────────────────────

/** Con esto hay página: cinco temporadas comprobadas, o tres y algún título. */
export const merecePagina = (temporadas, titulos) => temporadas >= 5 || (temporadas >= 3 && titulos > 0);

function pilotos() {
  // El índice puede tener a la misma persona escrita de dos formas.
  const porPalabra = new Map();
  const grupos = [];
  for (const { n, t, b } of Object.values(TRAYECTORIAS)) {
    const palabras = palabrasNombre(n);
    const cerca = new Set(palabras.flatMap((p) => [...(porPalabra.get(p) || [])]));
    let g = [...cerca].find((x) => x.nombres.some((m) => mismaPersona(m, n)));
    if (!g) { g = { nombres: [], bandera: b, filas: [] }; grupos.push(g); }
    g.nombres.push(n);
    g.filas.push(...t);
    for (const p of palabras) (porPalabra.get(p) || porPalabra.set(p, new Set()).get(p)).add(g);
  }

  const codigo = new Map();
  for (const d of [...FICHAS_HISTORICAS, ...SEARCH_DATA]) if (d.type === "piloto" && d.code) codigo.set(claveNombre(d.name), d);

  const usados = new Set();
  return grupos.flatMap((g) => {
    const vistas = new Set();
    const filas = g.filas.filter((f) => { const id = `${f[0]}|${f[1]}`; return !vistas.has(id) && vistas.add(id); })
      .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    const temporadas = new Set(filas.map((f) => f[0])).size;
    if (temporadas < 3) return [];   // titulosDe es caro y con dos no hay página de ninguna forma
    const titulos = titulosDe(g.nombres, filas);
    const nTitulos = titulos.reduce((n, t) => n + t.anios.length, 0);
    if (!merecePagina(temporadas, nTitulos)) return [];
    const ficha = g.nombres.map((n) => codigo.get(claveNombre(n))).find(Boolean);
    const nombre = ficha?.name || g.nombres[0];
    const s = slug(nombre);
    if (!s || usados.has(s)) return [];
    usados.add(s);
    return [{ nombre, nombres: g.nombres, slug: s, ruta: `/pilotos/${s}`, bandera: ficha?.flag || g.bandera, filas, titulos, nTitulos, ficha }];
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// ── Equipos ──────────────────────────────────────────────────────────────────

/** Los equipos de la última tabla de cada serie con tres o más años en el archivo. */
function equipos(todos) {
  const salida = new Map();
  const porSerie = new Map();
  for (const p of todos) for (const f of p.filas) if (f[5]) (porSerie.get(f[1]) || porSerie.set(f[1], []).get(f[1])).push({ f, p });
  for (const [clave, d] of Object.entries(STANDINGS_DATA)) {
    for (const eq of d.teams || []) {
      if (!eq.name || eq.name.includes(" / ")) continue;
      const filas = (porSerie.get(clave) || []).filter((x) => mismoEquipo(x.f[5], eq.name));
      if (new Set(filas.map((x) => x.f[0])).size < 3 || filas.length < 5) continue;
      const s = slug(eq.name);
      const e = salida.get(s) || { nombre: eq.name, slug: s, ruta: `/equipos/${s}`, series: [] };
      e.series.push({ clave, anio: temporadaDeDatos(d), tabla: eq, filas });
      salida.set(s, e);
    }
  }
  return [...salida.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// ── El conjunto ──────────────────────────────────────────────────────────────

/** @returns {Array<{ ruta:string, titulo:string, descripcion:string, migas:Array<[string,string]>, cuerpo:string }>} */
let _hechas = null;
/** Las de hoy, calculadas una sola vez: el build las pide para las páginas y para la portada. */
export const paginasFijas = () => (_hechas ??= construir());

export function construir(ahora = Date.now()) {
  const P = pilotos();
  const E = equipos(P);
  const paginas = [];
  const series = Object.keys(STANDINGS_DATA).filter((k) => STANDINGS_DATA[k].drivers?.length || STANDINGS_DATA[k].teams?.length);

  const porNombre = new Map(P.flatMap((p) => [p.nombre, ...p.nombres].map((n) => [claveNombre(n), p])));
  const aPiloto = (texto) => (texto || "").split(" / ").map((n) => {
    const p = porNombre.get(claveNombre(n));
    return p ? enlace(p.ruta, n) : esc(n);
  }).join(" / ");
  const yaBuscados = new Map();
  const equipoDe = (clave, nombre) => {
    const id = `${clave}|${nombre}`;
    if (!yaBuscados.has(id)) yaBuscados.set(id, E.find((e) => e.series.some((s) => s.clave === clave) && mismoEquipo(e.nombre, nombre)));
    return yaBuscados.get(id);
  };
  const aEquipo = (clave, nombre) => {
    if (!nombre) return "—";
    const e = equipoDe(clave, nombre);
    return e ? enlace(e.ruta, nombre) : esc(nombre);
  };
  const aSerie = (clave, texto = nombreDeSerie(clave)) => (series.includes(clave) ? enlace(`/campeonatos/${slug(clave)}`, texto) : esc(texto));

  // ── Pilotos
  for (const p of P) {
    const ultima = p.filas.at(-1);
    const primera = p.filas[0];
    const anios = new Set(p.filas.map((f) => f[0])).size;
    const victorias = p.filas.reduce((n, f) => n + (f[4] || 0), 0);
    const mejor = [...p.filas].sort((a, b) => a[2] - b[2] || b[0] - a[0])[0];
    const claves = [...new Set(p.filas.map((f) => f[1]))];
    const frases = [
      `${p.nombre} aparece en las clasificaciones de Motorsphere desde ${primera[0]}${anios > 1 ? ` y suma ${anios} temporadas con resultados` : ""}, en ${lista(claves.map((k) => nombreDeSerie(k)))}.`,
      ultima[2] === 1
        ? `En ${ultima[0]} ganó el campeonato de ${nombreDeSerie(ultima[1])}${ultima[5] ? ` con ${ultima[5]}` : ""}${ultima[3] != null ? `, con ${num(ultima[3])} puntos` : ""}.`
        : `Su última temporada en nuestras tablas es la de ${ultima[0]}: ${ultima[2]}.º en ${nombreDeSerie(ultima[1])}${ultima[5] ? ` con ${ultima[5]}` : ""}${ultima[3] != null ? `, con ${num(ultima[3])} puntos` : ""}.`,
      p.nTitulos === 0 && mejor !== ultima ? `Su mejor resultado final es un ${mejor[2]}.º puesto en ${nombreDeSerie(mejor[1])}, en ${mejor[0]}.` : "",
      victorias ? `En esas temporadas ha ganado ${plural(victorias, "carrera", "carreras")}.` : "",
    ].filter(Boolean);
    const titulos = p.titulos.length
      ? `<h2>Títulos</h2><ul>${p.titulos.map((t) => `<li><strong>${aSerie(t.clave, t.serie)}</strong>: ${t.anios.join(", ")}</li>`).join("")}</ul>` : "";
    const rivales = P.filter((x) => x !== p && x.filas.some((f) => f[0] === ultima[0] && f[1] === ultima[1] && Math.abs(f[2] - ultima[2]) <= 3))
      .slice(0, 6);
    paginas.push({
      ruta: p.ruta, titulo: `${p.nombre}: trayectoria, títulos y resultados`,
      descripcion: frases.slice(0, 2).join(" ").slice(0, 300),
      migas: [["Pilotos", "/pilotos"], [p.nombre, p.ruta]],
      cuerpo: `<h1>${esc(p.bandera || "")} ${esc(p.nombre)}</h1><p>${esc(frases.join(" "))}</p>${titulos}
<h2>Temporada a temporada</h2>${tabla(["Año", "Campeonato", "Equipo", "Puesto", "Puntos", "Victorias"],
    [...p.filas].reverse().map((f) => [f[0], aSerie(f[1]), aEquipo(f[1], f[5]), f[2] === 1 ? "1.º 🏆" : `${f[2]}.º`, num(f[3]), f[4]]))}
${rivales.length ? `<h2>Cerca en la tabla</h2><p>Acabaron a su altura en ${aSerie(ultima[1])} ${ultima[0]}: ${lista(rivales.map((r) => enlace(r.ruta, r.nombre)))}.</p>` : ""}
${p.ficha ? `<p>${enlace(`/explore?piloto=${encodeURIComponent(p.ficha.code)}`, "Abrir su ficha en la app")}</p>` : ""}`,
    });
  }

  // ── Equipos
  for (const e of E) {
    const bloques = e.series.map(({ clave, anio, tabla: fila, filas }) => {
      const porAnio = [...new Set(filas.map((x) => x.f[0]))].sort((a, b) => b - a);
      const campeones = filas.filter((x) => x.f[2] === 1);
      const texto = [
        `En ${nombreDeSerie(clave)} ${anio} acabó ${fila.pos}.º entre los equipos${fila.pts != null ? `, con ${num(fila.pts)} puntos` : ""}${fila.wins ? ` y ${plural(fila.wins, "victoria", "victorias")}` : ""}.`,
        `Lo encontramos en ${porAnio.length} temporadas del archivo, desde ${porAnio.at(-1)}.`,
        campeones.length ? `Con sus colores ganaron el título de pilotos ${lista(campeones.map((x) => `${x.p.nombre} (${x.f[0]})`))}.` : "",
      ].filter(Boolean).join(" ");
      return { texto, html: `<h2>${aSerie(clave)}</h2><p>${esc(texto)}</p>${tabla(["Año", "Pilotos y puesto final"],
        porAnio.map((y) => [y, filas.filter((x) => x.f[0] === y).sort((a, b) => a.f[2] - b.f[2]).map((x) => `${enlace(x.p.ruta, x.p.nombre)} (${x.f[2]}.º)`).join(", ")]))}` };
    });
    paginas.push({
      ruta: e.ruta, titulo: `${e.nombre}: pilotos y resultados`,
      descripcion: `${e.nombre}. ${bloques[0].texto}`.slice(0, 300),
      migas: [["Equipos", "/equipos"], [e.nombre, e.ruta]],
      cuerpo: `<h1>${esc(e.nombre)}</h1>${bloques.map((b) => b.html).join("")}
<p class="n">Solo se listan los pilotos con página propia; en cada temporada pudo haber más.</p>`,
    });
  }

  // ── Circuitos
  const circuitos = CIRCUITS.map((c) => ({ ...c, ruta: `/circuitos/${slug(c.id)}` })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  for (const c of circuitos) {
    const f = FICHAS_CIRCUITOS[c.id] || {};
    const cats = (c.categories || []).map((k) => (SERIES_KEY[k] ? aSerie(SERIES_KEY[k], CATEGORIES[k]?.label || k) : esc(CATEGORIES[k]?.label || k)));
    const datos = [
      ["Lugar", esc([c.city, c.country].filter(Boolean).join(", "))],
      c.length && ["Longitud", esc(num(c.length))],
      f.apertura && ["Inaugurado", esc(/^\d{4}-\d\d-\d\d$/.test(f.apertura) ? fechaLarga(f.apertura) : f.apertura)],
      f.record && ["Récord de vuelta", esc(f.record)],
      c.tags?.length && ["Tipo", esc(c.tags.join(", "))],
      cats.length && ["Campeonatos", cats.join(", ")],
    ].filter(Boolean);
    const citas = (f.carreras || []).filter((x) => new Date(x.fecha).getTime() > ahora).slice(0, 12);
    const vecinos = circuitos.filter((x) => x !== c && x.countryIso && x.countryIso === c.countryIso).slice(0, 8);
    paginas.push({
      ruta: c.ruta, titulo: `${c.name}: trazado, longitud y récord`,
      descripcion: `${c.name}, ${[c.city, c.country].filter(Boolean).join(", ")}. ${c.desc || "Datos del circuito, trazados y campeonatos que lo visitan."}`.slice(0, 300),
      migas: [["Circuitos", "/circuitos"], [c.name, c.ruta]],
      cuerpo: `<h1>${esc(c.name)}</h1>${c.desc ? `<p>${esc(c.desc)}</p>` : ""}
<h2>Datos</h2><dl>${datos.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
${f.variantes?.length ? `<h2>Trazados</h2>${tabla(["Trazado", "Longitud", "Curvas", "Desde"], f.variantes.map((v) => [esc(v.nombre), v.km ? `${String(v.km).replace(".", ",")} km` : null, v.curvas, v.desde]))}` : ""}
${citas.length ? `<h2>Próximas carreras</h2><ul>${citas.map((x) => `<li>${fechaLarga(x.fecha)} — ${aSerie(x.serie)}</li>`).join("")}</ul>` : ""}
${vecinos.length ? `<h2>Otros circuitos en ${esc(c.country)}</h2><p>${lista(vecinos.map((x) => enlace(x.ruta, x.name)))}.</p>` : ""}
<p>${enlace(`/map?circuit=${encodeURIComponent(c.id)}`, "Verlo en el mapa de la app")}</p>`,
    });
  }

  // ── Campeonatos
  const nombreSerie = (k) => STANDINGS_DATA[k].name || nombreDeSerie(k);
  for (const k of series) {
    const d = STANDINGS_DATA[k];
    const anio = temporadaDeDatos(d);
    const cerrada = d.done >= d.rounds;
    // En resistencia el primer puesto es de la tripulación entera.
    const primeros = (d.drivers || []).filter((x) => x.pos === 1);
    const lider = primeros[0], varios = primeros.length > 1;
    const palmares = CHAMPIONS_HISTORY[k] || [];
    const carreras = UPCOMING_RACES.filter((r) => SERIES_KEY[normRaceSeries(r.series)] === k && r.ts > ahora).sort((a, b) => a.ts - b.ts);
    const resumen = lider
      ? `${cerrada ? `La temporada ${anio} la ${varios ? "ganaron" : "ganó"}` : `Tras ${d.done} de ${d.rounds} rondas de ${anio}, ${varios ? "lideran" : "lidera"}`} ${lista(primeros.map((x) => x.name))}${lider.team ? ` (${lider.team})` : ""}${lider.pts != null ? ` con ${num(lider.pts)} puntos` : ""}.` : "";
    paginas.push({
      ruta: `/campeonatos/${slug(k)}`, titulo: `${nombreSerie(k)}: clasificación ${anio}, calendario ${TEMPORADA} y campeones`,
      descripcion: `${resumen} ${PRESENTACIONES[k] || ""}`.trim().slice(0, 300),
      migas: [["Campeonatos", "/campeonatos"], [nombreSerie(k), `/campeonatos/${slug(k)}`]],
      cuerpo: `<h1>${esc(nombreSerie(k))}</h1><p>${esc(PRESENTACIONES[k] || "")}</p><p>${esc(resumen)}</p>
${d.drivers?.length ? `<h2>Clasificación ${anio}${cerrada ? " (final)" : ""}</h2>${tabla(["Puesto", d.driverLabel || "Pilotos", "Equipo", "Puntos", "Victorias"],
    d.drivers.slice(0, 25).map((x) => [x.pos, aPiloto(x.name), aEquipo(k, x.team), num(x.pts), x.wins]))}` : ""}
${d.teams?.length ? `<h2>${esc(d.teamLabel || "Equipos")} ${anio}</h2>${tabla(["Puesto", "Equipo", "Puntos"], d.teams.slice(0, 15).map((x) => [x.pos, aEquipo(k, x.name), num(x.pts)]))}` : ""}
${d.scoring?.rows?.length ? `<h2>Cómo se puntúa</h2><p>${esc(d.scoring.rows.map((r) => `${r.pos}: ${r.pts}`).join(" · "))}</p>${d.scoring.note ? `<p>${esc(d.scoring.note)}</p>` : ""}` : ""}
${palmares.length ? `<h2>Campeones</h2>${tabla(["Año", "Campeón", "Equipo"], palmares.map((x) => [x.y, aPiloto(x.d), x.t ? esc(x.t) : null]))}` : ""}
${carreras.length ? `<h2>Próximas carreras</h2><ul>${carreras.slice(0, 30).map((r) => `<li>${fechaLarga(r.ts)} — ${esc(r.name)}${r.circuit && r.circuit !== r.name ? ` (${esc(r.circuit)})` : ""}</li>`).join("")}</ul>` : ""}`,
    });
  }

  // ── Índices
  const indice = (ruta, titulo, texto, xs) => paginas.push({
    ruta, titulo, descripcion: texto, migas: [[titulo, ruta]],
    cuerpo: `<h1>${esc(titulo)}</h1><p>${esc(texto)}</p>${xs}`,
  });
  const porLetra = (xs) => {
    const letras = new Map();
    for (const x of xs) {
      const l = slug(x.nombre)[0]?.toUpperCase() || "#";
      (letras.get(l) || letras.set(l, []).get(l)).push(x);
    }
    return [...letras].sort((a, b) => a[0].localeCompare(b[0]))
      .map(([l, ys]) => `<h2>${esc(l)}</h2><p class="i">${ys.map((y) => enlace(y.ruta, y.nombre)).join(" ")}</p>`).join("");
  };
  indice("/campeonatos", "Campeonatos", `Los ${series.length} campeonatos que sigue Motorsphere, con su clasificación, su sistema de puntos, sus campeones y sus próximas carreras.`,
    `<ul>${series.map((k) => `<li>${aSerie(k, nombreSerie(k))}</li>`).join("")}</ul>`);
  indice("/pilotos", "Pilotos", `${P.length} pilotos con su trayectoria temporada a temporada, sacada de las clasificaciones. En la app hay más: aquí están los que tienen suficientes temporadas comprobadas.`, porLetra(P));
  indice("/equipos", "Equipos", `${E.length} equipos con los pilotos que han corrido en ellos y dónde acabaron.`, porLetra(E));
  indice("/circuitos", "Circuitos", `${circuitos.length} circuitos de todo el mundo con sus trazados, sus datos y los campeonatos que los visitan.`,
    porLetra(circuitos.map((c) => ({ ruta: c.ruta, nombre: c.name }))));

  // ── Sobre y contacto
  const documento = (ruta, doc) => paginas.push({
    ruta, titulo: doc.titulo, descripcion: doc.descripcion, migas: [[doc.titulo, ruta]],
    cuerpo: `<h1>${esc(doc.titulo)}</h1>${doc.secciones.map((s) => `<h2>${esc(s.h)}</h2>${s.p.map((x) => `<p>${rico(x)}</p>`).join("")}`).join("")}`,
  });
  documento("/sobre", SOBRE);
  if (CONTACTO_ACTIVO) documento("/contacto", CONTACTO);
  return paginas;
}

/** Los enlaces que llevan todas las páginas y la portada. */
export const ENLACES = [
  ["/campeonatos", "Campeonatos"], ["/pilotos", "Pilotos"], ["/equipos", "Equipos"], ["/circuitos", "Circuitos"],
  ["/sobre", "Sobre Motorsphere"], ...(CONTACTO_ACTIVO ? [["/contacto", "Contacto"]] : []),
];

/** El documento HTML completo de una página. */
export function htmlDePagina(p) {
  const url = SITIO + p.ruta;
  const migas = [["Inicio", "/"], ...p.migas];
  const ld = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: migas.map(([name, ruta], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITIO + ruta })),
  };
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.titulo)} · Motorsphere</title>
<meta name="description" content="${esc(p.descripcion)}">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(p.titulo)}">
<meta property="og:description" content="${esc(p.descripcion)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${SITIO}/og-image.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="/paginas.css">
</head><body>
<header><a class="m" href="/">MOTORSPHERE</a><nav>${ENLACES.slice(0, 4).map(([r, t]) => enlace(r, t)).join("")}<a class="b" href="/">Abrir la app</a></nav></header>
<main><p class="g">${migas.map(([t, r], i) => (i === migas.length - 1 ? esc(t) : enlace(r, t))).join(" › ")}</p>
${p.cuerpo}
</main>
<footer><p>Datos elaborados a partir de Wikipedia, con licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" rel="license">CC BY-SA 4.0</a>, y revisados con las comprobaciones que explicamos en ${enlace("/sobre", "Sobre Motorsphere")}.</p>
<p>${ENLACES.slice(4).map(([r, t]) => enlace(r, t)).join(" · ")} · <a href="/privacidad.html">Privacidad</a> · <a href="/cookies.html">Cookies</a> · <a href="/terminos.html">Términos</a></p>
<p>Proyecto independiente · No asociado con FIA, Formula One, Dorna Sports, NASCAR LLC ni ninguna otra organización de motorsport.</p></footer>
</body></html>`;
}

export const CSS_PAGINAS = `body{margin:0;background:#121416;color:#e2e2e5;font:16px/1.65 system-ui,sans-serif}
header,main,footer{max-width:860px;margin:0 auto;padding:0 20px}
header{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;justify-content:space-between;padding-top:18px;padding-bottom:14px;border-bottom:1px solid #2c2f33}
a{color:#f2ca50}header a{text-decoration:none}header nav{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:14px}
.m{font-weight:800;font-style:italic;letter-spacing:.04em;color:#e2e2e5}.b{font-weight:700}
h1{font-size:30px;line-height:1.2;margin:10px 0 14px}h2{font-size:19px;margin:32px 0 10px;color:#f2ca50}h2 a{color:inherit}
.g{font-size:13px;color:#a79f8d;margin:22px 0 0}.n{font-size:13px;color:#a79f8d}
.t{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #2c2f33;vertical-align:top}th{color:#a79f8d;font-weight:600}
dl{display:grid;grid-template-columns:minmax(110px,max-content) 1fr;gap:8px 18px;margin:0}dt{color:#a79f8d}dd{margin:0}
.i a{display:inline-block;margin:0 16px 8px 0}
footer{margin-top:48px;padding-top:18px;padding-bottom:36px;border-top:1px solid #2c2f33;font-size:13px;color:#a79f8d}
`;
