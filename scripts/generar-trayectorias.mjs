// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · generar-trayectorias — la carrera de cada piloto, de las tablas
//
//  Las trayectorias de driverProfiles.js se escribieron a mano y tenían
//  temporadas que el piloto no corrió («Antonelli, 2023 F3, 2.º»: ese año ganó
//  la FRECA) y títulos que no ganó. Las clasificaciones archivadas
//  (seasonArchive) sí están comprobadas: salen de Wikipedia y sus totales
//  cuadran. Este script les da la vuelta, de «quién acabó dónde en cada tabla»
//  a «dónde acabó cada piloto cada año», y lo guarda en
//  src/data/trayectorias.auto.js. La ficha usa eso para las temporadas que hay
//  en el archivo (ver data/carreraVerificada.js).
//
//  USO: node scripts/generar-trayectorias.mjs
//  Lo lanza también cerrar-temporada al archivar un año nuevo.
// ════════════════════════════════════════════════════════════════════════════
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { SEASON_ARCHIVE } from "../src/data/seasonArchive.js";
import { palabrasNombre, mismaPersona } from "../src/data/nombres.js";

// Una clase concreta manda sobre la tabla general de la misma prueba: quien
// sale en «wec_hypercar» no tiene que salir además en «wec» ese año.
const GENERAL_DE = { wec_hypercar: "wec", wec_gt3: "wec", asian_hypercar: "asian_lms", asian_lmp2: "asian_lms", asian_gt3: "asian_lms" };

/**
 * { "antonelli andrea kimi": { n: "Andrea Kimi Antonelli", t: [[año, serie, pos, pts, victorias, equipo], …] } }
 * La clave son las palabras del nombre ordenadas (palabrasNombre).
 */
export function trayectorias(archivo) {
  const porPiloto = new Map();
  for (const [serie, anios] of Object.entries(archivo)) {
    for (const [anio, tabla] of Object.entries(anios)) {
      for (const fila of tabla.drivers || tabla.cars || []) {
        if (fila.pos == null) continue;
        // En resistencia la fila es el coche: cada piloto se lleva el puesto.
        for (const nombre of String(fila.name).split(/\s*\/\s*/)) {
          const clave = palabrasNombre(nombre).join(" ");
          if (!clave.includes(" ")) continue;
          if (!porPiloto.has(clave)) porPiloto.set(clave, { n: nombre, t: [] });
          if (fila.flag && !/🏁|🏳/.test(fila.flag)) porPiloto.get(clave).b = fila.flag;
          porPiloto.get(clave).t.push([+anio, serie, fila.pos, fila.pts ?? null, fila.wins ?? 0, fila.team || ""]);
        }
      }
    }
  }
  for (const p of porPiloto.values()) {
    const clases = new Set(p.t.filter(([, s]) => GENERAL_DE[s]).map(([a, s]) => `${a}|${GENERAL_DE[s]}`));
    p.t = p.t.filter(([a, s]) => !clases.has(`${a}|${s}`)).sort((x, y) => x[0] - y[0] || x[1].localeCompare(y[1]));
  }
  return Object.fromEntries([...porPiloto].sort(([a], [b]) => a.localeCompare(b)));
}

// Categoría de la ficha para las claves que tablasDePilotos no trae (la
// general de WEC y de la Asian LMS).
const CATEGORIA_EXTRA = { wec: { cat: "WEC" }, asian_lms: { cat: "AsianLMS" }, imsa: { cat: "IMSA" } };

/**
 * Fichas para quien corrió en el Histórico y no tiene ninguna: sin ellas no
 * salía al buscarlo (Räikkönen, Mazepin, Zhou…). Van en la categoría de su
 * última temporada archivada, con `historico` = ese año. La app las carga solo
 * al buscar: son casi dos mil y no hacen falta para nada más.
 */
export function fichasHistoricas(datos, fichas, categoriaDe) {
  // Índice por palabra: solo se comparan los nombres que comparten alguna.
  const porPalabra = (nombres) => {
    const m = new Map();
    for (const n of nombres) for (const p of palabrasNombre(n)) (m.get(p) || m.set(p, []).get(p)).push(n);
    return (nombre) => palabrasNombre(nombre).flatMap((p) => m.get(p) || []).filter((n) => mismaPersona(n, nombre));
  };
  const conFicha = porPalabra(fichas.filter((f) => f.type === "piloto").map((f) => f.name));
  const fuera = [];
  // Quien está con dos nombres («Azroy Anuar» y «Azroy Hakeem Anuar») tiene una
  // sola ficha, la de su última temporada: las dos enseñarían la misma carrera.
  const ultima = new Map(Object.values(datos).map(({ n, t }) => [n, t.at(-1)[0]]));
  const delHistorico = porPalabra(ultima.keys());
  const hayOtraMejor = (n) => delHistorico(n).some((o) => ultima.get(o) > ultima.get(n) || (ultima.get(o) === ultima.get(n) && o < n));
  for (const [clave, { n, b, t }] of Object.entries(datos)) {
    if (conFicha(n).length || hayOtraMejor(n)) continue;
    const [anio, serie, pos, pts, , equipo] = t[t.length - 1];
    const cat = categoriaDe(serie);
    if (!cat) continue;
    // Todas las categorías en que corrió: buscando en Fórmula 1 tiene que
    // salir Räikkönen aunque su última temporada archivada sea en NASCAR.
    const cats = [...new Set(t.map(([, s]) => categoriaDe(s)?.cat).filter(Boolean))];
    fuera.push({ type: "piloto", code: `hist~${clave.replaceAll(" ", "")}`, name: n, team: equipo, ...cat,
      flag: b || "🏁", pts: pts ?? 0, pos, historico: anio, ...(cats.length > 1 ? { cats } : {}) });
  }
  return fuera;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const datos = trayectorias(SEASON_ARCHIVE);
  const lineas = Object.entries(datos).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  writeFileSync(new URL("../src/data/trayectorias.auto.js", import.meta.url), `// GENERADO por scripts/generar-trayectorias.mjs desde las clasificaciones
// archivadas (seasonArchive). No editar a mano: se rehace al archivar un año.
// Por piloto (palabras del nombre ordenadas): [año, serie, puesto, puntos, victorias, equipo].
export const TRAYECTORIAS = {
${lineas.join("\n")}
};
`);
  console.log(`→ src/data/trayectorias.auto.js: ${lineas.length} pilotos`);

  const { SEARCH_DATA } = await import("../src/data/searchData.js");
  const { tablasDePilotos } = await import("../src/data/tablasPilotos.js");
  const tablas = new Map(tablasDePilotos().map((x) => [x.clave, { cat: x.cat, ...(x.subcat ? { subcat: x.subcat } : {}) }]));
  const historicas = fichasHistoricas(datos, SEARCH_DATA, (k) => tablas.get(k) || CATEGORIA_EXTRA[k]);
  writeFileSync(new URL("../src/data/fichasHistoricas.auto.js", import.meta.url), `// GENERADO por scripts/generar-trayectorias.mjs: pilotos del Histórico sin
// ficha, en la categoría de su última temporada archivada. Se cargan al buscar.
export const FICHAS_HISTORICAS = [
${historicas.map((f) => `  ${JSON.stringify(f)},`).join("\n")}
];
`);
  console.log(`→ src/data/fichasHistoricas.auto.js: ${historicas.length} fichas`);
}
