// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/weekendFantasy.js — Fantasy de fin de semana
//
//  A diferencia del Fantasy de temporada (data/fantasy.js), aquí la parrilla
//  no es de una categoría: se juega con TODO lo que corre ese fin de semana.
//  Un piloto de Moto3 puede compartir equipo con uno de Porsche Supercup.
//
//  Plantilla libre: la única restricción es el presupuesto (decisión de
//  producto — no hay topes por categoría).
//
//  PRECIOS ENTRE CATEGORÍAS: los puntos de campeonato no son comparables (el
//  líder de F1 lleva 242 y el de Moto3 231, pero valen lo mismo dentro de su
//  mundo). Por eso el precio se normaliza DENTRO de cada categoría: el líder
//  de cualquier campeonato cuesta lo mismo que el líder de otro. Así elegir al
//  dominador de una categoría pequeña es una estrategia legítima y no una
//  ganga por accidente.
//
//  PARRILLA: solo se puede fichar a quien corre ese fin de semana, según la
//  lista de inscritos (data/inscritos.js). La clasificación incluye a los
//  sustitutos y a los invitados de una sola carrera, que no corren.
//
//  RESULTADOS: F1, MotoGP, Moto2, Moto3, DTM y GT World Challenge se puntúan
//  solos con los resultados oficiales en cuanto están cargados
//  (RACE_RESULTS_2026). En DTM y GT el fin de semana tiene dos carreras y cada
//  una puntúa aparte. Para el resto no hay fuente carrera a carrera, así que
//  los introduce el usuario y se guardan en el dispositivo.
//
//  CIERRE: la alineación se congela al empezar el fin de semana (el viernes a
//  las 00:00 UTC, o antes si alguna carrera es antes). El calendario solo trae
//  la hora de carrera, no la de los libres: el viernes es el cierre más
//  temprano que no deja jugar con la clasificación ya vista.
// ════════════════════════════════════════════════════════════════════════════
import { UPCOMING_RACES, normRaceSeries } from "./calendar.js";
import { STANDINGS_DATA } from "./standings.js";
import { SEARCH_DATA } from "./searchData.js";
import { RACE_RESULTS_2026, CATEGORIA_RESULTADOS } from "./raceResults.js";
import { SERIES_KEY } from "./seriesKeys.js";
import { filtroDeInscritos } from "./inscritos.js";
import { plantillaDeTemporada, ANIO_PARRILLAS } from "./parrillas.js";
import { codigoPiloto, codigoEscuderia } from "./codigosFantasy.js";
import { series as seriesColor } from "../design/tokens.js";
import { CIRCUITS } from "./circuits.js";

export const WEEKEND_RULES = {
  presupuesto: 100,
  pilotos: 5,
  equipos: 2,
};

export const WEEKEND_SCORING = {
  posicion: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], // 1º…10º
  clasificado: 2,
  abandono: -12,
  capitan: 2,
  factorEquipo: 0.6,
  // Solo donde la fuente oficial lo trae (F1 y el Mundial de motos).
  sprint: [8, 7, 6, 5, 4, 3, 2, 1],
  pole: 3,
  vueltaRapida: 2,
};

/**
 * Peso de cada categoría: ganar en MotoGP no puede valer lo mismo que ganar en
 * un monomarca nacional. Multiplica los puntos… y también el precio.
 *
 * Escalar solo los puntos rompería el juego: las categorías pequeñas costarían
 * lo mismo y rendirían menos, así que nadie las elegiría y la mezcla —que es
 * el sentido de este modo— desaparecería. Al escalar ambos, la decisión pasa a
 * ser de reparto: las grandes rinden más por plaza (y solo hay 5), las
 * pequeñas liberan presupuesto para reforzar el resto del equipo.
 *
 * Los tramos son un juicio de producto, no un dato objetivo: se agrupan por
 * nivel de competición, no por audiencia.
 */
export const PESO_POR_DEFECTO = 0.7;
export const PESOS_CATEGORIA = {
  // Campeonatos del mundo de máximo nivel
  f1: 1, motogp: 1,
  // Mundiales y grandes campeonatos nacionales
  f2: 0.85, moto2: 0.85, worldsbk: 0.85, indycar: 0.85, nascar: 0.85,
  wec: 0.85, formula_e: 0.85, imsa: 0.85, wrc: 0.85, mxgp: 0.85,
  // Categorías de acceso y series regionales fuertes
  f3: 0.7, moto3: 0.7, xfinity: 0.7, indynxt: 0.7, dtm: 0.7, gtws: 0.7,
  supergt: 0.7, supercars: 0.7, elms: 0.7, super_formula: 0.7, btcc: 0.7,
  // Monomarca, nacionales y formación
  porsche_cup: 0.55, bsb: 0.55, motoamerica: 0.55, trucks: 0.55,
  frec: 0.55, f1_academy: 0.55, rookies_cup: 0.55, asian_lms: 0.55,
};

