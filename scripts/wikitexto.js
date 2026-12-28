// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/wikitexto.js — leer tablas del código de Wikipedia
//
//  El resto de scripts lee el HTML ya montado, a una petición por página. Para
//  la carrera de quinientos pilotos eso son quinientas peticiones; el código
//  fuente se puede pedir de veinte en veinte. A cambio hay que deshacer aquí
//  las plantillas, los enlaces y las celdas combinadas.
//
//  Sin red: solo texto → filas. Quien lo usa es trayectorias-previas.js.
// ════════════════════════════════════════════════════════════════════════════

const ENTIDADES = { nbsp: " ", ndash: "–", mdash: "—", amp: "&", lt: "<", gt: ">", quot: '"', times: "×", thinsp: " ", ensp: " ", emsp: " " };

/** Los parámetros sin nombre de una plantilla («a|b|c=1» → ["a", "b"]). */
const sinNombre = (partes) => partes.filter((p) => !/^\s*[\w -]+\s*=/.test(p)).map((p) => p.trim());

// Plantillas cuyo texto visible es su primer parámetro, y las que enseñan otro.
const PRIMERO = /^(nowrap|nobr|small|smaller|big|abbr|abbrlink|tooltip|nobold|center|centre|resize|font|midsize|mvar|nts|ntsh|number table sorting|yes|no|partial|won|nom|sortname dab|vert header|vertical header|rotate|rh|kbd|lang-?\w*|langx?|f1|motogp|moto2|moto3|gp2|gp3|formnum|formatnum|not a typo|sic|linktext|avoid wrap|nowrap begin|align|left|right|small block|noitalic|hs|val|0)$/i;
const VACIA = /^(flag ?icon|flagdeco|flagicon image|fia flag|flag|ntsh|sfn|efn|refn|ref|cite|citation|dagger|double[- ]?dagger|ddagger|note|notetag|ref label|snd|clear|legend|anchor|hidden|citation needed|cn|when|update after|increase|decrease|steady|won|loss|break|spaces?|pad|color ?box|unreferenced|r|rp|br|\?|dts?)\b/i;

function plantilla(cuerpo) {
  const partes = cuerpo.split("|");
  const nombre = partes[0].trim().replace(/_/g, " ");
  const args = sinNombre(partes.slice(1));
  const n = nombre.toLowerCase();
  if (/^(gold|silver|bronze)\s*(medal)?\s*0?(\d*)$/.test(n)) {
    const [, metal, , num] = /^(gold|silver|bronze)\s*(medal)?\s*0?(\d*)$/.exec(n);
    return num || String({ gold: 1, silver: 2, bronze: 3 }[metal]);
  }
  if (/^(font color|color|colour|background color|bg|fontcolor|font colour)$/.test(n)) return args.at(-1) || "";
  if (/^(sort|hs|sortname)$/.test(n)) return n === "sortname" ? args.slice(0, 2).join(" ") : args.at(-1) || "";
  if (/^(small|nowrap|nobr)/.test(n)) return args.join(" ");
  if (/^(ill|interlanguage link)/.test(n)) return args[0] || "";
  if (/^(n\/a|na|dunno|tba|tbd|nc|dnq|dns|dnf|dsq)$/.test(n)) return args[0] || nombre;
  if (/^(ordinal|ord)$/.test(n)) return args[0] || "";
  // Las de temporada: {{F1|2001}}, {{MGP|2012|Moto2}}, {{FE|2016–17}}. El
  // segundo parámetro solo cambia a qué página enlazan.
  if (/^\d{4}(\s*[-–/]\s*\d{2,4})?$/.test(args[0] || "")) return args[0];
  if (n === "nbhyph") return "-";
  if (/^(plainlist|ubl|unbulleted list|flatlist|hlist|bulleted list)$/.test(n)) return args.join(" / ").replace(/\n?\s*\*\s*/g, " / ").replace(/^ \/ /, "");
  if (VACIA.test(n)) return "";
  if (PRIMERO.test(n)) return args[0] || "";
  return args.length === 1 && args[0].length < 40 ? args[0] : "";
}

