#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/cargar-catalogo-supabase.mjs
//
//  Carga en Supabase el catálogo del Fantasy a partir de los datos de la app:
//  categorías, modalidades y sus pesos, temporadas, fines de semana con su
//  cierre, pilotos, escuderías, quién corre para quién, en qué categorías
//  compite cada piloto y los precios de cada fin de semana abierto.
//
//  Sin el catálogo, el servidor no puede comprobar nada: guardar_alineacion()
//  rechaza códigos que no conoce y cierra cada fin de semana con la hora que
//  esto le da. Hay que ejecutarlo al poner en marcha Supabase y cada semana
//  (lo hace .github/workflows/clasificaciones.yml), porque los precios y los
//  fines de semana cambian.
//
//  Necesita dos variables de entorno, que NUNCA van en el código ni en el chat:
//    SUPABASE_URL               https://xxxx.supabase.co
//    SUPABASE_SERVICE_ROLE_KEY  la clave service_role (Project Settings → API)
//
//  Uso:  node scripts/cargar-catalogo-supabase.mjs --probar   (cuenta, no escribe)
//        node scripts/cargar-catalogo-supabase.mjs            (escribe)
//  Se puede repetir: todo son upserts.
// ════════════════════════════════════════════════════════════════════════════
import { createClient } from "@supabase/supabase-js";
import { STANDINGS_DATA } from "../src/data/standings.js";
import { buildWeekends, buildEntrants, pesoDe, mismoEquipo } from "../src/data/weekendFantasy.js";
import { buildFantasyAssets } from "../src/data/fantasy.js";
import { codigoPiloto, codigoEscuderia, MODALIDADES } from "../src/data/codigosFantasy.js";
import { isoFromEmoji } from "../src/lib/flagIso.js";

const probar = process.argv.includes("--probar");
// Todas las temporadas con fines de semana en el calendario: en diciembre ya
// está la siguiente. Hasta que se cambie de temporada en las clasificaciones,
// los pilotos de la nueva son los de la anterior (provisional, pero así una
// liga de DTM puede guardar su equipo de la primera jornada).
const ANIOS = [...new Set(buildWeekends().map(w => new Date(w.domingo).getUTCFullYear()))].sort();
const ahora = Date.now();

// ── Lo que hay que cargar, sacado de los datos de la app ────────────────────
const series = Object.entries(STANDINGS_DATA)
  .filter(([k, d]) => /^[a-z0-9_]{1,30}$/.test(k) && (d.drivers?.length || d.teams?.length));
const categorias = series.map(([k, d]) => ({ codigo: k, nombre: d.name || k }));
const modalidades = Object.values(MODALIDADES);
const admite = [
  { modalidad: "f1", categoria: "f1", peso: 1 },
  ...categorias.map(c => ({ modalidad: "global", categoria: c.codigo, peso: Math.min(1, pesoDe(c.codigo)) })),
];
const temporadas = categorias.flatMap(c => ANIOS.map(anio => ({ categoria: c.codigo, anio })));
const findes = buildWeekends().map(w => ({ fecha_domingo: w.id, fecha_cierre: new Date(w.cierre).toISOString() }));

