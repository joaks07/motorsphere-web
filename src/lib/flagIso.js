// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · flagIso — bandera-emoji ↔ código ISO ↔ nombre de país
//  Compartido entre Flag.jsx (accesibilidad/CDN) y cualquier pantalla que
//  necesite el nombre de país traducido a partir de un emoji de bandera.
// ════════════════════════════════════════════════════════════════════════════

// El emoji de bandera son dos "regional indicator symbols"; restarles el origen
// del bloque devuelve el código ISO de dos letras (🇮🇹 → "it").
export function isoFromEmoji(flag) {
  if (!flag) return null;
  const cps = [...flag.trim()].map(c => c.codePointAt(0));
  if (cps.length !== 2 || cps.some(c => c < 0x1F1E6 || c > 0x1F1FF)) return null;
  return cps.map(c => String.fromCharCode(c - 0x1F1E6 + 97)).join("");
}

// Nombre de país traducido a partir de un emoji de bandera, con caché por
// (idioma, iso). Reserva al propio emoji si no hay ISO reconocible.
const cacheDisplayNames = new Map();
const cachePaises = new Map();
export function countryNameFromFlag(flag, lang = "es") {
  const iso = isoFromEmoji(flag);
  if (!iso) return flag || "";
  const clave = `${lang}:${iso}`;
  if (cachePaises.has(clave)) return cachePaises.get(clave);
  let dn = cacheDisplayNames.get(lang);
  if (!dn) {
    try { dn = new Intl.DisplayNames([lang], { type: "region" }); }
    catch { dn = null; }
    cacheDisplayNames.set(lang, dn);
  }
  const nombre = dn?.of(iso.toUpperCase()) || iso.toUpperCase();
  cachePaises.set(clave, nombre);
  return nombre;
}
