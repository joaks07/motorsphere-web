// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/fichaCircuito.js — presentar los datos de la ficha técnica
//
//  Separado del componente para poder probarlo, y de fichasCircuitos.js para no
//  cargar 127 KB de datos en quien solo necesita estas funciones.
// ════════════════════════════════════════════════════════════════════════════

/** Una fecha a mediodía: a medianoche, según el huso, caería en el día anterior. */
const aFecha = (valor) => new Date(`${valor}T12:00:00`);

/** «14 abr 1929», «ago 1921» o «1948», según lo que se sepa. */
export function fechaLegible(valor, lang) {
  if (!valor) return null;
  const partes = String(valor).split("-");
  if (partes.length === 1) return partes[0];
  if (partes.length === 2) {
    return aFecha(`${valor}-15`).toLocaleDateString(lang, { month: "short", year: "numeric" });
  }
  return aFecha(valor).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });
}

/** Día y mes de una cita del calendario. */
export const diaLegible = (valor, lang) =>
  aFecha(valor).toLocaleDateString(lang, { day: "numeric", month: "short" });

/** Años de uso de una variante: «2011–», «1995–2003» o «» si no consta. */
export function aniosDe(variante) {
  if (!variante?.desde) return "";
  return `${variante.desde}–${variante.hasta || ""}`;
}

const MARGEN_LONGITUD = 0.12;

/** Kilómetros de un texto como «5.891 km»; null si no hay número. */
const kmDe = (texto) => {
  const n = parseFloat(String(texto || "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/**
 * La variante en uso que corresponde a la ficha.
 *
 * Silverstone tiene cuatro a la vez. Se elige la más parecida a la longitud del
 * circuito: la primera del artículo no siempre es la que se corre. Si ninguna en
 * uso se parece, se mira también en las demás: el artículo de VIR da por cerrado
 * en 1974 el trazado completo que se sigue usando.
 */
export function varianteActual(ficha, circuito) {
  const lista = ficha?.variantes || [];
  const enUso = lista.filter((v) => !v.hasta);
  const candidatas = enUso.length ? enUso : lista;
  if (!candidatas.length) return null;
  const nuestra = kmDe(circuito?.length);
  if (nuestra == null) return candidatas[0];
  const masParecida = (grupo) => grupo.reduce((mejor, v) => (Math.abs(v.km - nuestra) < Math.abs(mejor.km - nuestra) ? v : mejor));
  const elegida = masParecida(candidatas);
  return Math.abs(elegida.km - nuestra) / nuestra > MARGEN_LONGITUD ? masParecida(lista) : elegida;
}

/** Citas en orden, cada una marcada como disputada o por disputar. */
export function citasDe(ficha, ahora = new Date()) {
  const hoy = ahora.toISOString().slice(0, 10);
  return [...(ficha?.carreras || [])]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((c) => ({ ...c, disputada: c.fecha < hoy }));
}

/** Años del calendario que aparecen en las citas: las series de invierno cruzan dos. */
export function anioDeCalendario(citas) {
  const anios = [...new Set(citas.map((c) => c.fecha.slice(0, 4)))].sort();
  if (!anios.length) return "";
  return anios.length > 1 ? `${anios[0]}–${anios.at(-1).slice(2)}` : anios[0];
}

/** Bandera de un código de país de dos letras. */
export const banderaDeIso = (iso) => (/^[A-Z]{2}$/.test(iso || "")
  ? String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
  : "🏁");
