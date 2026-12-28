// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/trayectorias-previas.js — la carrera de un piloto,
//  sacada de las tablas de su artículo de Wikipedia
//
//  Nuestras clasificaciones empiezan en 2020. De lo anterior solo había texto
//  escrito a mano, y al contrastarlo salió mal demasiadas veces («Norris,
//  campeón de MSA Formula en 2016»: fue en 2015). El artículo de cada piloto
//  trae su carrera en tablas, y de ahí sale esto.
//
//  Dos clases de tabla:
//    · la de RESUMEN, con una columna de campeonato («Career summary», o «By
//      season» en motos, donde la columna es la cilindrada);
//    · la de RESULTADOS de un campeonato, carrera a carrera, con el puesto y
//      los puntos al final. El campeonato lo dice el título de la sección.
//  Si hay resumen de coches, manda él en los años que cubre: los resultados
//  repiten lo mismo.
//
//  Sin red: texto → datos. La descarga está en actualizar-trayectorias-previas.mjs.
// ════════════════════════════════════════════════════════════════════════════
import { tablasDeWikitexto } from "./wikitexto.js";
import { NOMBRE_SERIE } from "../src/data/carreraVerificada.js";

const COL = {
  anio: /^(season|year|temporada)s?$/i,
  serie: /^(series|championship|class|category|competition|event)$/i,
  equipo: /^(team|entrant|team name|entrant\/team|team\/entrant)s?$/i,
  moto: /^(motorcycle|bike|make|manufacturer|car|chassis|vehicle)$/i,
  puesto: /^(position|pos\.?|rank|final pos|plcd\.?|plc|place|placing|standing|final position|championship position|d\.?c\.?|w\.?d\.?c\.?|wdc|ncsc|nxsc|norpc|nboc|nbs|nbsc|ncwtc|nctc|ncts|nwwsc|nkndc|npsec|npswc|nkfsc|akfsc|nbgnc|nnsc|noapsc|asc|amsc|arsc|pos)$/i,
  puntos: /^(points|pts\.?|point|total points)$/i,
  carreras: /^(races?|starts|rounds|rallies|events|gps?|race)$/i,
  victorias: /^(wins?)$/i,
};