/** Texto limpio: sin comentarios, referencias, plantillas, enlaces ni formato. Conserva los saltos de línea. */
export function limpiar(wikitexto) {
  let s = String(wikitexto || "").replace(/\r/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref\b[^>]*\/>/gi, "").replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<br\s*\/?>/gi, " / ");
  // Enlaces antes que plantillas: dentro de una plantilla su barra partiría los parámetros.
  const enlaces = (t) => t.replace(/\[\[(?:File|Image|Archivo):(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, "")
    .replace(/\[\[(?:[^[\]|]*\|)?([^[\]|]*)\]\]/g, "$1");
  // {{!}} es una barra que no separa parámetros: se repone al final.
  s = enlaces(s.replace(/\{\{!\}\}/g, "\u0001"));
  for (let i = 0; i < 12 && /\{\{[^{}]*\}\}/.test(s); i++) s = s.replace(/\{\{([^{}]*)\}\}/g, (_, c) => plantilla(c));
  return enlaces(s.replaceAll("\u0001", "|"))
    .replace(/\[https?:\/\/\S+ ([^\]]*)\]/g, "$1").replace(/\[https?:\/\/\S+\]/g, "")
    .replace(/<\/?(small|big|span|div|nowiki|center|b|i|u|s|abbr|font|sub|p|code)\b[^>]*>/gi, "")
    .replace(/'{2,}/g, "")
    .replace(/&(\w+);/g, (m, e) => ENTIDADES[e] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}

const ATRIBUTO = /^[^|[\]]*?(?:=|^\s*(?:nowrap|scope|align|style|class|rowspan|colspan)\b)[^|]*$/i;

function celda(texto, cabecera) {
  const i = texto.indexOf("|");
  let attrs = "", t = texto;
  // Delante de la barra van los atributos, o nada («| |[[Kawasaki]]»).
  if (i >= 0 && (!texto.slice(0, i).trim() || ATRIBUTO.test(texto.slice(0, i)))) { attrs = texto.slice(0, i); t = texto.slice(i + 1); }
  const span = (n) => Math.min(60, Math.max(1, parseInt(new RegExp(`${n}\\s*=\\s*["']?\\s*(\\d+)`, "i").exec(attrs)?.[1] || "1", 10)));
  return { t: t.replace(/\s+/g, " ").trim(), cabecera, col: span("colspan"), fil: span("rowspan") };
}

/** Reparte las celdas combinadas: cada fila queda con una celda por columna. */
function rejilla(filas) {
  const salida = [];
  const pendientes = [];   // por columna: { celda, quedan }
  for (const fila of filas) {
    const linea = [];
    let c = 0;
    const arrastrar = () => { while (pendientes[c]?.quedan > 0) { linea[c] = pendientes[c].celda; pendientes[c].quedan--; c++; } };
    for (const x of fila) {
      arrastrar();
      for (let k = 0; k < x.col; k++) {
        linea[c] = x;
        pendientes[c] = { celda: x, quedan: x.fil - 1 };
        c++;
      }
    }
    arrastrar();
    // Lo que venía combinado de más arriba y queda a la derecha del hueco.
    for (let k = c; k < pendientes.length; k++) if (pendientes[k]?.quedan > 0) { linea[k] = pendientes[k].celda; pendientes[k].quedan--; }
    salida.push(linea);
  }
  return salida;
}

/**
 * Las tablas del artículo, en orden, cada una con los títulos de las secciones
 * en las que está. Una tabla dentro de otra (la clasificación con la leyenda al
 * lado) sale como una más: la de fuera solo la coloca en la página.
 * @returns {Array<{ secciones:string[], titulo:string, filas:Array<Array<{t:string, cabecera:boolean}>> }>}
 */
export function tablasDeWikitexto(wikitexto) {
  const lineas = limpiar(wikitexto).split("\n");
  const tablas = [];
  const secciones = [];
  const abiertas = [];
  let tabla = null;
  const cerrarFila = () => { if (tabla.fila.length) tabla.crudas.push(tabla.fila); tabla.fila = []; };
  const cerrarTabla = () => {
    cerrarFila();
    tablas.push({ secciones: tabla.secciones, titulo: tabla.titulo, filas: rejilla(tabla.crudas) });
    tabla = abiertas.pop() || null;
  };
  for (const cruda of lineas) {
    const l = cruda.trim();
    const h = /^(={2,6})\s*(.*?)\s*\1$/.exec(l);
    if (h) {
      while (tabla) cerrarTabla();               // alguna quedó sin cerrar
      secciones.length = h[1].length - 2; secciones[h[1].length - 2] = h[2];
      continue;
    }
    if (/^:*\{\|/.test(l)) {
      if (tabla) abiertas.push(tabla);
      tabla = { secciones: secciones.filter(Boolean), titulo: "", crudas: [], fila: [] };
      continue;
    }
    if (!tabla) continue;
    if (/^\|\}/.test(l)) { cerrarTabla(); continue; }
    if (l.startsWith("|+")) { tabla.titulo = celda(l.slice(2), true).t; continue; }
    if (l.startsWith("|-")) { cerrarFila(); continue; }
    if (l.startsWith("!")) { for (const c of l.slice(1).split(/!!|\|\|/)) tabla.fila.push(celda(c, true)); continue; }
    if (l.startsWith("|")) { for (const c of l.slice(1).split("||")) tabla.fila.push(celda(c, false)); continue; }
    if (tabla.fila.length && l) { const u = tabla.fila.at(-1); u.t = `${u.t} ${l}`.trim(); }
  }
  return tablas;
}