const pilotos = new Map(), escuderias = new Map();
// En qué categorías compite cada piloto: guardar_alineacion() lo usa para que
// una liga de DTM no acepte a un piloto del WEC.
const compite = new Map();
const anotaCompite = (codigo, categoria) => compite.set(`${codigo}|${categoria}`, { codigo, categoria });
for (const [k, d] of series) {
  for (const t of d.teams || []) {
    const codigo = codigoEscuderia(k, t.name);
    if (!escuderias.has(codigo)) {
      escuderias.set(codigo, { codigo, nombre: t.name, categoria: k,
        color: /^#[0-9A-Fa-f]{6}$/.test(t.color || "") ? t.color : null });
    }
  }
  for (const fila of d.drivers || []) {
    for (const nombre of (fila.name || "").split(" / ").map(s => s.trim()).filter(Boolean)) {
      const codigo = codigoPiloto(nombre);
      anotaCompite(codigo, k);
      const [primero, ...resto] = nombre.split(/\s+/);
      if (!pilotos.has(codigo)) {
        const iso = isoFromEmoji(fila.flag || "");
        pilotos.set(codigo, { codigo, nombre: primero, apellido1: resto.join(" ") || null,
          nacionalidad: iso && iso.length === 2 ? iso.toUpperCase() : null, equipos: [] });
      }
      // Quién corre para quién: la escudería de su tabla, si se reconoce.
      const equipo = (d.teams || []).find(t => mismoEquipo(fila.team, t.name));
      if (equipo) pilotos.get(codigo).equipos.push(codigoEscuderia(k, equipo.name));
    }
  }
}

// Quien solo está en la parrilla de la temporada siguiente (un novato, el que
// cambia de categoría) no sale en ninguna tabla en curso: se da de alta con
// lo que dice su fila del Fantasy.
function anotaElemento(a, categoria) {
  if (a.tipo === "constructor") {
    if (!escuderias.has(a.codigo)) {
      escuderias.set(a.codigo, { codigo: a.codigo, nombre: a.nombre, categoria,
        color: /^#[0-9A-Fa-f]{6}$/.test(a.color || "") ? a.color : null });
    }
    return;
  }
  if (pilotos.has(a.codigo)) return;
  const [primero, ...resto] = a.nombre.split(/\s+/);
  const iso = isoFromEmoji(a.bandera || "");
  pilotos.set(a.codigo, { codigo: a.codigo, nombre: primero, apellido1: resto.join(" ") || null,
    nacionalidad: iso && iso.length === 2 ? iso.toUpperCase() : null, equipos: [] });
  const equipo = codigoEscuderia(categoria, a.equipo);
  if (escuderias.has(equipo)) pilotos.get(a.codigo).equipos.push(equipo);
}

// Precios: los de cada fin de semana todavía abierto, en cada modalidad.
const precios = [];
const f1 = buildFantasyAssets(ahora);
f1.jornadas.forEach((j, i) => {
  if (!j.finde || j.cierre <= ahora) return;
  for (const a of f1.constructors) anotaElemento(a, "f1");
  for (const a of f1.drivers) { anotaElemento(a, "f1"); anotaCompite(a.codigo, "f1"); }
  for (const a of [...f1.drivers, ...f1.constructors]) precios.push({ codigo: a.codigo, finde: j.finde, modalidad: "f1", precio: a.precios[i] });
});
for (const w of buildWeekends().filter(x => x.cierre > ahora)) {
  const e = buildEntrants(w);
  const vistos = new Set();
  for (const a of [...e.equipos, ...e.pilotos]) {
    if (vistos.has(a.codigo)) continue;   // misma persona en dos categorías
    vistos.add(a.codigo);
    anotaElemento(a, a.claveSerie);
    if (a.tipo === "driver") anotaCompite(a.codigo, a.claveSerie);
    precios.push({ codigo: a.codigo, finde: w.id, modalidad: "global", precio: Math.max(0.1, a.precio) });
  }
}

console.log(`Temporadas ${ANIOS.join(", ")} · categorías ${categorias.length} · fines de semana ${findes.length} · pilotos ${pilotos.size} · escuderías ${escuderias.size} · compite ${compite.size} · precios ${precios.length}`);
if (probar) process.exit(0);

// ── Escritura ───────────────────────────────────────────────────────────────
const url = process.env.SUPABASE_URL, clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !clave) {
  console.error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el entorno. Ver SUPABASE.md.");
  process.exit(1);
}
const db = createClient(url, clave, { auth: { persistSession: false } });

async function upsert(tabla, filas, onConflict) {
  for (let i = 0; i < filas.length; i += 500) {
    const { error } = await db.from(tabla).upsert(filas.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${tabla}: ${error.message}`);
  }
}
async function todas(tabla, columnas) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from(tabla).select(columnas).range(desde, desde + 999);
    if (error) throw new Error(`${tabla}: ${error.message}`);
    filas.push(...data);
    if (data.length < 1000) return filas;
  }
}

await upsert("categoria", categorias, "codigo");
await upsert("modalidad", modalidades, "codigo");
await upsert("admite", admite, "modalidad,categoria");
await upsert("temporada", temporadas, "categoria,anio");
await upsert("fin_de_semana", findes, "fecha_domingo");

await upsert("elemento", [
  ...[...pilotos.keys()].map(codigo => ({ codigo, tipo: "piloto" })),
  ...[...escuderias.keys()].map(codigo => ({ codigo, tipo: "escuderia" })),
], "codigo");
const id = new Map((await todas("elemento", "id, codigo")).map(e => [e.codigo, e.id]));
const idFinde = new Map((await todas("fin_de_semana", "id, fecha_domingo")).map(f => [f.fecha_domingo, f.id]));

await upsert("piloto", [...pilotos.values()].map(p => ({
  id_elemento: id.get(p.codigo), nombre: p.nombre, apellido1: p.apellido1, nacionalidad: p.nacionalidad,
})), "id_elemento");
await upsert("escuderia", [...escuderias.values()].map(e => ({
  id_elemento: id.get(e.codigo), nombre: e.nombre, color: e.color, categoria: e.categoria,
})), "id_elemento");

const corre = new Map();
for (const p of pilotos.values()) {
  for (const e of p.equipos) if (id.has(e)) corre.set(`${p.codigo}|${e}`, { id_piloto: id.get(p.codigo), id_escuderia: id.get(e) });
}
await upsert("corre", [...corre.values()], "id_piloto,id_escuderia");

// Solo pilotos que existen y categorías que se acaban de cargar como temporada.
const conTemporada = new Set(temporadas.map(t => t.categoria));
await upsert("compite", [...compite.values()]
  .filter(c => id.has(c.codigo) && conTemporada.has(c.categoria))
  .flatMap(c => ANIOS.map(anio => ({ id_piloto: id.get(c.codigo), categoria: c.categoria, anio }))),
  "id_piloto,categoria,anio");

await upsert("cotiza", precios
  .filter(p => id.has(p.codigo) && idFinde.has(p.finde))
  .map(p => ({ id_elemento: id.get(p.codigo), id_finde: idFinde.get(p.finde), modalidad: p.modalidad, precio: p.precio })),
  "id_elemento,id_finde,modalidad");

console.log("Catálogo cargado.");
