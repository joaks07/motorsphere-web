// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/ligas.js — puntos y equipos de los miembros de una liga
//
//  La clasificación no se descarga: cada dispositivo puntúa las alineaciones
//  de los miembros con el mismo código y los mismos datos públicos. Lo que sí
//  es del servidor es la alineación de cada jornada y su hora, y esas ya las
//  ha filtrado él: solo hay una por fin de semana, guardada antes del cierre,
//  y las de los demás solo llegan cuando ese fin de semana ya ha cerrado.
// ════════════════════════════════════════════════════════════════════════════
import {
  buildFantasyAssets, historialDesdeServidor, revalidarHistorial, puntuarTemporada,
} from "./fantasy.js";
import {
  buildWeekends, buildEntrants, alineacionGlobalDesdeCodigos, puntuarAlineacion, resultadosOficiales,
  findesDeCategorias,
} from "./weekendFantasy.js";
import { formatoDe } from "./codigosFantasy.js";

const redondea = (n) => Math.round(n * 10) / 10;

// ── Ley del mercado (ligas con mercado) ─────────────────────────────────────
// La misma fórmula que precio_liga() en supabase/migrations/20261122_mercado.sql:
// cuantos más equipos llevan a alguien por encima de lo normal, más cuesta y
// menos puntúa. Lo normal depende de la parrilla: en una de 22 pilotos
// coincidir es corriente; en una de cien, no.
export const LEY_MERCADO = 0.25;
export const PLAZAS = { driver: 5, constructor: 2 };

/**
 * @param {number} duenos    equipos que lo llevan
 * @param {number} equipos   equipos de la liga en esa jornada
 * @param {number} plazas    5 pilotos o 2 escuderías por equipo
 * @param {number} parrilla  cuántos de su tipo se podían elegir
 * @returns {number} multiplicador del precio (≥ 1); los puntos se dividen por él
 */
export function factorPopularidad(duenos, equipos, plazas, parrilla) {
  const normal = equipos * plazas / Math.max(parrilla, 1);
  return 1 + LEY_MERCADO * Math.max(0, duenos - Math.max(1, normal));
}

/**
 * Cuántos equipos llevan a cada uno, jornada a jornada, a partir de las
 * alineaciones de todos los miembros. Solo tiene sentido con jornadas
 * cerradas, que son las que el servidor deja ver.
 * @returns {Record<string, {equipos:number, cuenta:Map<string, number>}>}
 */
export function popularidadDeLiga(filasDeTodos) {
  const porFinde = {};
  for (const f of filasDeTodos || []) {
    const id = String(f.fecha_domingo).slice(0, 10);
    const p = (porFinde[id] ||= { equipos: 0, cuenta: new Map() });
    p.equipos++;
    for (const c of [...(f.pilotos || []), ...(f.escuderias || [])]) p.cuenta.set(c, (p.cuenta.get(c) || 0) + 1);
  }
  return porFinde;
}

/**
 * Jornadas de un miembro, con su equipo y sus puntos.
 *
 * @param {string} modalidad   "f1", "global" o la de una liga personalizada
 * @param {object[]} filas     alineacion_detalle de ese miembro y esa modalidad
 * @param {string[]|null} categorias  las de una liga personalizada; null = todas
 * @param {object|null} popularidad  en las ligas con mercado, popularidadDeLiga()
 *   de todos los miembros: los puntos de cada uno se dividen por su factor
 * @returns {{puntos:number, jugadas:number, jornadas:object[]}}
 *   Cada jornada: { id, titulo, cierre, total|null, coste, elegidos:[{nombre, detalle, escuderia, capitan, pts|null}] }.
 *   total es null mientras no haya resultado oficial.
 */
export function detalleMiembro(modalidad, filas, categorias = null, popularidad = null) {
  return formatoDe(modalidad) === "f1" ? detalleF1(filas) : detalleFinde(filas, categorias, popularidad);
}

/** Año de una jornada (su id es el domingo, AAAA-MM-DD). */
export const anioDeJornada = (j) => Number(String(j.id).slice(0, 4)) || new Date(j.cierre).getUTCFullYear();

/**
 * Puntos de una temporada a partir de las jornadas de detalleMiembro: una
 * liga que sigue de un año a otro empieza cada temporada de cero.
 */
