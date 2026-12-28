// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Idiomas del Feed de noticias
//  Los códigos deben existir también en la lista blanca de api/news.js (hay un
//  test que lo comprueba). La selección se guarda en las preferencias.
// ════════════════════════════════════════════════════════════════════════════

// Elegidos por dónde está la mejor cobertura de motor, no por número de
// hablantes: la prensa italiana manda en Ferrari y Ducati, la británica en F1,
// la española en MotoGP, la alemana en DTM y resistencia.
export const IDIOMAS = [
  { code:"es", label:"Español",  flag:"🇪🇸" },
  { code:"en", label:"English",  flag:"🇬🇧" },
  { code:"it", label:"Italiano", flag:"🇮🇹" },
  { code:"fr", label:"Français", flag:"🇫🇷" },
  { code:"de", label:"Deutsch",  flag:"🇩🇪" },
  { code:"pt", label:"Português",flag:"🇵🇹" },
];

// Los idiomas que entran en la mezcla global. Cada uno es una petición más a la
// API por cada refresco, así que la lista se mantiene corta a propósito.
export const IDIOMAS_MEZCLA = ["es", "en", "it", "de"];

export const MEZCLA = "mix";

export const esIdiomaValido = (c) => IDIOMAS.some(i => i.code === c);

// Idioma inicial: el del navegador si está soportado, español si no.
export function idiomaPorDefecto() {
  const preferidos = typeof navigator !== "undefined"
    ? [navigator.language, ...(navigator.languages || [])]
    : [];
  for (const p of preferidos) {
    const base = String(p || "").slice(0, 2).toLowerCase();
    if (esIdiomaValido(base)) return base;
  }
  return "es";
}