export const pesoDe = (clave) => PESOS_CATEGORIA[clave] ?? PESO_POR_DEFECTO;

const DIA = 86400000;
const redondea = (n) => Math.round(n * 10) / 10;

/**
 * Domingo al que pertenece un evento. La ventana va de jueves a lunes para que
 * una carrera nocturna en América (domingo noche local = lunes UTC) caiga en su
 * fin de semana y no en el siguiente.
 */
export function domingoDe(ts) {
  const dow = new Date(ts).getUTCDay();          // 0 = domingo
  const desplaza = dow === 1 ? -1 : (7 - dow) % 7;
  const d = new Date(ts + desplaza * DIA);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Viernes a las 00:00 UTC del fin de semana, o la primera carrera si es antes. */
export function cierreDe(tsCarreras) {
  const primera = Math.min(...tsCarreras);
  return Math.min(primera, domingoDe(primera) - 2 * DIA);
}

/** ¿Se puede tocar todavía la alineación de este fin de semana? */
export const abierto = (weekend, ahora = Date.now()) => !!weekend && ahora < weekend.cierre;

/** Clave de STANDINGS_DATA para el nombre de serie de un evento del calendario. */
export function claveDeSerie(nombreSerie) {
  return SERIES_KEY[normRaceSeries(nombreSerie)] || null;
}

let _weekends = null;

/** Fines de semana con al menos una categoría que tenga plantilla conocida. */
export function buildWeekends() {
  if (_weekends) return _weekends;

  const porDomingo = new Map();
  for (const ev of UPCOMING_RACES) {
    const clave = claveDeSerie(ev.series);
    if (!clave || !STANDINGS_DATA[clave]?.drivers?.length) continue;
    // Solo entra lo que puntúa solo: una serie sin resultados carrera a
    // carrera (WRC, MXGP y BTCC, de momento) dejaría alineaciones sin puntos.
    if (!CATEGORIA_RESULTADOS[clave]) continue;
    const dom = domingoDe(ev.ts);
    if (!porDomingo.has(dom)) porDomingo.set(dom, []);
    porDomingo.get(dom).push({ ...ev, claveSerie: clave });
  }

  _weekends = [...porDomingo.entries()]
    .map(([domingo, eventos]) => ({
      id: new Date(domingo).toISOString().slice(0, 10),
      domingo,
      eventos: eventos.sort((a, b) => a.ts - b.ts),
      cierre: cierreDe(eventos.map(e => e.ts)),
      series: [...new Set(eventos.map(e => e.claveSerie))],
    }))
    .sort((a, b) => a.domingo - b.domingo);

  return _weekends;
}

/**
 * Los fines de semana vistos por una liga que solo juega algunas categorías:
 * con sus carreras y nada más, y sin los fines de semana en que no corre
 * ninguna. El cierre no cambia: es el del fin de semana entero, el mismo que
 * aplica el servidor.
 * @param {string[]|null} categorias  null = todas
 */
export function findesDeCategorias(weekends, categorias) {
  if (!categorias) return weekends;
  const admite = new Set(categorias);
  return weekends
    .map(w => ({ ...w, eventos: w.eventos.filter(e => admite.has(e.claveSerie)), series: w.series.filter(s => admite.has(s)) }))
    .filter(w => w.series.length);
}

/**
 * Categorías que se pueden elegir al crear una liga: las que tienen carreras
 * en el calendario. `auto` dice si sus resultados oficiales llegan solos;
 * en las demás la liga no puede puntuar todavía.
 */
export function categoriasJugables() {
  const vistas = new Set(buildWeekends().flatMap(w => w.series));
  return [...vistas]
    .map(clave => ({ clave, nombre: STANDINGS_DATA[clave]?.name || clave,
      corto: STANDINGS_DATA[clave]?.short || STANDINGS_DATA[clave]?.name || clave,
      auto: !!CATEGORIA_RESULTADOS[clave] }))
    .sort((a, b) => (b.auto - a.auto) || (pesoDe(b.clave) - pesoDe(a.clave)) || a.nombre.localeCompare(b.nombre));
}

/**
 * Fichas de todo lo que se puede tener en una liga, por su código del
 * servidor: el mercado de una liga llega como códigos y precios, y
 * esto pone nombre, categoría y color a cada uno.
 * @param {string[]} categorias
 * @returns {Map<string, object>}
 */
export function catalogoDeCategorias(categorias) {
  const fichas = new Map();
  for (const clave of categorias || []) {
    const actual = STANDINGS_DATA[clave];
    if (!actual) continue;
    // Con la parrilla de la temporada siguiente publicada, su gente también
    // puede estar en el mercado de una liga.
    const siguiente = plantillaDeTemporada(clave, actual, ANIO_PARRILLAS);
    const d = siguiente.siguiente
      ? { ...actual, drivers: [...actual.drivers || [], ...siguiente.drivers], teams: [...actual.teams || [], ...siguiente.teams] }
      : actual;
    const etiqueta = d.short || d.name || clave;
    const color = seriesColor[normalizaColor(clave)] || d.accent || "var(--c-textMuted)";
    for (const x of d.drivers || []) {
      for (const nombre of (x.name || "").split(" / ").map(s => s.trim()).filter(Boolean)) {
        const codigo = codigoPiloto(nombre);
        if (!fichas.has(codigo)) fichas.set(codigo, { codigo, tipo: "driver", nombre, equipo: x.team, bandera: x.flag,
          categoria: etiqueta, claveSerie: clave, color, posCampeonato: x.pos });
      }
    }
    for (const x of d.teams || []) {
      const codigo = codigoEscuderia(clave, x.name);
      fichas.set(codigo, { codigo, tipo: "constructor", nombre: x.name, equipo: x.name, bandera: x.flag,
        categoria: etiqueta, claveSerie: clave, color: x.color || color, posCampeonato: x.pos });
    }
  }
  return fichas;
}

/**
 * La temporada que se está jugando: la del próximo fin de semana que aún no
 * ha cerrado (en diciembre, ya la siguiente). Sin ninguno por delante, la del
 * último.
 */
export function temporadaActiva(ahora = Date.now(), weekends = buildWeekends()) {
  const w = weekends.find(x => x.cierre > ahora) || weekends[weekends.length - 1];
  return w ? new Date(w.domingo).getUTCFullYear() : new Date(ahora).getUTCFullYear();
}

/** Fin de semana más próximo que aún no ha empezado (o el último si ya pasaron). */
export function weekendActual(weekends, now = Date.now()) {
  return weekends.find(w => w.cierre > now) || weekends[weekends.length - 1] || null;
}

// ── Catálogo de participantes del fin de semana ─────────────────────────────
const idPiloto = (clave, nombre) => `d:${clave}:${nombre}`;
const idEquipo = (clave, nombre) => `t:${clave}:${nombre}`;

/**
 * Fuerza relativa (0–1) de cada integrante dentro de su propia categoría.
 *
 * Normalmente sale de los puntos, pero hay campeonatos cuya clasificación no
 * los publica (Porsche Supercup los tiene a null). Sin respaldo, todos sus
 * pilotos costarían el mínimo y ficharlos sería gratis pese a puntuar igual
 * que cualquier otro: se recurre entonces a la posición de campeonato.
 */
function fuerzas(lista) {
  const pts = lista.map(x => (Number.isFinite(x.pts) ? x.pts : 0));
  const max = Math.max(...pts, 0);
  if (max > 0) return pts.map(p => p / max);
  const n = lista.length;
  return lista.map((x, i) => {
    const pos = Number.isFinite(x.pos) ? x.pos : i + 1;
    return n > 1 ? 1 - (pos - 1) / (n - 1) : 1;
  });
}

const precio = (fuerza, base, rango, peso) => redondea((base + rango * fuerza) * peso);

/**
 * Pilotos y equipos que compiten en ese fin de semana, con precio normalizado
 * dentro de su propia categoría.
 */
export function buildEntrants(weekend, { soloInscritos = true } = {}) {
  if (!weekend) return { pilotos: [], equipos: [], porId: new Map() };

  const pilotos = [];
  const equipos = [];

  // Un fin de semana de la temporada siguiente se juega con su parrilla, si
  // ya está publicada (data/parrillas.js): quien cambió de categoría corre
  // en la nueva, no en la de la tabla en curso.
  const anio = new Date(weekend.domingo).getUTCFullYear();
  for (const clave of weekend.series) {
    const actual = STANDINGS_DATA[clave];
    if (!actual) continue;
    const plantilla = plantillaDeTemporada(clave, actual, anio);
    const d = { ...actual, drivers: plantilla.drivers, teams: plantilla.teams };
    const etiqueta = d.short || d.name || clave;
    const color = seriesColor[normalizaColor(clave)] || d.accent || "var(--c-textMuted)";
    const peso = pesoDe(clave);

    // El precio se calcula con toda la clasificación —la fuerza de cada uno no
    // cambia porque otro no corra—, pero solo entran los inscritos. Si el
    // filtro dejara fuera a media parrilla, el dato está mal y no se aplica.
    const fuerzaPiloto = fuerzas(d.drivers);
    // Los inscritos por ronda son de la temporada en curso: con la parrilla
    // de la siguiente ya se sabe quién corre.
    const corre = soloInscritos && !plantilla.siguiente ? filtroDeInscritos(clave) : null;
    const usaFiltro = corre && d.drivers.filter(x => corre(x.name)).length >= d.drivers.length / 2;
    d.drivers.forEach((x, i) => {
      if (usaFiltro && !corre(x.name)) return;
      pilotos.push({
        id: idPiloto(clave, x.name),
        codigo: codigoPiloto(x.name),
        tipo: "driver",
        nombre: x.name,
        equipo: x.team,
        bandera: x.flag,
        categoria: etiqueta,
        claveSerie: clave,
        color,
        peso,
        posCampeonato: x.pos,
        precio: precio(fuerzaPiloto[i], 4, 22, peso),
      });
    });

    const fuerzaEquipo = fuerzas(d.teams || []);
    (d.teams || []).forEach((x, i) => {
      equipos.push({
        id: idEquipo(clave, x.name),
        codigo: codigoEscuderia(clave, x.name),
        tipo: "constructor",
        nombre: x.name,
        equipo: x.name,
        bandera: x.flag,
        categoria: etiqueta,
        claveSerie: clave,
        color: x.color || color,
        peso,
        posCampeonato: x.pos,
        precio: precio(fuerzaEquipo[i], 6, 18, peso),
      });
    });
  }

  const porId = new Map([...pilotos, ...equipos].map(a => [a.id, a]));
  return { pilotos, equipos, porId };
}

// La paleta de tokens usa las claves de serie de la interfaz (F1, MotoGP…),
// no las de STANDINGS_DATA (f1, motogp…). Este puente evita duplicar colores.
const COLOR_POR_CLAVE = Object.fromEntries(
  Object.entries(SERIES_KEY).map(([ui, k]) => [k, ui])
);
function normalizaColor(clave) { return COLOR_POR_CLAVE[clave] || clave; }

// ── Validación ──────────────────────────────────────────────────────────────
export function validarAlineacion(lineup, entrants) {
  const errores = [];
  const pilotos = (lineup.pilotos || []).filter(Boolean);
  const equipos = (lineup.equipos || []).filter(Boolean);
  const ids = [...pilotos, ...equipos];

  let gastado = 0;
  for (const id of ids) {
    const a = entrants.porId.get(id);
    if (!a) { errores.push({ msg: "hay un elegido que ya no corre este fin de semana" }); continue; }
    gastado = redondea(gastado + a.precio);
  }

  if (new Set(ids).size !== ids.length) errores.push({ msg: "hay un elegido repetido" });
  // Un piloto que corre en dos categorías el mismo fin de semana sale dos
  // veces en la lista, pero es una sola persona: no puede ocupar dos plazas.
  const personas = pilotos.map(id => entrants.porId.get(id)?.codigo).filter(Boolean);
  if (new Set(personas).size !== personas.length) errores.push({ msg: "el mismo piloto está dos veces" });
  if (pilotos.length < WEEKEND_RULES.pilotos) errores.push({ msg: `faltan ${WEEKEND_RULES.pilotos - pilotos.length} pilotos` });
  if (equipos.length < WEEKEND_RULES.equipos) errores.push({ msg: `faltan ${WEEKEND_RULES.equipos - equipos.length} equipos` });
  if (gastado > WEEKEND_RULES.presupuesto) {
    errores.push({ msg: `presupuesto excedido en ${redondea(gastado - WEEKEND_RULES.presupuesto)} cr` });
  }
  if (pilotos.length === WEEKEND_RULES.pilotos && !pilotos.includes(lineup.capitan)) {
    errores.push({ msg: "falta elegir capitán" });
  }

  return {
    ok: errores.length === 0,
    errores,
    gastado,
    restante: redondea(WEEKEND_RULES.presupuesto - gastado),
  };
}

// ── Ida y vuelta con el servidor ────────────────────────────────────────────
/** Lo que se manda a guardar_alineacion() para la modalidad Global. */
export function alineacionGlobalParaServidor(lineup, entrants) {
  const cod = (id) => entrants.porId.get(id)?.codigo;
  const pilotos = (lineup.pilotos || []).map(cod), escuderias = (lineup.equipos || []).map(cod);
  const capitan = cod(lineup.capitan);
  if ([...pilotos, ...escuderias, capitan].some(c => !c)) return null;
  return { pilotos, escuderias, capitan };
}

/** La alineación de la app a partir de los códigos guardados en el servidor. */
export function alineacionGlobalDesdeCodigos({ pilotos = [], escuderias = [], capitan }, entrants) {
  const busca = (lista, codigo) => lista.find(a => a.codigo === codigo)?.id;
  const ids = pilotos.map(c => busca(entrants.pilotos, c)).filter(Boolean);
  return {
    pilotos: ids,
    equipos: escuderias.map(c => busca(entrants.equipos, c)).filter(Boolean),
    capitan: busca(entrants.pilotos.filter(a => ids.includes(a.id)), capitan) ?? null,
  };
}

// ── Resultados oficiales ────────────────────────────────────────────────────
const sinTildes = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DNF = 99;

/** Una carrera oficial: top 10, abandonos y el puesto de cada uno. */
function carreraOficial(datos, i, nombres) {
  const filas = Object.entries(datos.drivers)
    .map(([code, pos]) => ({ nombre: nombres.get(code), pos: pos[i], code }))
    .filter(f => f.nombre && f.pos != null);
  if (!filas.length) return null;
  // Sprint, pole y vuelta rápida, si la fuente los trae.
  const extras = {};
  const sprint = filas.map(f => [f.nombre, datos.sprint?.[f.code]?.[i]]).filter(([, p]) => p && p !== DNF);
  if (sprint.length) extras.sprint = Object.fromEntries(sprint);
  const marcados = (m) => filas.filter(f => datos[m]?.[f.code]?.[i]).map(f => f.nombre);
  if (marcados("pole").length) extras.pole = marcados("pole");
  if (marcados("vuelta").length) extras.vuelta = marcados("vuelta");
  // El puesto va aparte del orden: en GT los pilotos de un mismo coche
  // comparten posición, y un hueco (alguien sin ficha) no debe adelantar a
  // nadie. Por eso el top 10 es «puesto ≤ 10», no «los diez primeros nombres».
  const llegados = filas.filter(f => f.pos !== DNF && f.pos <= 10).sort((a, b) => a.pos - b.pos);
  // Resistencia (WEC, IMSA): cada uno puntúa por su puesto en su clase, pero
  // el orden de llegada —y el podio de la porra— es el de la principal. Las
  // demás clases van aparte, en `porClase`.
  const porClase = {};
  for (const f of llegados) {
    const clase = datos.clases?.[f.code];
    if (clase) (porClase[clase] ||= []).push(f.nombre);
  }
  return {
    orden: llegados.filter(f => !datos.clases?.[f.code]).map(f => f.nombre),
    dnf: filas.filter(f => f.pos === DNF).map(f => f.nombre),
    posiciones: Object.fromEntries(llegados.map(f => [f.nombre, f.pos])),
    ...(Object.keys(porClase).length ? { porClase } : {}),
    ...extras,
  };
}

/**
 * Resultados de las carreras del fin de semana que ya tienen resultado oficial,
 * en el mismo formato que los que introduce el usuario. La ronda se reconoce
 * por el nombre del GP dentro del nombre del evento («GP Las Vegas» → «Las
 * Vegas»), y los pilotos se traducen de su código al nombre de la clasificación.
 *
 * El calendario trae un evento por fin de semana, pero en DTM y GT hay dos
 * carreras: son las rondas seguidas con el mismo `gp`. Entonces el resultado
 * lleva `carreras`, una por carrera, y ningún `orden` propio.
 */
// ── Ronda por país ──────────────────────────────────────────────────────────
// Algunas series nombran la ronda por el país («Netherlands»), no por el
// circuito del calendario («WorldSBK Donington Park»). Se casa por el país
// del circuito y, si hay dos rondas en el mismo país, por orden.
let _iso = null;
function isoDeNombre(nombre) {
  if (!_iso) {
    _iso = new Map([["czech republic", "CZ"], ["great britain", "GB"], ["usa", "US"], ["the netherlands", "NL"], ["turkey", "TR"]]);
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const n = dn.of(code);
        if (n && n !== code) _iso.set(n.toLowerCase(), code);
      }
    } catch { /* sin Intl.DisplayNames: solo los alias */ }
  }
  return _iso.get((nombre || "").toLowerCase().trim()) || null;
}
function paisDelCircuito(circuito) {
  const c = sinTildes(circuito || "");
  if (!c) return null;
  return CIRCUITS.find(x => c.includes(sinTildes(x.name)) || sinTildes(x.name).includes(c))?.countryIso || null;
}

