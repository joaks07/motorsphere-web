// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/fichasDesdeClasificacion.js — fichas al día sin mantenerlas
//
//  searchData guardaba una copia de los puntos y el equipo de cada piloto, y la
//  copia se quedaba atrás en cuanto se actualizaba la clasificación. Aquí esos
//  datos salen de la clasificación, y quien aparece en ella sin tener ficha
//  (sustitutos, invitados, campeonatos nacionales) entra con los datos que hay.
// ════════════════════════════════════════════════════════════════════════════
import { claveNombre, codigoDeFila } from "./nombres.js";

const BANDERA_GENERICA = new Set(["🏳️", "🏁", ""]);
const tieneEquipo = (equipo) => !!equipo && equipo !== "—";

/** Una fila puede ser una pareja («Tsuboi / Yamashita»): cada uno tiene su ficha. */
const nombresDe = (fila) => (fila.name || "").split(" / ").map((n) => n.trim()).filter(Boolean);

/**
 * @param {Array<object>} fichas  fichas escritas a mano
 * @param {Array<{cat:string, subcat:string|null, clave:string, datos:object}>} tablas
 * @param {Array<{cat:string, subcat:string|null, clave:string, anio:number, datos:object}>} [proximas]
 *   parrillas de la temporada siguiente (tablasPilotos.parrillasDePilotos)
 * @returns {Array<object>} las fichas actualizadas, más las que faltaban
 */
export function sincronizarFichas(fichas, tablas, proximas = [], temporadaEnCurso = -Infinity) {
  const salida = fichas.map((f) => (f.type === "piloto" ? { ...f } : f));
  const indice = new Map();
  const llave = (cat, subcat, nombre) => `${cat}|${subcat || ""}|${claveNombre(nombre)}`;
  for (const f of salida) {
    if (f.type === "piloto") indice.set(llave(f.cat, f.subcat, f.name), f);
  }

  for (const { cat, subcat, clave, datos } of tablas) {
    for (const fila of datos.drivers) {
      for (const nombre of nombresDe(fila)) {
        // Una ficha sin subcategoría vale para cualquiera de las de su serie.
        const ficha = indice.get(llave(cat, subcat, nombre)) || indice.get(llave(cat, null, nombre));
        if (ficha) {
          if (typeof fila.pts === "number") ficha.pts = fila.pts;
          if (tieneEquipo(fila.team)) ficha.team = fila.team;
          if (BANDERA_GENERICA.has(ficha.flag) && fila.flag) ficha.flag = fila.flag;
          continue;
        }
        const nueva = {
          type: "piloto", code: codigoDeFila(clave, nombre), name: nombre,
          team: tieneEquipo(fila.team) ? fila.team : "", cat, ...(subcat ? { subcat } : {}),
          flag: fila.flag || "🏁", pts: fila.pts ?? 0,
        };
        salida.push(nueva);
        indice.set(llave(cat, subcat, nombre), nueva);
      }
    }
  }
  // Parrillas de la temporada siguiente: dan de alta. Quien ya tiene ficha en
  // esa categoría se queda con sus datos de la temporada en curso (sus puntos
  // y su equipo son los de ahora, no los del año que viene)... salvo que esa
  // temporada ya haya empezado (`temporadaEnCurso`): entonces su equipo es el
  // de la parrilla, y los puntos siguen siendo los del año cerrado.
  for (const { cat, subcat, clave, anio, datos } of proximas) {
    for (const fila of datos.drivers) {
      const nombre = fila.name;
      const ya = indice.get(llave(cat, subcat, nombre)) || indice.get(llave(cat, null, nombre));
      if (ya) {
        if (anio <= temporadaEnCurso && tieneEquipo(fila.team)) ya.team = fila.team;
        continue;
      }
      const nueva = {
        type: "piloto", code: codigoDeFila(clave, nombre), name: nombre,
        team: tieneEquipo(fila.team) ? fila.team : "", cat, ...(subcat ? { subcat } : {}),
        flag: fila.flag || "🏁", pts: 0, debut: anio,
      };
      salida.push(nueva);
      indice.set(llave(cat, subcat, nombre), nueva);
    }
  }
  return separarParejas(salida, indice, llave);
}

// Una ficha que es un coche («Kévin Estre / Laurens Vanthoor», «Sho Tsuboi /
// Kenta Yamashita») no es de nadie: buscando a Vanthoor salía el coche. Cada
// piloto se queda con su ficha, la que ya tenía o una nueva con los datos del
// coche, y la del coche desaparece.
function separarParejas(salida, indice, llave) {
  const fuera = [];
  for (const f of salida) {
    if (f.type !== "piloto" || !/\s\/\s/.test(f.name || "")) { fuera.push(f); continue; }
    for (const nombre of f.name.split("/").map((n) => n.trim()).filter(Boolean)) {
      if (indice.get(llave(f.cat, f.subcat, nombre)) || indice.get(llave(f.cat, null, nombre))) continue;
      const nueva = { ...f, code: `${f.cat.toLowerCase()}~${claveNombre(nombre)}`, name: nombre };
      fuera.push(nueva);
      indice.set(llave(f.cat, f.subcat, nombre), nueva);
    }
  }
  return fuera;
}

/**
 * Marca como retirado a quien Wikipedia presenta así (retirados.auto.js) y da
 * ficha al retirado que solo está en el Histórico, en la categoría de su
 * última temporada.
 * @param {Array<object>} fichas
 * @param {Record<string, {name:string, pagina:string, ultima:{anio:number, serie:string, team?:string}}>} retirados
 * @param {(clave:string) => ({cat:string, subcat:string|null}|null)} categoriaDe
 */
export function marcarRetirados(fichas, retirados, categoriaDe) {
  const salida = fichas.map((f) => (f.type === "piloto" && retirados[claveNombre(f.name)]
    ? { ...f, retirado: retirados[claveNombre(f.name)].ultima, paginaWiki: retirados[claveNombre(f.name)].pagina } : f));
  const conFicha = new Set(salida.filter((f) => f.type === "piloto").map((f) => claveNombre(f.name)));
  for (const [k, r] of Object.entries(retirados)) {
    if (conFicha.has(k)) continue;
    const donde = categoriaDe(r.ultima.serie);
    if (!donde) continue;
    salida.push({
      type: "piloto", code: codigoDeFila(r.ultima.serie, r.name), name: r.name, team: r.ultima.team || "",
      cat: donde.cat, ...(donde.subcat ? { subcat: donde.subcat } : {}), flag: r.flag || "🏁", pts: null,
      retirado: r.ultima, paginaWiki: r.pagina,
    });
    conFicha.add(k);
  }
  return salida;
}