const texto = (c) => (c?.t || "").replace(/[†‡*§¶#^°]+/g, "").trim();
const palabras = (s) => (s || "").toLowerCase().match(/[\p{L}\d]+/gu) || [];
/** «IMSA SportsCar Championship» + «GTD»; sin repetir lo que el nombre ya dice.
 *  «A» (F3 británica) y «T» (BTCC) son la clase principal: no añaden nada. */
const conClase = (nombre, clase) => (/^[AT]$/.test(clase) || palabras(clase).every((p) => palabras(nombre).includes(p)) ? nombre : `${nombre} - ${clase}`);

/** «1st», «3rd», «12», «T5th» → número. «NC», «Ret», «N/A» → null. */
export function puestoDe(t) {
  const m = /^(?:T-?|=)?(\d{1,3})(?:st|nd|rd|th|°|º|ª)?=?(?:\s|$|\(|\/)/i.exec(`${(t || "").trim()} `);
  return m && +m[1] > 0 ? +m[1] : null;
}

const numeroDe = (t) => {
  const m = /^-?\d[\d,]*(?:\.\d+)?/.exec((t || "").trim());
  return m ? Number(m[0].replace(/,/g, "")) : null;
};

/**
 * «2014» → 2014; «2016–17» → 2017. Las temporadas a caballo se fechan por el
 * año en que acaban, igual que en el palmarés y en las tablas de la app.
 */
export function anioDe(t) {
  const m = /^(\d{4})(?:\s*[-–—/]\s*(\d{2,4}))?/.exec((t || "").trim());
  if (!m) return null;
  const a = +m[1];
  if (!m[2]) return a;
  const b = m[2].length === 4 ? +m[2] : Math.floor(a / 100) * 100 + +m[2];
  return b === a + 1 || (m[2] === "00" && a === 1999) ? a + 1 : a;
}

/** La fila que hace de cabecera y en qué columna está cada cosa. */
function columnasDe(filas) {
  for (let i = 0; i < Math.min(4, filas.length); i++) {
    const nombres = filas[i].map((c) => texto(c));
    const anio = nombres.findIndex((n) => COL.anio.test(n));
    if (anio < 0) continue;
    const busca = (re) => nombres.findIndex((n) => re.test(n));
    const ultima = (re) => nombres.findLastIndex((n) => re.test(n));
    const puntos = ultima(COL.puntos);
    // El puesto final es la última columna que lo parece: en resistencia hay
    // «Pos.» y, detrás, «Class pos.». En las series americanas la columna lleva
    // las siglas del campeonato («NKNPSEC») y va justo delante de los puntos.
    let puesto = ultima(COL.puesto);
    if (puesto < 0 && puntos > 0 && /^(?!DNF$)[A-Z]{3,7}$/.test(nombres[puntos - 1])) puesto = puntos - 1;
    const serie = busca(COL.serie);
    return { fila: i, anio, serie, clase: nombres.findIndex((n, j) => j !== serie && /^class$/i.test(n)), equipo: busca(COL.equipo), moto: busca(COL.moto),
      puesto, puntos, carreras: busca(COL.carreras), victorias: busca(COL.victorias), nombres };
  }
  return null;
}

const ES_KART = /kart/i;
// Secciones que no son un campeonato: participaciones en una carrera, récords…
const NO_ES_CAMPEONATO = /\b(24 hours|12 hours|6 hours|24h|le mans results|daytona 500|indianapolis 500|indy 500|bathurst|superprix|record|award|statistic by|by class|by circuit|head|versus|season-by-season wins|pole positions|victories|esports|simracing|sim racing|iracing|gran turismo|video game|filmography|discography|television|personal|bibliograph)\b/i;

const DE_GRAN_PREMIO = /grand prix motorcycle|motorcycle grand prix|^(fim )?motogp|^career statistics (by season|races by year)/i;

const CILINDRADA = /^\d{2,3}\s?cc$/i;

// En motocross la categoría va en la casilla del año («2012 MX2») y no hay puntos.
const DE_CROSS = /^\d{4} (MXGP|MX1|MX2|EMX\d*)$/i;

// «Superbike» a secas es el mundial, salvo dentro de la sección de otro campeonato.
const superbikeDe = (serie, donde) => (!/^superbike$/i.test(serie) ? serie
  : /motoamerica|\bama\b/i.test(donde) ? "MotoAmerica Superbike" : /british/i.test(donde) ? "British Superbike Championship" : "Superbike World Championship");

/** Nombre del campeonato en una tabla de resultados: su sección, o su primera fila. */
function campeonatoDe(tabla, cols) {
  const titulo = cols.fila > 0 ? texto(tabla.filas[0]?.find((c) => c?.t)) : "";
  const util = [titulo, tabla.titulo, ...[...tabla.secciones].reverse()]
    .map((s) => (s || "").replace(/\bcomplete\b/i, "").replace(/\b(results?|career|statistics|races|by year|by season|racing record|summary|record)\b/gi, "").replace(/\s+/g, " ").replace(/^[\s:–-]+|[\s:–-]+$/g, "").trim());
  return util.find((s) => s.length > 2 && !/^(racing|motorsport|nascar|overview|key|legend|\(?key\)?)$/i.test(s)) || "";
}

/**
 * Las temporadas del artículo.
 * @returns {{ carreras: Array<Fila>, karting: Array<Fila>, conResumen: boolean }}
 *   Fila = { anio, temporada, serie, equipo, puesto, resultado, puntos, carreras, victorias }
 */
export function carreraDeArticulo(wikitexto) {
  const resumen = [], resultados = [], karting = [];
  let conResumen = false;
  let n = 0;
  for (const tabla of tablasDeWikitexto(wikitexto)) {
    n++;
    const cols = columnasDe(tabla.filas);
    if (!cols || cols.puesto < 0) continue;
    const donde = `${tabla.secciones.join(" ")} ${tabla.titulo}`;
    const deKart = ES_KART.test(donde);
    const esResumen = cols.serie >= 0;
    const campeonato = esResumen ? "" : campeonatoDe(tabla, cols);
    const deCross = cols.serie < 0 && tabla.filas.some((f) => DE_CROSS.test(texto(f[cols.anio])));
    if (!esResumen && !deCross && (!campeonato || NO_ES_CAMPEONATO.test(campeonato) || cols.puntos < 0)) continue;
    if (esResumen && /\b(24 hours|12 hours|daytona 500|indianapolis 500|by class|award)\b/i.test(tabla.secciones.at(-1) || "")) continue;
    // Una columna «Class» es la categoría dentro del campeonato de la sección
    // (LMP2 en el WEC, 125cc en el italiano). Solo en las motos de Gran Premio
    // la cilindrada es el campeonato. Lo mismo con «Series» en los resultados de
    // un solo campeonato («Complete S5000 results»: Tasman, Australian).
    const deUno = /^class$/i.test(cols.nombres[cols.serie]) || /^complete .+ results$/i.test(tabla.secciones.at(-1) || "");
    const seccion = esResumen && deUno ? campeonatoDe(tabla, cols) : null;
    const claseDentro = seccion !== null && !DE_GRAN_PREMIO.test(seccion || donde);
    const nombre = claseDentro ? seccion : campeonato;
    if (claseDentro && (!nombre || NO_ES_CAMPEONATO.test(nombre))) continue;
    // El resumen de toda la carrera, y no el de un par de campeonatos juveniles.
    if (esResumen && !claseDentro && !deKart && /^(series|championship|competition)$/i.test(cols.nombres[cols.serie])
      && (/summary/i.test(donde) || new Set(tabla.filas.map((f) => anioDe(texto(f[cols.anio])))).size > 3)) conResumen = true;

    for (const f of tabla.filas.slice(cols.fila + 1)) {
      const temporada = texto(f[cols.anio]);
      const anio = anioDe(temporada);
      if (!anio || f[cols.anio]?.cabecera && /total/i.test(temporada)) continue;
      const crudo = texto(f[cols.puesto]);
      const cilindrada = CILINDRADA.exec(texto(f[cols.clase]))?.[0] || "";
      const serie = DE_CROSS.exec(temporada)?.[1]
        || (!esResumen ? nombre : claseDentro ? conClase(nombre, texto(f[cols.serie])) : conClase(superbikeDe(texto(f[cols.serie]), donde), cilindrada));
      if (!serie || /^total/i.test(serie)) continue;
      const fila = {
        tabla: n, enCurso: /\*/.test(`${f[cols.anio]?.t}${f[cols.puesto]?.t}`),
        anio, temporada: temporada.replace(/\s.*$/, ""), serie,
        equipo: texto(f[cols.equipo >= 0 ? cols.equipo : cols.moto]),
        puesto: puestoDe(crudo), resultado: crudo,
        puntos: cols.puntos >= 0 ? numeroDe(texto(f[cols.puntos])) : null,
        carreras: cols.carreras >= 0 && esResumen ? numeroDe(texto(f[cols.carreras])) : null,
        victorias: cols.victorias >= 0 && esResumen ? numeroDe(texto(f[cols.victorias])) : null,
      };
      if (deKart || ES_KART.test(serie)) karting.push(fila);
      else (esResumen && !claseDentro ? resumen : resultados).push(fila);
    }
  }
  const cubiertos = new Set(conResumen ? resumen.map((f) => f.anio) : []);
  const carreras = [...resumen, ...resultados.filter((f) => !cubiertos.has(f.anio))];
  return { carreras, karting, conResumen };
}

// ── Qué campeonato es ───────────────────────────────────────────────────────
// [cómo lo llama el artículo, clave en la app, cómo se enseña]. La clave sirve
// para contrastar con nuestras tablas y con el palmarés; el nombre es el de la
// época («Indy Lights», «NASCAR Nationwide»), no el de hoy. El orden importa.
const CAMPEONATOS = [
  [/^(fia )?formula (one|1)( world championship)?$/i, "f1", "Fórmula 1"],
  [/^(fia )?formula 2( championship)?$/i, "f2", "Fórmula 2", 2017],
  [/^(fia )?formula 3( championship)?$/i, "f3", "Fórmula 3", 2019],
  [/^formula regional european championship/i, "frec", "FRECA", 2019],
  [/^f1 academy$/i, "f1_academy", "F1 Academy"],
  [/^(abb )?(fia )?formula e( (world )?championship)?$/i, "formula_e", "Fórmula E"],
  [/^(all-?japan |japanese |formula nippon\/)?super formula( championship)?$/i, "super_formula", "Super Formula", 2013],
  [/^formula nippon(\/super formula)?( championship)?$/i, "super_formula", "Formula Nippon"],
  [/^(ntt |verizon |izod )?indycar( series)?$/i, "indycar", "IndyCar"],
  [/^(indy lights|indy pro series|firestone indy lights|infiniti pro series)( series)?( presented by .+)?$/i, "indynxt", "Indy Lights"],
  [/^indy nxt/i, "indynxt", "Indy NXT"],
  [/^(monster energy )?nascar (cup|sprint cup|nextel cup|winston cup|monster energy cup)( series)?$/i, "nascar", "NASCAR Cup"],
  // El artículo la llama como se llamaba al acabar él: aquí, como ese año.
  [/^nascar (xfinity|o'reilly auto parts|nationwide|busch( grand national)?) series$/i, "xfinity", "NASCAR Xfinity", 2015],
  [/^nascar (xfinity|o'reilly auto parts|nationwide|busch( grand national)?) series$/i, "xfinity", "NASCAR Nationwide", 2008],
  [/^nascar (xfinity|o'reilly auto parts|nationwide|busch( grand national)?) series$/i, "xfinity", "NASCAR Busch"],
  [/^nascar (.*truck|gander.*outdoors) series$/i, "trucks", "NASCAR Truck Series"],
  [/^motogp( world championship)?$/i, "motogp", "MotoGP"],
  [/^moto2( world championship)?$/i, "moto2", "Moto2"],
  [/^moto3( world championship)?$/i, "moto3", "Moto3"],
  [/^(125|250|500)\s?cc( world championship)?$/i, null, (m) => `${m[1]}cc`],
  [/^(red bull )?motogp rookies cup$/i, "rookies_cup", "Rookies Cup"],
  [/^motoe( world (cup|championship))?$/i, null, "MotoE"],
  [/^(fim )?superbike world championship$|^world ?sbk$|^world superbike( championship)?$/i, "worldsbk", "WorldSBK"],
  [/^(fim )?supersport world championship( - w?ssp)?$|^world ?ssp$|^world supersport( championship)?$/i, null, "WorldSSP"],
  [/^british superbike( championship)?( - bsb)?$/i, "bsb", "BSB"],
  [/^british supersport( championship)?( - bss)?$/i, null, "British Supersport"],
  // Hasta 2014 lo organizaba la AMA.
  [/^(motoamerica|ama)( superbike)?( championship)?( - (sbk|superbike))?$/i, "motoamerica", "MotoAmerica", 2015],
  [/^ama superbike( championship)?$/i, null, "AMA Superbike"],
  [/^motoamerica(?: superbike)?(?: championship)? - (.+)$/i, null, (m) => ["MotoAmerica", { SSP: "Supersport", Stock600: "Superstock 600" }[m[1]] || m[1]]],
  [/^(deutsche tourenwagen[ -]masters|dtm)( series)?$/i, "dtm", "DTM"],
  [/^(repco |virgin australia )?supercars( championship)?( series)?$/i, "supercars", "Supercars", 2017],
  [/^(international |virgin australia )?(v8 )?supercars?( championship)?( series)?$/i, "supercars", "V8 Supercars"],
  [/^british touring car championship$/i, "btcc", "BTCC"],
  [/^(fia )?world rally championship$|^wrc$/i, "wrc", "WRC"],
  [/^porsche (mobil 1 )?supercup$/i, "porsche_cup", "Porsche Supercup"],
  [/^gp2 series$/i, "gp2", "GP2"], [/^gp3 series$/i, "gp3", "GP3"], [/^gp2 asia series$/i, null, "GP2 Asia"],
  [/^fia (european formula 3|formula 3 european) championship$/i, "f3_euro", "F3 Europea"],
  // La Super GT se llamó JGTC hasta 2004.
  [/^(?:jgtc\/)?super gt(?: series)?\s?- gt300$/i, null, "Super GT GT300", 2005],
  [/^(?:jgtc\/)?super gt(?: series)?(?:\s?- gt500)?$/i, "supergt", "Super GT", 2005],
  [/^(?:jgtc(?:\/super gt)?|(?:all-japan|japanese?) (?:gt|grand touring car) championship)(?:\s?- (gt\d00))?$/i, null, (m) => ["JGTC", m[1]?.toUpperCase()]],
  [/^mxgp$/i, "mxgp", "MXGP"],
  // Resistencia: el campeonato lleva detrás la clase, que se conserva.
  [/^(?:fia )?world endurance championship(?:\s[-–]\s(.+))?$/i, "wec", (m) => ["WEC", m[1]]],
  [/^european le mans series(?:\s[-–]\s(.+))?$/i, "elms", (m) => ["ELMS", m[1]]],
  [/^(?:imsa |weathertech |imsa weathertech |united |tudor united |imsa tudor united )sports ?car championship(?:\s[-–]\s(.+))?$/i, "imsa",
    (m) => ["IMSA", { P: "Prototype", PC: "Prototype Challenge" }[m[1]] || m[1]]],
  [/^asian le mans series(?:\s[-–]\s(.+))?$/i, "asian_lms", (m) => ["Asian LMS", m[1]]],
  [/^american le mans series(?:\s[-–]\s(.+))?$/i, null, (m) => ["American Le Mans Series", m[1]]],
  [/^italian f(?:ormula )?4 championship/i, "f4_italy", "F4 Italia"],
  [/^(?:f4 british championship|british f4 championship|msa formula)/i, "f4_gb", (m) => (/msa/i.test(m[0]) ? "MSA Formula" : "F4 británica")],
  [/^f4 spanish championship/i, "f4_spain", "F4 España"], [/^french f4 championship/i, "f4_france", "F4 Francia"],
  [/^(?:adac formula 4|adac formula 4 championship)$/i, null, "F4 Alemania (ADAC)"],
  [/^(?:formula 4 united states|f4 united states|formula 4 us) championship/i, "f4_usa", "F4 EE. UU."],
  [/^f4 japanese championship/i, "f4_japan", "F4 Japón"], [/^f4 brazilian championship/i, "f4_brazil", "F4 Brasil"],
  [/^(?:australian formula 4|f4 australian) championship/i, "f4_australia", "F4 Australia"],
  [/^(?:formula 4 uae|f4 uae|uae formula 4|uae4) (?:championship|series)$/i, null, "F4 EAU"],
  [/^porsche carrera cup france$/i, "porsche_france", "Porsche Carrera Cup Francia"],
  [/^porsche carrera cup (?:germany|deutschland)$/i, "porsche_germany", "Porsche Carrera Cup Alemania"],
  [/^porsche carrera cup (?:italia|italy)$/i, "porsche_italy", "Porsche Carrera Cup Italia"],
  [/^porsche carrera cup (?:great britain|gb)$/i, "porsche_gb", "Porsche Carrera Cup GB"],
  [/^porsche carrera cup asia$/i, "porsche_asia", "Porsche Carrera Cup Asia"],
  [/^porsche carrera cup scandinavia$/i, "porsche_scandinavia", "Porsche Carrera Cup Escandinavia"],
  [/^porsche carrera cup north america(?:\s[-–]\s(.+))?$/i, "porsche_northamerica", (m) => ["Porsche Carrera Cup Norteamérica", m[1]]],
  [/^(?:porsche carrera cup australia|australian carrera cup championship)$/i, "porsche_australia", "Porsche Carrera Cup Australia"],
  [/^(?:fanatec |blancpain )?gt world challenge europe(.*)$/i, "gtws", (m) => `GT World Challenge Europe${m[1].replace(/\s[-–]\s/g, " · ")}`],
];

/** @returns {{ clave: string|null, nombre: string }} */
export function serieDeArticulo(serie, anio) {
  const s = (serie || "").replace(/^\d{4}(?:\s*[-–/]\s*\d{2,4})?\s+/, "").replace(/\s+/g, " ").replace(/ [-–—] ?/g, " - ").trim();
  for (const [re, clave, nombre, desde] of CAMPEONATOS) {
    const m = re.exec(s);
    if (!m || (desde && anio < desde)) continue;
    const n = typeof nombre === "function" ? nombre(m) : nombre;
    return { clave, nombre: Array.isArray(n) ? n.filter(Boolean).join(" ") : n };
  }
  return { clave: null, nombre: s.replace(/\s[-–]\s/g, " · ") };
}

// ── Quién es ────────────────────────────────────────────────────────────────
/** Fecha de nacimiento del artículo: { anio, mes, dia } o null. */
export function nacimientoDe(wikitexto) {
  const m = /\{\{\s*(?:birth[ -]date(?: and age)?|birth[ -]date and age2?|bda|dob|death date and age|birth-date and age|birth-date)\s*((?:\|[^{}|]*)+)\}\}/i.exec(wikitexto || "");
  if (!m) return null;
  const partes = m[1].split("|").map((x) => x.trim()).filter((x) => x && !/=/.test(x));
  if (/^\d{4}$/.test(partes[0] || "")) {
    const [anio, mes, dia] = partes.map(Number);
    return mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31 ? { anio, mes, dia } : null;
  }
  const f = new Date(`${partes[0]} UTC`);                       // {{birth-date and age|12 May 1990}}
  return Number.isNaN(+f) ? null : { anio: f.getUTCFullYear(), mes: f.getUTCMonth() + 1, dia: f.getUTCDate() };
}

/**
 * ¿Es este el artículo de NUESTRO piloto, y no el de alguien que se llama igual?
 * («Adrián Fernández» es un piloto de Moto3 y también uno de CART de los 90.)
 *
 * Lo prueba haber corrido la misma serie el mismo año que en nuestras tablas.
 * La fecha de nacimiento solo cuenta si no hay tablas con que comparar: las de
 * nuestras fichas se escribieron a mano y la mayoría estaban mal.
 * @param {{carreras:Array}} carrera   de carreraDeArticulo
 * @param {Array} trayectoria          de trayectoriaDe: [[año, serie, …], …]
 */
export function esSuArticulo(carrera, trayectoria, nacimiento = null, nuestro = null) {
  const familia = (clave) => (clave || "").split("_")[0];
  const suyas = new Set(carrera.carreras.map((f) => `${f.anio}|${familia(serieDeArticulo(f.serie, f.anio).clave)}`));
  if (trayectoria.some(([anio, serie]) => suyas.has(`${anio}|${familia(serie)}`))) return true;
  if (trayectoria.length || !nacimiento || !nuestro) return false;
  return nacimiento.anio === nuestro.anio && nacimiento.mes === nuestro.mes && nacimiento.dia === nuestro.dia;
}

// ── Qué se enseña ───────────────────────────────────────────────────────────
// Una carrera suelta no es un campeonato: ganar en Macao es ser ganador, no
// campeón, y acabar allí el 14.º no es una temporada.
const PRUEBA = /\b(super ?prix|dakar|rally show|city grand prix|speedweek|sprintcar (classic|trail|challenge)|le mans classic|(6|8|10|12|24|25) hours?\b(?! series)|rolex 24|\d+ ?km|(zandvoort )?masters of formula 3|zandvoort masters|race of champions|world finals?|gp2 final|world cup|festival|trophy race|all-star|clash|mil milhas|all-japan (final|masters race)|pau formula)\b|(?<!\ba1 )\bgrand prix$|bathurst \d+|macau/i;
const VIRTUAL = /\b(virtual|e-?sports?|e-?series|i-?racing|sim ?racing)\b/i;
const esPrueba = (f) => PRUEBA.test(f.serie) || (f.puntos == null && f.carreras != null && f.carreras <= 2);
const ES_TITULO_DE_KART = /championship|championnat|campeonato|campionato|meisterschaft|series\b|trophée|cup of nations/i;

const NASCAR = new Set(["nascar", "xfinity", "trucks"]);

/** Tope de campeonatos por año: hay pilotos de GT con siete en la misma temporada. */
export const POR_ANIO = 3;

const relevancia = (f) => (f.clave ? 3 : 0) + (f.puesto === 1 ? 4 : f.puesto <= 3 ? 2 : f.puesto <= 10 ? 1 : 0)
  + Math.min(f.carreras ?? 8, 20) / 10;

// En GT hay quien corre con cinco equipos en un año: con dos se entiende.
const equipoCorto = (e) => {
  const lista = [...new Set((e || "").split(" / ").map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => /[\p{L}\d]/u.test(x) && !/^(n\/a|tba|none)$/i.test(x)))];
  return lista.slice(0, 2).join(" / ") + (lista.length > 2 ? "…" : "");
};

/** Las filas de un mismo campeonato y año (dos equipos) en una. */
function unir(filas) {
  const [f] = filas;
  if (filas.length === 1) return f;
  const suma = (k) => (filas.some((x) => x[k] != null) ? filas.reduce((s, x) => s + (x[k] ?? 0), 0) : null);
  // Los puntos son del piloto y vienen repetidos en cada equipo; si no, se suman.
  const iguales = filas.every((x) => x.puntos === f.puntos);
  return { ...f, equipo: [...new Set(filas.map((x) => x.equipo).filter(Boolean))].join(" / "),
    puesto: Math.min(...filas.map((x) => x.puesto)), puntos: iguales ? f.puntos : suma("puntos"),
    carreras: suma("carreras"), victorias: suma("victorias") };
}

/**
 * Las temporadas que se enseñan en la ficha.
 *   · sin puesto final no hay línea (invitado, reserva, no clasificado);
 *   · una prueba suelta solo si la ganó;
 *   · como mucho POR_ANIO campeonatos al año, los que más dicen de él;
 *   · del karting, el mejor podio de cada año.
 * @param {number} hasta  última temporada terminada
 * @returns {Array} [[año, serie, puesto, puntos, victorias, equipo, "p"?], …], donde
 *   serie es la clave de la app o el nombre, y "p" marca una prueba suelta.
 */
export function temporadasDe({ carreras, karting }, hasta) {
  const vale = (f) => f.anio <= hasta && !f.enCurso && f.puesto != null;
  const grupos = new Map();
  for (const f of carreras) {
    if (!vale(f) || VIRTUAL.test(f.serie)) continue;
    const prueba = esPrueba(f);
    if (prueba && f.puesto !== 1) continue;
    const { clave, nombre } = prueba ? { clave: null, nombre: f.serie.replace(/\s[-–.]\s/g, " · ") } : serieDeArticulo(f.serie, f.anio);
    // En NASCAR se puntúa en una sola de sus categorías: en las otras el piloto
    // figura el 78.º con 0 puntos aunque gane carreras. Eso no es un resultado.
    if ((NASCAR.has(clave) || f.puesto > 40) && !(f.puntos > 1) || f.puesto > 200) continue;
    const id = `${f.anio}|${nombre}`;
    const grupo = grupos.get(id);
    // La misma temporada sale en varias tablas del artículo: vale la primera.
    if (!grupo) grupos.set(id, [{ ...f, clave, nombre, prueba }]);
    else if (grupo[0].tabla === f.tabla) grupo.push({ ...f, clave, nombre, prueba });
  }
  const porAnio = new Map();
  for (const g of grupos.values()) { const f = unir(g); (porAnio.get(f.anio) || porAnio.set(f.anio, []).get(f.anio)).push(f); }

  const salida = [];
  for (const filas of porAnio.values()) {
    const elegidas = [...filas].sort((a, b) => relevancia(b) - relevancia(a)).slice(0, POR_ANIO);
    // Un 67.º son un par de carreras sueltas: solo si ese año no hizo otra cosa.
    const conPuesto = elegidas.some((f) => f.puesto <= 40);
    salida.push(...filas.filter((f) => elegidas.includes(f) && (f.puesto <= 40 || !conPuesto)));
  }
  const mejorKart = new Map();
  for (const f of karting) {
    if (!vale(f) || f.puesto > 3) continue;
    const peso = (x) => (/world|mondial/i.test(x.serie) ? 0 : /european|europe\b/i.test(x.serie) ? 1 : ES_TITULO_DE_KART.test(x.serie) ? 2 : 3) + x.puesto * 1.5;
    const actual = mejorKart.get(f.anio);
    if (!actual || peso(f) < peso(actual)) mejorKart.set(f.anio, f);
  }
  for (const f of mejorKart.values()) {
    salida.push({ ...f, nombre: `Karting · ${f.serie.replace(/^karting\s*[-–—]?\s*/i, "").replace(/\s[-–—]\s/g, " ")}`.replace(/ · $/, ""), clave: null, prueba: !ES_TITULO_DE_KART.test(f.serie), kart: true });
  }
  return salida.sort((a, b) => a.anio - b.anio || (b.kart ? 1 : 0) - (a.kart ? 1 : 0))
    .map((f) => [f.anio, f.clave && NOMBRE_SERIE[f.clave] === f.nombre ? f.clave : f.nombre, f.puesto,
      f.puntos, f.victorias ?? 0, equipoCorto(f.equipo), ...(f.prueba ? ["p"] : [])]);
}

/** El fichero src/data/trayectoriasPrevias.auto.js. */
export function ficheroDePrevias(porPiloto) {
  const lineas = Object.entries(porPiloto).sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  return `// GENERADO por scripts/actualizar-trayectorias-previas.mjs. No editar a mano.
//
// La carrera de los pilotos con biografía o con un título anterior a nuestro
// Histórico, sacada de las tablas de su artículo de Wikipedia (CC BY-SA 4.0): lo
// anterior a 2020 y las series que no archivamos.
// Clave: palabras del nombre ordenadas (palabrasNombre). \`a\`: el artículo.
// t: [año, serie (clave o nombre), puesto, puntos, victorias, equipo, "p" si es una prueba suelta]
export const PREVIAS = {
${lineas.join("\n")}
};
`;
}