/**
 * Dos carreras son del mismo fin de semana si comparten nombre y clave de
 * ronda («SHA1» y «SHA2»). Solo el nombre no basta: Sanya y Shanghái podían
 * llamarse las dos «China» y se juntaban en un fin de semana de tres carreras.
 */
const baseDeClave = (k) => String(k || "").replace(/\d+$/, "");
const mismaRonda = (a, b) => a.gp === b.gp && baseDeClave(a.key) === baseDeClave(b.key);

// El calendario abrevia «EEUU» y dice «Brasil»; los resultados, «Estados
// Unidos» y «São Paulo». También «Qatar» frente a «Catar».
const nombreDeEvento = (n) => sinTildes(n).replace(/\beeuu\b/, "estados unidos")
  .replace(/\bbrasil\b/, "brasil sao paulo").replace(/\bqatar\b/, "qatar catar");

/** Primera carrera de cada fin de semana de los resultados. */
const iniciosDeRonda = (datos) => datos.rounds.map((_, i) => i)
  .filter(i => i === 0 || !mismaRonda(datos.rounds[i - 1], datos.rounds[i]));

/**
 * Ronda cuyo nombre aparece en el del evento. Si la serie va dos veces al
 * mismo sitio (Super Formula: Fuji 1 y Fuji 2), la n-ésima por orden, y solo
 * si el calendario trae todas esas visitas: con una de menos, adivinaría.
 */
