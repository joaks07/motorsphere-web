// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · comprobar-standings — ¿siguen siendo ciertos nuestros datos?
//
//  QUÉ HACE: descarga de Wikipedia la clasificación de las series registradas,
//  la compara con src/data/standings.js e informa de las diferencias. No
//  escribe nada por su cuenta.
//
//  POR QUÉ SOLO INFORMA. El valor de estos datos está en cómo se construyeron:
//  se reconstruyó cada tabla desde la fuente y se comprobó que el total
//  calculado coincidía con el oficial publicado; se publicó lo exacto y se
//  documentó el resto. Un actualizador que escriba sin pasar por ahí destruye
//  en silencio lo único que los diferencia de los de cualquier agregador.
//
//  Por eso el flujo es: este script detecta la desviación → la Action abre un PR
//  con src/data/standings.auto.js → una persona mira el diff. Un dato viejo se nota y se
//  arregla; un dato falso publicado puede pasar meses sin que nadie lo vea.
//
//  USO:
//    node scripts/comprobar-standings.mjs           informe por pantalla
//    node scripts/comprobar-standings.mjs --json    informe en JSON
//    node scripts/comprobar-standings.mjs --proponer  escribe la propuesta en
//                       src/data/standings.auto.js y su resumen en Markdown
//
//  Salida: 0 si todo coincide, 1 si hay desviaciones. Así la Action puede
//  decidir si abre PR.
// ════════════════════════════════════════════════════════════════════════════
import { FUENTES, NO_AUTOMATIZABLES, normalizaEquipo, FILAS_NO_EQUIPO, banderaDe, clave, claveDeFila, sinMarcas, temporadaDeInvierno } from "./standings-fuentes.js";
import { codigoDeFila } from "../src/data/nombres.js";
import { filasDe, proponerSerie, informeDePropuesta, ficheroAuto } from "./proponer-standings.js";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { SITIO } from "../src/config/sitio.js";
import { TEMPORADA } from "../src/config/temporada.js";
import { categoriaDeTabla } from "./series-calendario.js";

// La política de uso de Wikipedia exige un User-Agent que identifique la
// aplicación y permita contactar. El dominio sale de config/sitio.js para
// que siga al cambio de dominio como todo lo demás.
const UA = `Motorsphere/1.0 (comprobacion de clasificaciones; ${SITIO})`;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Descarga la página YA RENDERIZADA, no el wikitext.
 *
 * Hace falta: la tabla de constructores de F1 no lleva los puntos escritos,
 * los calcula con una plantilla —{{Sum|{{F1R2026|RUS|points}}|…}}— que solo
 * se convierte en número cuando MediaWiki renderiza. Leyendo wikitext esa
 * tabla sale vacía; leyendo HTML salen las dos.
 *
 * Wikipedia limita por ráfagas, así que se va despacio y se reintenta.
 */
