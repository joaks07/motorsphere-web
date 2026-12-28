// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/seasonArchive.js
//  Clasificaciones completas de temporadas ya cerradas. El palmarés (campeón
//  por año) vive en CHAMPIONS_HISTORY; aquí van las tablas enteras.
//
//  Este módulo se carga con import dinámico desde la pestaña Histórico, así que
//  puede crecer sin afectar al bundle inicial ni al chunk de Standings.
//
//  Formato — la clave de serie es la misma de STANDINGS_DATA (ver seriesKeys.js)
//  y las filas usan la misma forma que la temporada en curso, para que se
//  rendericen con las tablas existentes sin adaptadores:
//
//    export const SEASON_ARCHIVE = {
//      f1: {
//        2025: {
//          rounds: 24,
//          source: "formula1.com — clasificación final 2025",
//          drivers: [
//            { pos:1, name:"Oscar Piastri", team:"McLaren", flag:"🇦🇺", pts:412, wins:7 },
//          ],
//          teams: [
//            { pos:1, name:"McLaren", flag:"🇬🇧", pts:721, wins:12, color:"#FF8000" },
//          ],
//        },
//      },
//    };
//
//  `teams` es opcional. Los puntos sin verificar van como `pts:null` (la tabla
//  los muestra como "—"), nunca inventados.
// ════════════════════════════════════════════════════════════════════════════

import { ARCHIVO_AUTO } from "./seasonArchive.auto.js";

// Lo escrito a mano y lo que guarda scripts/cerrar-temporada.mjs al acabar
// cada temporada. Si los dos tienen el mismo año de una serie, manda el manual.
const MANUAL = {};
export const SEASON_ARCHIVE = Object.fromEntries(
  [...new Set([...Object.keys(ARCHIVO_AUTO), ...Object.keys(MANUAL)])]
    .map(serie => [serie, { ...(ARCHIVO_AUTO[serie] || {}), ...(MANUAL[serie] || {}) }]));

// Años con clasificación completa archivada, de más reciente a más antiguo.
export function archivedYears(seriesKey) {
  return Object.keys(SEASON_ARCHIVE[seriesKey] || {})
    .map(Number)
    .sort((a, b) => b - a);
}

export function getArchivedSeason(seriesKey, year) {
  return SEASON_ARCHIVE[seriesKey]?.[year] || null;
}