function rondaPorNombre(datos, ev, nombre) {
  const candidatas = iniciosDeRonda(datos).filter(i => datos.rounds[i].gp && nombre.includes(sinTildes(datos.rounds[i].gp)));
  if (candidatas.length <= 1) return candidatas[0] ?? -1;
  const gp = sinTildes(datos.rounds[candidatas[0]].gp);
  const anio = new Date(ev.ts).getUTCFullYear();
  const visitas = [...new Set(UPCOMING_RACES
    .filter(e => e.series === ev.series && new Date(e.ts).getUTCFullYear() === anio && nombreDeEvento(e.name).includes(gp))
    .map(e => domingoDe(e.ts)))].sort((a, b) => a - b);
  if (visitas.length !== candidatas.length) return -1;
  return candidatas[visitas.indexOf(domingoDe(ev.ts))] ?? -1;
}

/**
 * Ronda cuyo nombre es el sitio («Monza», «Baku»), en el circuito del evento
 * del calendario («Autodromo Nazionale Monza»): el calendario a veces nombra el
 * evento por el país («F2 Italia») y los resultados por la sede.
 */
function textosDeCircuito(ev) {
  const c = sinTildes(ev.circuit || "");
  if (!c) return [];
  const ficha = CIRCUITS.find(x => c.includes(sinTildes(x.name)) || sinTildes(x.name).includes(c));
  return [c, sinTildes(ficha?.name || ""), sinTildes(ficha?.city || "")].filter(Boolean);
}

