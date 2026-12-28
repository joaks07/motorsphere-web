// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/equiposAlDia.js — la ficha de equipo, al día
//
//  teamProfiles.js se escribió a mitad de 2026: sus números de la temporada,
//  sus pilotos y la línea de 2026 de su historia se quedaron en aquella
//  ronda. Aquí salen de la clasificación: con la temporada cerrada, su
//  resultado final (y el título, si lo ganó); con la parrilla del año
//  siguiente publicada, sus pilotos de ese año. La historia escrita se
//  conserva; lo que se sabe se añade.
// ════════════════════════════════════════════════════════════════════════════
import { getTeamProfile } from "./teamProfiles.js";
import { STANDINGS_DATA } from "./standings.js";
import { SERIES_KEY } from "./seriesKeys.js";
import { PARRILLAS, ANIO_PARRILLAS } from "./parrillas.auto.js";
import { claveNombre, enLista } from "./nombres.js";
import { temporadaDeDatos } from "./temporadaDeDatos.js";
import { TEMPORADA } from "../config/temporada.js";

/** ¿Es el mismo equipo? «Red Bull» / «Red Bull Racing», «HAAS» / «Haas». */
export function mismoEquipo(a, b) {
  const x = claveNombre(a || ""), y = claveNombre(b || "");
  if (!x || !y) return false;
  return x === y || (x.length > 3 && y.length > 3 && (x.includes(y) || y.includes(x)));
}

// Sumar los podios de cada piloto cuenta el mismo coche dos o tres veces, y la
// tabla de equipos de estas series no los trae: no se enseñan.
const CON_TRIPULACION = new Set(["wec", "imsa", "gtws", "supergt"]);

const apellido = (n) => n.split(" / ")[0].trim().split(/\s+/).slice(1).join(" ") || n;

/**
 * @param {string} name     nombre del equipo en la tabla
 * @param {string} series   categoría de la interfaz (F1, MotoGP…)
 */
export function perfilEquipoAlDia(name, series) {
  const escrito = getTeamProfile(name, series);
  if (!escrito) return null;
  const clave = SERIES_KEY[series];
  const d = clave ? STANDINGS_DATA[clave] : null;
  let p = escrito;
  const anio = temporadaDeDatos(d);
  const fila = d?.teams?.find((t) => mismoEquipo(t.name, name));
  if (d && fila && anio < TEMPORADA && d.done >= d.rounds) {
    const suyos = (d.drivers || []).filter((x) => mismoEquipo(x.team, name));
    const podios = suyos.reduce((s, x) => s + (x.podiums || 0), 0);
    const campeonEquipos = fila.pos === 1;
    // En resistencia el título es de la tripulación: comparten el primer puesto.
    const campeones = suyos.filter((x) => x.pos === 1);
    const campeonPilotos = campeones.length > 0;
    const ya = (escrito.history || []).some((h) => h.year === anio && (h.note || "").includes("🏆"));
    const nota = [`${fila.pos}.º`, fila.pts != null ? `${fila.pts} pts` : "",
      fila.wins ? `${fila.wins} ${fila.wins === 1 ? "victoria" : "victorias"}` : "",
      campeonEquipos ? "campeón de equipos 🏆" : "", campeonPilotos ? `título de pilotos con ${enLista(campeones.map((x) => x.name))} 🏆` : "",
    ].filter(Boolean).join(" · ");
    p = {
      ...escrito,
      champ: {
        constructors: (escrito.champ?.constructors || 0) + (campeonEquipos && !ya ? 1 : 0),
        pilots: (escrito.champ?.pilots || 0) + (campeonPilotos && !ya ? 1 : 0),
      },
      stats2026: { wins: fila.wins ?? escrito.stats2026?.wins, podiums: CON_TRIPULACION.has(clave) ? undefined : podios || escrito.stats2026?.podiums, pts: fila.pts ?? escrito.stats2026?.pts },
      drivers2026: suyos.length ? suyos.map((x) => apellido(x.name)) : escrito.drivers2026,
      history: [...(escrito.history || []).filter((h) => h.year !== anio), { year: anio, note: nota }],
    };
  }
  // La parrilla del año siguiente, si está publicada y el equipo sale en ella.
  const parrilla = clave ? PARRILLAS[clave]?.pilotos : null;
  const nuevos = (parrilla || []).filter((x) => mismoEquipo(x.team, name));
  if (nuevos.length) {
    const lista = nuevos.map((x) => apellido(x.name));
    p = {
      ...p, drivers2026: lista, pilotosDe: ANIO_PARRILLAS,
      history: [...(p.history || []).filter((h) => h.year !== ANIO_PARRILLAS),
        { year: ANIO_PARRILLAS, note: `Pilotos: ${nuevos.map((x) => x.name).join(", ")}` }],
    };
  }
  return p;
}
