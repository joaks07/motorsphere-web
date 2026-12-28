// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · services/wikimedia.js — imágenes reales con licencia libre
//  Consulta la API pública de Wikipedia en tiempo de ejecución: las URLs de
//  imagen provienen de la respuesta de la API (nunca se inventan/adivinan) y
//  el material de Wikimedia Commons es de licencia libre (CC) con atribución.
//  Flujo: búsqueda de título (es → en como fallback) → resumen con thumbnail.
//  Caché en localStorage 7 días, incluidos los resultados negativos.
//  Solo se usa para pilotos y circuitos: los nombres de equipos son demasiado
//  ambiguos en búsqueda por título (p. ej. "Red Bull" → la marca de bebidas).
// ════════════════════════════════════════════════════════════════════════════

import { getJSON as pideJSON } from "./fetchConTimeout.js";

const CACHE_PREFIX = "ms_wiki_";
const CACHE_TTL_MS = 7 * 24 * 3600 * 1000;

/** @param {string} url */

/** @param {string} key */
function cacheRead(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_PREFIX + key) || "null");
    if (!raw || Date.now() - raw.ts > CACHE_TTL_MS) return null;
    return raw;
  } catch { return null; }
}
/** @param {string} key @param {object|null} value */
function cacheWrite(key, value) {
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), value })); }
  catch { /* sin espacio — no crítico */ }
}

const PLAZO = 6000;

/** Quita el HTML que Commons devuelve dentro de sus campos de metadatos. */
export function soloTexto(html) {
  if (!html) return null;
  return String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim() || null;
}

/**
 * Autoría y licencia del archivo de Commons.
 *
 * La API de resumen da la miniatura pero NO dice de quién es la foto ni bajo
 * qué licencia está, y casi todo Commons es CC BY o CC BY-SA, que obligan a
 * nombrar al autor. Hay que preguntarlo aparte.
 *
 * Si falla devuelve null y la ficha enseña solo el enlace al artículo: es
 * menos de lo que pide la licencia, pero es lo que hay sin inventar un autor.
 */
async function creditosDe(lang, titulo) {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
      `&prop=imageinfo&iiprop=extmetadata&generator=images&gimlimit=1` +
      `&titles=${encodeURIComponent(titulo)}`;
    const json = await pideJSON(url, { timeoutMs: PLAZO });
    const paginas = json?.query?.pages;
    if (!paginas) return null;
    const meta = Object.values(paginas)[0]?.imageinfo?.[0]?.extmetadata;
    if (!meta) return null;
    return {
      autor: soloTexto(meta.Artist?.value),
      licencia: soloTexto(meta.LicenseShortName?.value),
      licenciaUrl: soloTexto(meta.LicenseUrl?.value),
    };
  } catch {
    return null;   // la imagen se sigue mostrando con el enlace al artículo
  }
}

/**
 * @param {string} query @param {string} lang
 * @returns {Promise<{src:string, page:string, title:string, autor:string|null,
 *                    licencia:string|null, licenciaUrl:string|null}|null>}
 */
async function lookupIn(query, lang) {
  const search = await pideJSON(
    `https://${lang}.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(query)}&limit=1`,
    { timeoutMs: PLAZO });
  const key = search?.pages?.[0]?.key;
  if (!key) return null;
  const summary = await pideJSON(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(key)}`,
    { timeoutMs: PLAZO });
  if (!summary?.thumbnail?.source) return null;

  const titulo = summary.title || key;
  const creditos = await creditosDe(lang, titulo);
  return {
    src: summary.thumbnail.source,
    page: summary.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${key}`,
    title: titulo,
    autor: creditos?.autor || null,
    licencia: creditos?.licencia || null,
    licenciaUrl: creditos?.licenciaUrl || null,
  };
}

/**
 * Busca la imagen de Wikipedia para una entidad (piloto o circuito).
 * Devuelve null si no hay artículo o no tiene imagen — la UI mantiene su
 * avatar/trazado actual como fallback.
 * @param {string} query  Nombre de la entidad, p. ej. "Kimi Antonelli"
 * @returns {Promise<{src:string, page:string, title:string}|null>}
 */
export async function fetchWikiImage(query) {
  if (!query?.trim()) return null;
  const cached = cacheRead(query);
  if (cached) return cached.value;

  try {
    const result = (await lookupIn(query, "es")) || (await lookupIn(query, "en"));
    cacheWrite(query, result);
    return result;
  } catch {
    return null; // error de red: no cacheamos el fallo, se reintentará
  }
}