// Como en rondaPorNombre: si la serie pisa dos veces el mismo circuito, la
// n-ésima visita del calendario se lleva el n-ésimo fin de semana, y solo si
// el calendario las trae todas.
function rondaPorCircuito(datos, ev) {
  const textos = textosDeCircuito(ev);
  if (!textos.length) return -1;
  const enCircuito = (gp, ts) => gp && gp.length > 3 && ts.some(t => t.includes(sinTildes(gp)));
  const candidatas = iniciosDeRonda(datos).filter(i => enCircuito(datos.rounds[i].gp, textos));
  if (candidatas.length <= 1) return candidatas[0] ?? -1;
  const gp = datos.rounds[candidatas[0]].gp;
  const anio = new Date(ev.ts).getUTCFullYear();
  const visitas = [...new Set(UPCOMING_RACES
    .filter(e => e.series === ev.series && new Date(e.ts).getUTCFullYear() === anio && enCircuito(gp, textosDeCircuito(e)))
    .map(e => domingoDe(e.ts)))].sort((a, b) => a - b);
  if (visitas.length !== candidatas.length) return -1;
  return candidatas[visitas.indexOf(domingoDe(ev.ts))] ?? -1;
}

function rondaPorPais(datos, ev) {
  const iso = paisDelCircuito(ev.circuit);
  if (!iso) return -1;
  // Primera carrera de cada fin de semana de ese país, en orden.
  const inicios = datos.rounds.map((_, i) => i)
    .filter(i => i === 0 || !mismaRonda(datos.rounds[i - 1], datos.rounds[i]))
    .filter(i => isoDeNombre(datos.rounds[i].gp) === iso);
  const anio = new Date(ev.ts).getUTCFullYear();
  const delPais = UPCOMING_RACES.filter(e => e.series === ev.series
    && new Date(e.ts).getUTCFullYear() === anio && paisDelCircuito(e.circuit) === iso);
  // Solo si el calendario trae las mismas rondas en ese país que los
  // resultados: con una de menos, el orden casaría la carrera con otra.
  if (delPais.length !== inicios.length) return -1;
  return inicios[delPais.filter(e => e.ts < ev.ts).length] ?? -1;
}