export function resumenDeTemporada(jornadas, anio) {
  const deEse = (jornadas || []).filter(j => anioDeJornada(j) === anio && j.total != null);
  return { puntos: redondea(deEse.reduce((s, j) => s + j.total, 0)), jugadas: deEse.length };
}

/** Solo el marcador: lo que necesita la clasificación. */
export function puntuarMiembro(modalidad, filas, categorias = null, popularidad = null) {
  const { puntos, jugadas } = detalleMiembro(modalidad, filas, categorias, popularidad);
  return { puntos, jugadas };
}

// F1 de temporada: el equipo sigue de una jornada a la siguiente hasta que se
// cambia, así que se recorren las jornadas, no las filas guardadas.
function detalleF1(filas) {
  const assets = buildFantasyAssets();
  const p = puntuarTemporada(revalidarHistorial(historialDesdeServidor(filas, assets), assets), assets);
  const jornadas = p.porJornada.map(j => {
    const puntosDe = new Map(j.activos.map(a => [a.asset.id, a.total]));
    const elegidos = Object.entries(j.lineup)
      .filter(([plaza, id]) => plaza !== "capitan" && id)
      .map(([, id]) => assets.porId.get(id))
      .filter(Boolean)
      .map(a => ({
        nombre: a.nombre,
        detalle: a.tipo === "driver" ? a.equipo : "F1",
        escuderia: a.tipo !== "driver",
        capitan: a.id === j.lineup.capitan,
        pts: j.pendiente ? null : (puntosDe.get(a.id) ?? 0),
      }));
    return {
      id: j.jornada.finde || String(j.jornada.ronda),
      titulo: `${j.jornada.flag} ${j.jornada.gp}`,
      cierre: j.jornada.cierre,
      total: j.pendiente ? null : j.total,
      coste: j.coste || 0,
      elegidos,
    };
  });
  return { puntos: p.total, jugadas: p.jugadas, jornadas };
}

// Fin de semana (Global o personalizada): cada fin de semana es una partida
// aparte. Solo puntúan las carreras con resultado oficial: las que cada uno
// apunta a mano en su dispositivo no son un dato compartido.
function detalleFinde(filas, categorias, popularidad) {
  const weekends = findesDeCategorias(buildWeekends(), categorias);
  let puntos = 0, jugadas = 0;
  const jornadas = [];
  for (const f of filas || []) {
    const w = weekends.find(x => x.id === String(f.fecha_domingo).slice(0, 10));
    if (!w) continue;
    const entrants = buildEntrants(w, { soloInscritos: false });
    const lineup = alineacionGlobalDesdeCodigos(f, entrants);
    const p = puntuarAlineacion(lineup, entrants, resultadosOficiales(w), w);
    const conResultado = !!p?.conResultado;
    // Ley del mercado: cada elegido puntúa menos cuantos más lo llevaban.
    const pop = popularidad?.[w.id];
    if (p && pop) {
      const parrilla = {
        driver: new Set(entrants.pilotos.map(a => a.codigo)).size,
        constructor: entrants.equipos.length,
      };
      for (const x of p.filas) {
        x.factor = factorPopularidad(pop.cuenta.get(x.asset.codigo) || 1, pop.equipos, PLAZAS[x.asset.tipo], parrilla[x.asset.tipo]);
        x.total = redondea(x.total / x.factor);
      }
      p.total = redondea(p.filas.reduce((s, x) => s + x.total, 0));
    }
    if (conResultado) { puntos += p.total; jugadas++; }
    jornadas.push({
      id: w.id,
      titulo: [...new Set(w.eventos.map(e => e.name))].slice(0, 2).join(" · "),
      cierre: w.cierre,
      total: conResultado ? p.total : null,
      coste: 0,
      elegidos: (p?.filas || []).map(x => ({
        nombre: x.asset.nombre,
        detalle: x.asset.categoria,
        escuderia: x.asset.tipo !== "driver",
        capitan: x.esCapitan,
        pts: conResultado ? x.total : null,
        factor: x.factor > 1 ? x.factor : null,
      })),
    });
  }
  jornadas.sort((a, b) => a.cierre - b.cierre);
  return { puntos: redondea(puntos), jugadas, jornadas };
}