export async function paginaRenderizada(pagina, lang = "en") {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=parse&page=` +
    `${encodeURIComponent(pagina)}&prop=text&format=json&formatversion=2`;
  for (let intento = 1; intento <= 4; intento++) {
    await esperar(600 * intento);
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (r.status === 429) continue;
    if (!r.ok) return null;
    const d = await r.json();
    return d?.parse?.text || null;
  }
  return null;
}

const textoDeCelda = (c) => c
  // Las llamadas a nota («AF Corse[5]») no son parte del nombre ni del número,
  // y dejaban la celda de puntos sin parecer un número.
  .replace(/<sup[^>]*class="[^"]*reference[^"]*"[\s\S]*?<\/sup>/gi, " ")
  // Después el <style>: Wikipedia mete hojas de estilo DENTRO de la celda
  // (los tooltips de IndyCar). Quitando solo las etiquetas, el contenido del
  // style se quedaba como texto y la celda de puntos de Palou pasaba a ser
  // «.mw-parser-output .tooltip-dotted{...} 631», que no casa con un número.
  // La fila caía a la celda numérica anterior y publicaba 8 puntos en vez de
  // 631 — justo el tipo de dato falso que este comprobador existe para evitar.
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]*>/g, " ")
  .replace(/&#\d+;|&[a-z]+;/g, " ")
  .replace(/\s+/g, " ")
  .trim();

/**
 * Recorta el HTML a la SECCIÓN que empieza en `desde` y termina en el
 * siguiente encabezado.
 *
 * HACE FALTA, y no es un detalle. `filasDeHtml` recorre todas las tablas que
 * encuentre, así que en un artículo de temporada —que lleva el calendario, los
 * resultados carrera a carrera y luego la clasificación— las mezclaría todas.
 * Con F1 no se notaba porque su fuente es una plantilla que contiene esa tabla
 * y nada más; `desde` estaba declarado en el typedef desde el principio pero
 * nunca llegó a implementarse.
 *
 * Se acota por el siguiente encabezado para no invadir la sección de al lado:
 * sin ese corte, la clasificación de pilotos se llevaría por delante también
 * la de constructores y la de equipos.
 *
 * Si el anclaje no aparece —la página se reorganizó, cambió el encabezado—
 * devuelve vacío a propósito. El comprobador lo traduce en «la página ya no
 * tiene una tabla reconocible», que es un fallo ruidoso. Devolver el HTML
 * entero sería lo contrario: seguiría leyendo, de la tabla equivocada, y el
 * informe diría cosas con toda tranquilidad.
 */
export function recortar(html, desde) {
  if (!desde) return html;
  const i = html.indexOf(desde);
  if (i === -1) return "";
  const resto = html.slice(i + desde.length);
  // La sección acaba en el siguiente encabezado de SU nivel o superior. Con un
  // tope fijo, una subsección <h4> —las clases de WEC— se prolongaba hasta la
  // clase de al lado: si un día le quitan la tabla, se leería la de la otra
  // clase sin que nada protestara.
  const nivel = Number(html.slice(html.lastIndexOf("<h", i), i).match(/^<h([1-6])/)?.[1]) || 3;
  const sig = resto.search(new RegExp("<h[1-" + nivel + "][\\s>]"));
  return sig === -1 ? resto : resto.slice(0, sig);
}

/** Las tablas de un trozo de HTML, en orden. */
function tablasDe(html) {
  return [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
}

/** Lo que una celda dice además de su texto. */
function metadatosDeCelda(html) {
  const titulos = [...html.matchAll(/title="([^"]+)"/g)].map((m) => m[1].replace(/&#0?39;/g, "'").replace(/&amp;/g, "&"));
  const paises = [...html.matchAll(/flagicon[\s\S]*?(?:title|alt)="([^"]+)"/g)].map((m) => m[1]);
  // Una tripulación va en una sola celda, un nombre por línea. El texto plano
  // la convierte en «Lucas Auer Maro Engel», que no es nadie.
  const lineas = html.split(/<br\s*\/?>/i).map(textoDeCelda).filter(Boolean);
  // Convención de las parrillas de resultados: negrita = pole, cursiva =
  // vuelta rápida (FREC las marca así, sin «P» ni «F»).
  const negrita = /<(b|strong)>/i.test(html), cursiva = /<(i|em)>/i.test(html);
  return {
    ...(negrita ? { negrita } : {}), ...(cursiva ? { cursiva } : {}),
    ...(titulos.length ? { titulo: titulos[titulos.length - 1], ...(titulos.length > 1 ? { titulos } : {}) } : {}),
    ...(paises.length ? { pais: paises[0], paises } : {}),
    ...(lineas.length > 1 ? { lineas } : {}),
  };
}

/**
 * Una tabla como la pinta el navegador: cada fila con TODAS sus columnas.
 *
 * En HTML una celda con rowspan solo existe en su primera fila, así que las
 * siguientes llegan con menos celdas y todo lo que hay a la derecha cae en la
 * columna equivocada. Es lo que rompía las tablas de equipos: cada equipo
 * ocupa dos filas, una por coche, y la segunda empieza directamente por un
 * resultado. Ese «17» de la carrera parecía una posición, y la fila entraba
 * como un equipo inventado.
 *
 * Por eso cada celda recuerda si es `heredada` de la fila de arriba.
 *
 * @returns {Array<Array<{texto:string, heredada:boolean, titulo?:string, pais?:string}>>}
 */
export function rejillaDeTabla(html) {
  const tramo = (attrs, nombre) => Math.max(1, Number(attrs.match(new RegExp(nombre + '\\s*=\\s*"?(\\d+)', "i"))?.[1]) || 1);
  const pendientes = [];
  const rejilla = [];

  for (const fila of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const salida = [];
    let col = 0;
    const heredar = () => {
      while (pendientes[col]?.quedan > 0) {
        salida[col] = { ...pendientes[col].celda, heredada: true };
        pendientes[col].quedan--;
        col++;
      }
    };
    // `<t[dh]` a secas casaría también con <thead>.
    for (const c of fila[1].matchAll(/<t[dh](\s[^>]*)?>([\s\S]*?)<\/t[dh]>/g)) {
      heredar();
      const attrs = c[1] || "";
      // El color de fondo: en las parrillas de resultados dice si la posición
      // puntuó («#CFCFFF», acabó sin puntos), según la leyenda de cada página.
      const fondo = (c[1] || "").match(/background(?:-color)?\s*:\s*#([0-9a-f]{6})/i)?.[1]?.toLowerCase();
      const celda = { texto: textoDeCelda(c[2]), heredada: false, ...metadatosDeCelda(c[2]), ...(fondo ? { fondo } : {}) };
      const alto = tramo(attrs, "rowspan");
      for (let k = tramo(attrs, "colspan"); k > 0; k--) {
        salida[col] = celda;
        if (alto > 1) pendientes[col] = { celda, quedan: alto - 1 };
        col++;
      }
    }
    // Las heredadas que quedan a la derecha de la última celda escrita.
    for (; col < pendientes.length; col++) heredar();
    rejilla.push(Array.from(salida, (c) => c || { texto: "", heredada: false }));
  }
  return rejilla;
}

/**
 * Filas de una tabla de clasificación renderizada.
 *
 * Se asume: primera celda = posición. El nombre sale de la columna que diga la
 * cabecera (la segunda, si no lo dice) y el total, de la suya o, si tampoco la
 * declara, de la ÚLTIMA celda numérica. Lo del total es deliberado: contar
 * columnas se rompería cada vez que se disputa una carrera, porque la tabla
 * crece.
 */
const ES_CABECERA_PTS = /^(pts|points|puntos|total)\.?$/i;
const ES_CABECERA_NOMBRE = /^(driver|rider|team|entrant|constructor|manufacturer|make)(s|\(s\))?$/i;
const ES_CABECERA_EQUIPO = /^(team|entrant)s?$/i;
const ES_CABECERA_DORSAL = /^(car|no\.?|#)$/i;
const ES_CABECERA_COCHE = /^(car|chassis)$/i;
const NO_ES_RONDA = /^(pos|position|driver|rider|team|entrant|car|no|#|manufacturer|make|bike|class|constructor|pts|points|total|nat|engine|chassis|pen|penalty|tyre)(s|\(s\))?\.?$/i;

// Una celda que demuestra que la carrera se corrió. «C 4» es una carrera
// cancelada con sprint disputado; «C» a secas, cancelada del todo; «WD» o «DNS»
// pueden aparecer antes de correrse, así que no cuentan.
const ES_RESULTADO = /^(\d|Ret|NC|DSQ|EX|DNF|C\s+\d)/i;
// Con la jornada en curso, la columna ya trae alguna celda suelta (la pole, una
// retirada). Exigir varias evita contar como disputada una ronda sin correr, y
// un `done` adelantado podría proclamar un campeón antes de tiempo.
const RESULTADOS_MINIMOS = 3;

/** Índice de la columna de puntos según la cabecera, o -1 si no la declara. */
function columnaDePuntos(celdas) {
  for (let i = celdas.length - 1; i >= 0; i--) {
    if (ES_CABECERA_PTS.test(celdas[i])) return i;
  }
  return -1;
}

function columnaDe(celdas, patron) {
  return celdas.findIndex((c, i) => i > 0 && patron.test(c));
}


/** Suma a la fila las victorias y podios de esta tira de resultados. */
function contarResultados(fila, celdas) {
  for (const c of celdas) {
    const puesto = c.heredada ? NaN : Number(c.texto.split(/\s+/)[0]);
    if (puesto === 1) fila.wins++;
    if (puesto >= 1 && puesto <= 3) fila.podiums++;
  }
}

/** Qué rondas tiene la tabla y cuáles se han corrido ya. */
function rondasDeTabla(cabecera, columnas, filasDeDatos) {
  if (!cabecera || !columnas.length) return null;
  // Una carrera cancelada («C» en todas las celdas: Moto2 y Moto3 en Phillip
  // Island 2026) no es una ronda pendiente: no cuenta en el total. Si alguien
  // trae algo más que la pole o la vuelta rápida (la sprint de MotoGP que sí se
  // corrió, «C 4»), se queda.
  const cancelada = (i) => {
    const celdas = filasDeDatos.map((f) => (f[i]?.texto || "").trim()).filter(Boolean);
    return celdas.length >= RESULTADOS_MINIMOS && celdas.every((t) => /^C(\s+[PF])*$/.test(t));
  };
  const lista = columnas.map((i) => ({
    i,
    nombre: cabecera[i].texto.replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
    titulo: cabecera[i].titulo,
    jugada: filasDeDatos.filter((f) => ES_RESULTADO.test(f[i]?.texto || "")).length >= RESULTADOS_MINIMOS,
  }));
  // Un fin de semana de varias carreras son columnas seguidas con el mismo rótulo.
  const eventos = lista.filter((c, n) => n === 0 || c.nombre !== lista[n - 1].nombre);
  const jugadas = lista.filter((c) => c.jugada);
  const eventosJugados = new Set(jugadas.map((c) => eventos.findLast((e) => e.i <= c.i).i));
  // Las canceladas siguen en `columnas` (las celdas van por posición), pero no
  // en los totales. Un evento sale del total si todas sus carreras lo están.
  const canceladas = new Set(lista.filter((c) => cancelada(c.i)).map((c) => c.i));
  const eventosCancelados = eventos.filter((e) => lista
    .filter((c) => eventos.findLast((x) => x.i <= c.i) === e).every((c) => canceladas.has(c.i))).length;
  return {
    carreras: lista.length - canceladas.size, carrerasJugadas: jugadas.length,
    eventos: eventos.length - eventosCancelados, eventosJugados: eventosJugados.size,
    columnas: lista.map(({ nombre, jugada, titulo }) => ({ nombre, jugada, titulo })),
    ultima: jugadas.at(-1)?.titulo?.replace(/^\d{4}(?:[–-]\d{2})?\s+/, "") || null,
  };
}

/**
 * «131», «12.5», «100.25» o «22,5». Solo se admitía el medio punto, y ELMS 2018
 * (una carrera a cuarto de puntos) perdía a sus dos primeros: el campeón salía
 * del tercer puesto. «1,234» son millares, no decimales: no se lee.
 */
function puntosDeTexto(texto) {
  const m = (texto || "").match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  return m ? parseFloat(`${m[1]}.${m[2] || 0}`) : null;
}

/**
 * Lectura de UNA tabla: sus filas y lo que se deduce de la parrilla.
 * La cabecera manda: ver `columnaDePuntos`.
 */
function lecturaDeTabla(html) {
  const filas = [];
  // La CABECERA manda. Antes se cogía la última celda numérica de cada fila,
  // que funciona en una plantilla con solo pos/nombre/total pero no en un
  // artículo de temporada, donde la fila lleva el resultado de cada carrera y
  // cualquiera de ellos puede ser el último número. Si la tabla declara su
  // columna «Pts», se lee de ahí y se acabó la adivinanza.
  let colPts = -1;
  let nCabecera = 0;
  // Lo mismo con el nombre: en las tablas por coche la segunda columna es el
  // dorsal, y el equipo va en la tercera.
  let colNombre = -1;
  let colDorsal = -1;
  let colEquipo = -1;
  let colCoche = -1;
  let cabecera = null;
  let columnas = [];
  let puesto = NaN;
  const filasDeDatos = [];

  for (let fila of rejillaDeTabla(html)) {
    // Errata de la página: una celda de cabecera con un rowspan de más se
    // cuela en la primera fila de datos. En Supercars 2025 «Driver» y «No.»
    // ocupaban el sitio de Mostert y corrían la fila entera dos columnas: el
    // campeón salía llamado «Driver». Una celda heredada que repite el título
    // de su columna nunca es un dato.
    if (cabecera && Number.isFinite(parseInt(fila[0]?.texto, 10))) {
      const limpia = fila.filter((c, i) => !(i > 0 && c.heredada && c.texto && c.texto === cabecera[i]?.texto));
      if (limpia.length !== fila.length) fila = limpia;
    }
    const celdas = fila.map((c) => c.texto);
    if (celdas.length < 3) continue;

    // «=»: empatado con el de arriba (GT World Challenge).
    const pos = celdas[0] === "=" ? puesto : parseInt(celdas[0], 10);
    if (Number.isFinite(pos)) puesto = pos;
    else {
      // No es una fila de datos: puede ser la cabecera. Si declara los puntos,
      // se memoriza para las filas que vengan detrás.
      //
      // Una celda vacía delante es una errata de la página (la tabla LMP2 de
      // Asian LMS): corre todas las columnas una posición y dejaba los puntos
      // fuera de la fila. Se quita solo aquí: en una fila de datos, moverla
      // convertiría un dorsal en una posición.
      const filaCabecera = celdas[0] === "" ? fila.slice(1) : fila;
      const titulos = filaCabecera.map((c) => c.texto);
      if (colPts === -1) {
        colPts = columnaDePuntos(titulos);
        if (colPts >= 0) nCabecera = titulos.length;
      }
      if (colNombre === -1) colNombre = columnaDe(titulos, ES_CABECERA_NOMBRE);
      if (colDorsal === -1) colDorsal = columnaDe(titulos, ES_CABECERA_DORSAL);
      if (colCoche === -1) colCoche = columnaDe(titulos, ES_CABECERA_COCHE);
      if (colEquipo === -1) {
        colEquipo = titulos.findIndex((c, i) => i !== colNombre && i > 0 && ES_CABECERA_EQUIPO.test(c));
      }
      if (!cabecera && colNombre >= 0) {
        cabecera = filaCabecera;
        columnas = titulos.flatMap((c, i) => (i > 0 && c && !NO_ES_RONDA.test(c) ? [i] : []));
      }
      continue;
    }

    filasDeDatos.push(fila);
    const ronda = columnas.map((i) => fila[i] || { texto: "", heredada: false });

    // Segunda fila de un equipo: la posición viene heredada de la de arriba y
    // lo que empiece la fila no es un clasificado. Sus resultados, en cambio,
    // sí son del equipo. Pero si la fila trae nombre propio es otro piloto del
    // mismo coche (Asian LMS, una fila por piloto con el puesto compartido):
    // sus resultados son los mismos y contarlos otra vez triplicaba victorias
    // y podios. Se apunta como compañero, y la tabla de pilotos le da su fila.
    if (fila[0].heredada) {
      const anterior = filas.at(-1);
      if (anterior?.pos !== pos) continue; // la del puesto no se pudo leer
      const celda = colNombre >= 0 ? fila[colNombre] : null;
      const propio = celda && !celda.heredada ? sinMarcas(celda.texto) : "";
      if (!propio) contarResultados(anterior, ronda);
      else if (/\p{L}/u.test(propio)) (anterior.companeros ||= []).push({ nombre: propio, ...(celda.pais ? { pais: celda.pais } : {}) });
      continue;
    }

    const metaNombre = fila[colNombre >= 0 ? colNombre : 1];
    const celdaNombre = metaNombre?.lineas?.map(sinMarcas).join(" / ") || metaNombre?.texto || "";
    // Un equipo puede empezar por cifra («2 Seas Motorsport») si la cabecera
    // ha dicho que esa columna es el nombre. Sin cabecera, una celda que
    // empieza por número es un resultado, no un nombre.
    if (!celdaNombre || (colNombre >= 0 ? /^\d+$/ : /^\d/).test(celdaNombre)) continue;

    // ELMS escribe el dorsal pegado al equipo («#22 United Autosports»); WEC,
    // en su propia columna. Un mismo equipo inscribe varios coches, así que el
    // dorsal es lo único que distingue sus filas.
    const conDorsal = celdaNombre.match(/^(?:#|No\.\s*)(\d+)\s+(.+)$/);
    const nombre = sinMarcas(conDorsal ? conDorsal[2] : celdaNombre);
    const dorsal = conDorsal ? conDorsal[1] : /^\d+$/.test(celdas[colDorsal] || "") ? celdas[colDorsal] : undefined;

    let pts = null;
    if (colPts >= 0) {
      // Una fila de datos puede llevar MÁS celdas que la cabecera si esta abarca
      // columnas sin declararlo. Hay que desplazar el índice por esa diferencia,
      // no probar a ciegas: en IndyCar, con la cabecera en 19 y la fila de Palou
      // en 21 celdas, el índice 19 es el resultado de la última carrera (8) y
      // el 20 son sus puntos (631). Probar «19 primero» publicaba 8.
      const desplazado = colPts + Math.max(0, celdas.length - nCabecera);
      for (const i of [desplazado, colPts]) {
        pts = puntosDeTexto(celdas[i]);
        if (pts !== null) break;
      }
    } else {
      for (let i = celdas.length - 1; i >= 2; i--) {
        pts = puntosDeTexto(celdas[i]);
        if (pts !== null) break;
      }
    }
    if (pts === null) continue;

    const leida = {
      // Sin columnas de carrera no se sabe, que no es lo mismo que cero.
      pos, nombre, pts, ...(columnas.length ? { wins: 0, podiums: 0 } : {}), resultados: ronda.map((c) => c.texto),
      ...(dorsal ? { dorsal } : {}),
      ...(metaNombre?.paises ? { pais: metaNombre.pais, paises: metaNombre.paises } : {}),
      ...(colEquipo >= 0 && celdas[colEquipo] ? { equipo: celdas[colEquipo] } : {}),
      ...(colCoche >= 0 && !/^\d+$/.test(celdas[colCoche] || "") ? { coche: celdas[colCoche] } : {}),
    };
    contarResultados(leida, ronda);
    filas.push(leida);
  }
  return { filas, rondas: rondasDeTabla(cabecera, columnas, filasDeDatos) };
}

/**
 * Lectura de la clasificación que haya en este HTML.
 *
 * Recorre las tablas y se queda con la PRIMERA que parece una clasificación,
 * en vez de dar por hecho que es la primera a secas. En MotoGP, justo debajo
 * del encabezado «Riders' standings» va la tabla del sistema de puntuación
 * (Posición · 1º · 2º · …), y quedarse con esa devolvía cero filas: la
 * clasificación salía como «página sin tabla reconocible» teniéndola dos
 * tablas más abajo.
 *
 * El umbral de 3 filas descarta las tablas pequeñas de leyenda sin descartar
 * una clasificación real: ninguna tiene menos de tres clasificados.
 */
export function lecturaDeHtml(html) {
  const tablas = tablasDe(html);
  if (!tablas.length) return lecturaDeTabla(html);
  let mejor = { filas: [], rondas: null };
  for (const t of tablas) {
    const lectura = lecturaDeTabla(t);
    if (lectura.filas.length >= 3) return lectura;
    if (lectura.filas.length > mejor.filas.length) mejor = lectura;
  }
  return mejor;
}

/** Las filas de la clasificación, sin lo que se deduce de la parrilla. */
export function filasDeHtml(html) {
  return lecturaDeHtml(html).filas.map(({ pos, nombre, pts, dorsal }) => (dorsal ? { pos, nombre, pts, dorsal } : { pos, nombre, pts }));
}

/**
 * Equipo de cada piloto, de la tabla de inscritos del artículo.
 *
 * Muchas clasificaciones no dicen con quién corre cada uno, y los que entran por
 * primera vez se quedaban sin equipo. Esa tabla es la que declara las dos
 * columnas y no lleva puntos: así no se confunde con una clasificación.
 *
 * Un coche con dos equipos lleva una tabla dentro de la celda. Hay que deshacerla
 * antes de leer: su cierre cortaba la lista y el resto de la parrilla se perdía.
 * Solo aquí: una clasificación va dentro de otra tabla que la maqueta, y esa
 * tabla exterior sí hay que dejarla como está.
 *
 * @returns {Object<string, string>} clave del piloto → equipo
 */
export function equiposDeHtml(html) {
  const equipos = {};
  const sinTablasEnCelda = html.replace(/<table(?:(?!<table)[\s\S])*?<\/table>/g, (t) => (/<td[^>]*border-style:\s*none/.test(t)
    ? [...t.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]).join("<br>")
    : t));
  for (const t of tablasDe(sinTablasEnCelda)) {
    let colEquipo = -1;
    let colPiloto = -1;
    for (const fila of rejillaDeTabla(t)) {
      const celdas = fila.map((c) => c.texto);
      if (colPiloto === -1) {
        if (celdas.some((c) => ES_CABECERA_PTS.test(c))) break;
        const e = celdas.findIndex((c) => /^(entrant|team)/i.test(c));
        const p = celdas.findIndex((c) => /^(drivers?|riders?)\b/i.test(c));
        if (e >= 0 && p >= 0) { colEquipo = e; colPiloto = p; }
        continue;
      }
      const equipo = (fila[colEquipo]?.lineas?.[0] || celdas[colEquipo] || "").trim();
      const piloto = fila[colPiloto];
      if (!equipo || !piloto?.texto || equipo === piloto.texto) continue;
      for (const nombre of piloto.lineas || [piloto.texto]) {
        const k = clave(sinMarcas(nombre));
        if (k) equipos[k] ||= equipo;
      }
    }
  }
  return equipos;
}

/**
 * Pilotos de cada coche, de la lista de inscritos.
 *
 * La tabla por coche de ELMS no dice quién lo lleva. El dorsal abarca varias
 * filas con rowspan, así que la rejilla lo repite y basta agrupar.
 *
 * @returns {Object<string, Array<{name:string, flag:string}>>}
 */
export function tripulacionesDeHtml(html) {
  const coches = {};
  for (const t of tablasDe(html)) {
    let colDorsal = -1;
    let colPiloto = -1;
    for (const fila of rejillaDeTabla(t)) {
      const celdas = fila.map((c) => c.texto);
      if (colDorsal === -1) {
        colDorsal = celdas.findIndex((c) => /^no\.?$/i.test(c));
        colPiloto = celdas.findIndex((c) => /^drivers?$/i.test(c));
        continue;
      }
      const dorsal = celdas[colDorsal];
      const piloto = fila[colPiloto];
      if (!/^\d+$/.test(dorsal || "") || !piloto?.texto) continue;
      coches[dorsal] ||= [];
      const nombre = sinMarcas(piloto.texto);
      if (!coches[dorsal].some((p) => p.name === nombre)) {
        coches[dorsal].push({ name: nombre, flag: banderaDe(piloto.pais) || "🏁" });
      }
    }
  }
  return coches;
}

/**
 * Compara una tabla nuestra con la de Wikipedia.
 * @returns {{iguales:boolean, diffs:Array, soloNuestros:string[], soloFuente:string[]}}
 */
export function comparar(nuestras, deWiki, { tabla = "drivers" } = {}) {
  // En equipos hay que traducir el nombre de la fuente al nuestro («McLaren -
  // Mercedes» → «McLaren») y descartar las filas que no son equipos.
  const utiles = tabla === "teams"
    ? deWiki
        .filter((f) => !FILAS_NO_EQUIPO.has(f.nombre.trim().toLowerCase()))
        .map((f) => ({ ...f, nombre: normalizaEquipo(f.nombre) }))
    : deWiki;

  // El dorsal solo cuenta si NUESTRA tabla lo guarda: Supercars lo publica en
  // una columna y nuestros pilotos no lo llevan, así que ahí se empareja por
  // nombre.
  const usaDorsal = nuestras.some((n) => n.no);
  const porClave = new Map(utiles.map((f) => [claveDeFila(f.nombre, f.dorsal, usaDorsal), f]));
  const diffs = [];
  const soloNuestros = [];

  for (const n of nuestras) {
    // Las tablas de resistencia guardan el nombre en `team`, no en `name`.
    // Sin esto, el informe listaba siete cadenas vacías como «solo en nuestros
    // datos» en vez de decir qué le faltaba a quién.
    const suyo = n.name || n.team || "";
    const k = claveDeFila(suyo, n.no, usaDorsal);
    const f = porClave.get(k);
    if (!f) { soloNuestros.push(n.no ? "#" + n.no + " " + suyo : suyo); continue; }
    porClave.delete(k);
    if (typeof n.pts === "number" && n.pts !== f.pts) {
      diffs.push({ nombre: suyo, nuestro: n.pts, fuente: f.pts, delta: f.pts - n.pts });
    }
  }

  return {
    iguales: diffs.length === 0 && soloNuestros.length === 0 && porClave.size === 0,
    diffs,
    soloNuestros,
    soloFuente: [...porClave.values()].map((f) => (usaDorsal && f.dorsal ? "#" + f.dorsal + " " + f.nombre : f.nombre)),
  };
}

/**
 * Cruza dos tablas que deben sumar lo mismo.
 *
 * En F1, F2 y F3 los puntos de un equipo son exactamente los de sus pilotos,
 * así que las dos tablas se vigilan entre sí: si una fila se lee mal, o se cuela
 * una que no toca, la suma deja de cuadrar. No lo protege todo —dos errores
 * opuestos se compensan— pero caza el fallo típico de este lector, que es
 * perder o inventar una fila.
 *
 * @returns {{pilotos:number, equipos:number}|null} null si cuadra
 */
export function sumaDescuadrada(pilotos, equipos) {
  const suma = (filas) => filas.reduce((total, f) => total + f.pts, 0);
  const deEquipos = equipos.filter((f) => !FILAS_NO_EQUIPO.has(f.nombre.trim().toLowerCase()));
  const a = suma(pilotos), b = suma(deEquipos);
  return Math.abs(a - b) < 0.01 ? null : { pilotos: a, equipos: b };
}

// ── Programa ────────────────────────────────────────────────────────────────
//  Solo corre si se EJECUTA este fichero. Antes corría también al IMPORTARLO,
//  así que ni los tests ni otro script podían usar `filasDeHtml` o `recortar`
//  sin lanzar de paso las descargas a Wikipedia y acabar en process.exit.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  await programa();
}

async function programa() {
const comoJson = process.argv.includes("--json");
const proponer = process.argv.includes("--proponer");
const { STANDINGS_DATA, CHAMPIONSHIP_HISTORY } = await import("../src/data/standings.js");
const { AUTO } = await import("../src/data/standings.auto.js");
const { RACE_RESULTS_MANUALES, CATEGORIA_RESULTADOS } = await import("../src/data/raceResults.js");
const resultadosManuales = (serie) => RACE_RESULTS_MANUALES[CATEGORIA_RESULTADOS[serie]];
const { SEARCH_DATA } = await import("../src/data/searchData.js");
const { tablasDePilotos } = await import("../src/data/tablasPilotos.js");
// Los resultados se guardan por código de piloto: el de su ficha, o el que tendrá.
const categoriaDe = Object.fromEntries(tablasDePilotos().map((t) => [t.clave, t.cat]));
const { UPCOMING_RACES, normRaceSeries } = await import("../src/data/calendar.js");
const empezada = (cat, anio) => UPCOMING_RACES.some((r) =>
  normRaceSeries(r.series) === cat && r.ts < Date.now() && new Date(r.ts).getUTCFullYear() >= anio);
const codigos = new Map(SEARCH_DATA.filter((f) => f.type === "piloto").map((f) => [`${f.cat}|${clave(f.name)}`, f.code]));
// Los subcampeonatos —las clases de ELMS, las F4 nacionales— viven en otro
// fichero pero son clasificaciones igual que las demás, y dejarlos fuera del
// comprobador era dejarlos sin red.
const { SUB_STANDINGS_DATA } = await import("../src/data/subChampionships.js");
const TODAS = { ...STANDINGS_DATA, ...SUB_STANDINGS_DATA };

const informe = { revisadas: 0, desviadas: 0, sinFuente: 0, cerradas: 0, series: {} };
const hoy = new Date().toISOString().slice(0, 10);
const propuestas = {};
const bloqueadas = [];

// --serie f1,motogp: solo esas (el resto de AUTO se queda como está).
const soloSeries = process.argv.find((x) => x.startsWith("--serie="))?.slice(8).split(",");
for (const [serie, fuentes] of Object.entries(FUENTES).filter(([k]) => !soloSeries || soloSeries.includes(k))) {
  const datos = TODAS[serie];
  if (!datos) continue;

  // Una temporada terminada y verificada no va a cambiar: no se vuelve a pedir.
  // Se reabre sola cuando empieza la nueva: las de invierno en cuanto cambia
  // el año de temporada, el resto cuando ya se ha corrido su primera carrera
  // del año (antes, la página nueva no tiene tabla que leer).
  const anioSerie = fuentes[0]?.invierno ? temporadaDeInvierno() : TEMPORADA;
  const reabre = (AUTO[serie]?.temporada ?? 2026) < anioSerie
    && (fuentes[0]?.invierno || empezada(categoriaDeTabla(serie), anioSerie));
  if (AUTO[serie]?.cerrada && !reabre) { informe.cerradas++; continue; }

  let pilotosDeWiki = null;
  const tablas = [];
  for (const f of fuentes) {
    const texto = await paginaRenderizada(f.pagina, f.lang);
    if (!texto) {
      informe.series[`${serie}/${f.tabla}`] = { error: "no se pudo descargar " + f.pagina };
      continue;
    }
    const lectura = lecturaDeHtml(recortar(texto, f.desde));
    const deWiki = lectura.filas;
    if (!deWiki.length) {
      informe.series[`${serie}/${f.tabla}`] = { error: "la página ya no tiene una tabla reconocible: " + f.pagina };
      continue;
    }
    // En resistencia la tabla es por coche, no por piloto (ver data/titulo.js,
    // donde este mismo detalle dejaba las clases de ELMS sin campeón).
    const nuestras = f.tabla === "drivers" ? (datos.drivers || datos.cars || []) : (datos[f.tabla] || []);
    // Con las tripulaciones abiertas, como en nuestra tabla: si no, los
    // compañeros de coche salían siempre como «solo en nuestros datos».
    const r = comparar(nuestras, filasDe(f.tabla, lectura, nuestras), { tabla: f.tabla });
    if (f.tabla === "drivers") pilotosDeWiki = deWiki;
    const descuadre = f.sumaDePilotos && pilotosDeWiki ? sumaDescuadrada(pilotosDeWiki, deWiki) : null;
    if (descuadre) r.iguales = false;
    informe.revisadas++;
    if (!r.iguales) informe.desviadas++;
    informe.series[`${serie}/${f.tabla}`] = { ...r, descuadre, pagina: f.pagina, filasFuente: deWiki.length };
    tablas.push({
      fuente: f, lectura, nuestras, descuadre, iguales: r.iguales,
      tripulaciones: f.inscritos ? tripulacionesDeHtml(recortar(texto, f.inscritos)) : {},
      equipos: f.tabla === "drivers" ? equiposDeHtml(texto) : {},
    });
  }

  if (proponer) {
    const faltan = tablas.length < fuentes.length;
    const p = faltan
      ? { entrada: null, avisos: [], bloqueos: ["una de sus tablas no se pudo leer"] }
      : proponerSerie({ serie, datos, tablas, previa: AUTO[serie], curvaPrevia: CHAMPIONSHIP_HISTORY[serie], hoy,
          // Lo guardado sin año es de 2026, la primera temporada automatizada.
          nuevaTemporada: (AUTO[serie]?.temporada ?? 2026) < anioSerie || (!AUTO[serie] && anioSerie > 2026),
          resultadosPrevios: resultadosManuales(serie),
          codigoDe: (nombre) => codigos.get(`${categoriaDe[serie]}|${clave(nombre)}`) || codigoDeFila(serie, nombre) });
    if (p.bloqueos.length) bloqueadas.push({ serie, bloqueos: p.bloqueos });
    else if (p.entrada) propuestas[serie] = { ...p.entrada, temporada: anioSerie, avisos: p.avisos };
  }
}

if (proponer) {
  const nuevo = { ...AUTO };
  for (const [serie, { avisos: _avisos, ...entrada }] of Object.entries(propuestas)) nuevo[serie] = entrada;
  writeFileSync(new URL("../src/data/standings.auto.js", import.meta.url), ficheroAuto(nuevo));
  console.log(informeDePropuesta({ propuestas, bloqueadas, datosDe: (k) => TODAS[k] }));
  process.exit(informe.desviadas > 0 ? 1 : 0);
}

// Series de la app sin fuente registrada, separando «aún no» de «nunca».
for (const k of Object.keys(TODAS)) {
  if (FUENTES[k] || NO_AUTOMATIZABLES[k]) continue;
  informe.sinFuente++;
}

if (comoJson) {
  console.log(JSON.stringify(informe, null, 2));
} else {
  console.log("═══ Comprobación de clasificaciones ═══\n");
  for (const [k, r] of Object.entries(informe.series)) {
    if (r.error) { console.log(`✗ ${k.padEnd(18)} ${r.error}`); continue; }
    if (r.iguales) { console.log(`✓ ${k.padEnd(18)} coincide (${r.filasFuente} filas)`); continue; }
    console.log(`⚠ ${k.padEnd(18)} ${r.diffs.length} diferencias de puntos`);
    if (r.descuadre) console.log(`     ✗ la suma no cuadra: pilotos ${r.descuadre.pilotos}, equipos ${r.descuadre.equipos} (revisar la lectura)`);
    for (const d of r.diffs.slice(0, 8)) {
      const signo = d.delta > 0 ? "+" : "";
      console.log(`     ${d.nombre.padEnd(22)} nuestro ${String(d.nuestro).padStart(6)}  fuente ${String(d.fuente).padStart(6)}  (${signo}${d.delta})`);
    }
    if (r.diffs.length > 8) console.log(`     …y ${r.diffs.length - 8} más`);
    if (r.soloNuestros.length) console.log(`     solo en nuestros datos: ${r.soloNuestros.join(", ")}`);
    if (r.soloFuente.length) console.log(`     solo en la fuente: ${r.soloFuente.join(", ")}`);
  }
  console.log(`\nrevisadas: ${informe.revisadas} · desviadas: ${informe.desviadas}` +
              ` · temporadas cerradas: ${informe.cerradas}` +
              ` · series sin fuente registrada: ${informe.sinFuente}` +
              ` · declaradas no automatizables: ${Object.keys(NO_AUTOMATIZABLES).length}`);
}

process.exit(informe.desviadas > 0 ? 1 : 0);
}