export function resultadosOficiales(weekend) {
  const salida = {};
  if (!weekend) return salida;
  const asignadas = new Set();
  for (const ev of weekend.eventos) {
    const cat = CATEGORIA_RESULTADOS[ev.claveSerie];
    const datos = cat && RACE_RESULTS_2026[cat];
    if (!datos) continue;
    // Los resultados son de una temporada: no se aplican a la carrera del
    // mismo sitio de otro año. La de invierno (Asian LMS: la 2027 es la
    // 2026–27) abarca también el año anterior.
    const temporada = datos.temporada ?? 2026;
    const anioEv = new Date(ev.ts).getUTCFullYear();
    if (anioEv !== temporada && !(datos.invierno && anioEv === temporada - 1)) continue;
    // El calendario abrevia «EEUU»; los resultados dicen «Estados Unidos».
    const nombre = nombreDeEvento(ev.name);
    // El calendario puede decir la ronda (`ronda: "SUZ2"`) cuando no trae
    // todas las visitas de la temporada a ese circuito y el orden no basta.
    let i = ev.ronda ? datos.rounds.findIndex(r => String(r.key || "").startsWith(ev.ronda)) : -1;
    if (i < 0) i = rondaPorNombre(datos, ev, nombre);
    if (i < 0) i = rondaPorCircuito(datos, ev);
    if (i < 0) i = rondaPorPais(datos, ev);
    if (i < 0) continue;
    // Una ronda, a un solo evento del fin de semana: el calendario a veces
    // trae uno por carrera («Ronda Fuji · Carrera 1» y «· Carrera 2»), y
    // darles a los dos el fin de semana entero lo puntuaría dos veces.
    if (asignadas.has(`${cat}:${i}`)) continue;
    asignadas.add(`${cat}:${i}`);
    let fin = i + 1;
    while (datos.rounds[fin]?.carrera && mismaRonda(datos.rounds[fin], datos.rounds[i])) fin++;
    const nombres = new Map(SEARCH_DATA.filter(e => e.type === "piloto" && e.cat === cat && e.code).map(e => [e.code, e.name]));
    const carreras = [];
    for (let j = i; j < fin; j++) {
      const c = carreraOficial(datos, j, nombres);
      if (c) carreras.push(datos.rounds[j].carrera ? { carrera: datos.rounds[j].carrera, ...c } : c);
    }
    if (!carreras.length) continue;
    salida[ev.key] = fin - i > 1
      // `total`: las del fin de semana, corridas o no. Con la sprint hecha y la
      // larga pendiente, la última de `carreras` no es la principal.
      ? { orden: [], dnf: [], carreras, total: fin - i, oficial: true }
      : { ...carreras[0], oficial: true };
  }
  return salida;
}

/**
 * La clase de un piloto en una serie de resistencia («LMGT3»), o null si corre
 * en la principal o la serie no tiene clases.
 */
export function claseDePiloto(claveSerie, nombre) {
  const cat = CATEGORIA_RESULTADOS[claveSerie];
  const clases = cat && RACE_RESULTS_2026[cat]?.clases;
  if (!clases) return null;
  const ficha = SEARCH_DATA.find(e => e.type === "piloto" && e.cat === cat && e.name === nombre);
  return (ficha && clases[ficha.code]) || null;
}

/** En qué clase va un nombre dentro de una carrera ("" si en la principal). */
const claseEn = (c, nombre) => Object.keys(c.porClase || {}).find(k => c.porClase[k].includes(nombre)) || "";

/** Las carreras de un resultado: varias si el evento las agrupa, si no él mismo. */
export const carrerasDe = (r) => (r?.carreras?.length ? r.carreras : r ? [r] : []);

/** Puesto de un piloto en una carrera, o null si no está en el top 10. */
export function puestoEn(carrera, nombre) {
  if (carrera.posiciones) return carrera.posiciones[nombre] ?? null;
  const i = (carrera.orden || []).indexOf(nombre);
  return i >= 0 ? i + 1 : null;
}

// ── Puntuación ──────────────────────────────────────────────────────────────
const puntosPos = (i) => WEEKEND_SCORING.posicion[i] ?? 0;

/**
 * Resultados de un fin de semana, tal y como los guarda la pantalla de
 * Resultados: { [eventKey]: { orden:[nombre…], dnf:[nombre…] } }.
 * `orden` es el top 10 en orden de llegada; quien no aparece no puntúa. Los
 * oficiales traen además `posiciones` y, si el evento tiene varias carreras,
 * `carreras`: cada una puntúa por separado.
 */
export function puntuarPiloto(asset, resultados, weekend) {
  const peso = asset.peso ?? pesoDe(asset.claveSerie);
  const detalle = [];
  let total = 0;
  for (const ev of weekend.eventos) {
    if (ev.claveSerie !== asset.claveSerie) continue;
    for (const c of carrerasDe(resultados?.[ev.key])) {
      const evento = c.carrera ? `${ev.name} · C${c.carrera}` : ev.name;
      const pos = puestoEn(c, asset.nombre);
      if (pos) {
        const p = redondea((puntosPos(pos - 1) + WEEKEND_SCORING.clasificado) * peso);
        detalle.push({ evento, concepto: `${pos}º`, pts: p });
        total += p;
      } else if ((c.dnf || []).includes(asset.nombre)) {
        const p = redondea(WEEKEND_SCORING.abandono * peso);
        detalle.push({ evento, concepto: "Abandono", pts: p });
        total += p;
      }
      const extra = (concepto, pts) => {
        const p = redondea(pts * peso);
        if (p) { detalle.push({ evento, concepto, pts: p }); total += p; }
      };
      const sprint = c.sprint?.[asset.nombre];
      if (sprint) extra(`Sprint ${sprint}º`, WEEKEND_SCORING.sprint[sprint - 1] || 0);
      if (c.pole?.includes(asset.nombre)) extra("Pole", WEEKEND_SCORING.pole);
      if (c.vuelta?.includes(asset.nombre)) extra("Vuelta rápida", WEEKEND_SCORING.vueltaRapida);
    }
  }
  return { total: redondea(total), detalle };
}

// El nombre del equipo en la ficha del piloto y en la tabla de equipos no
// siempre coincide literalmente: en NASCAR el piloto pone "JR Motorsports
// (Chevrolet)" y la tabla "JR Motorsports"; en Moto3 el piloto pone "Red Bull
// KTM Ajo" y la tabla, al ser de constructores, solo "KTM". Se compara por
// inclusión en ambos sentidos, que cubre los dos casos.
const normEquipo = (s) => (s || "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();

export function mismoEquipo(equipoPiloto, nombreEquipo) {
  const a = normEquipo(equipoPiloto), b = normEquipo(nombreEquipo);
  if (!a || !b || b.length < 3) return false;
  return a === b || a.includes(b) || b.includes(a);
}

export function puntuarEquipo(asset, resultados, weekend, entrants) {
  const suyos = entrants.pilotos.filter(p =>
    p.claveSerie === asset.claveSerie && mismoEquipo(p.equipo, asset.nombre));
  const detalle = [];
  let total = 0;
  for (const ev of weekend.eventos) {
    if (ev.claveSerie !== asset.claveSerie) continue;
    for (const c of carrerasDe(resultados?.[ev.key])) {
      // Cuenta cada COCHE una vez: en GT los dos o tres pilotos de un coche
      // comparten puesto, y sumarlos multiplicaría los puntos del equipo.
      // Y por clase: dos coches del equipo que ganan cada uno la suya son dos.
      const puestos = new Map(suyos.map(p => [`${claseEn(c, p.nombre)}:${puestoEn(c, p.nombre)}`, puestoEn(c, p.nombre)]).filter(([, pos]) => pos));
      const base = [...puestos.values()].reduce((s, pos) => s + puntosPos(pos - 1), 0);
      if (base) {
        const p = redondea(base * WEEKEND_SCORING.factorEquipo * (asset.peso ?? pesoDe(asset.claveSerie)));
        detalle.push({ evento: c.carrera ? `${ev.name} · C${c.carrera}` : ev.name, concepto: "Puntos de sus pilotos", pts: p });
        total += p;
      }
    }
  }
  return { total: redondea(total), detalle };
}

/** Puntuación completa de una alineación en un fin de semana. */
export function puntuarAlineacion(lineup, entrants, resultados, weekend) {
  if (!weekend) return null;
  const filas = [];
  for (const id of [...(lineup.pilotos || []), ...(lineup.equipos || [])].filter(Boolean)) {
    const a = entrants.porId.get(id);
    if (!a) continue;
    const s = a.tipo === "driver"
      ? puntuarPiloto(a, resultados, weekend)
      : puntuarEquipo(a, resultados, weekend, entrants);
    const esCapitan = id === lineup.capitan;
    filas.push({ asset: a, ...s, esCapitan, total: esCapitan ? redondea(s.total * WEEKEND_SCORING.capitan) : s.total });
  }
  return {
    filas,
    total: redondea(filas.reduce((s, f) => s + f.total, 0)),
    // Cuántas carreras del fin de semana tienen resultado introducido.
    conResultado: weekend.eventos.filter(e => carrerasDe(resultados?.[e.key]).some(c => c.orden?.length)).length,
    totalEventos: weekend.eventos.length,
  };
}
