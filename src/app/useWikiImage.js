// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useWikiImage — hook para imágenes de Wikipedia en fichas
//  Envuelve services/wikimedia.js. Devuelve null mientras carga o si no hay
//  imagen, así el componente mantiene su avatar/fallback sin parpadeos.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect } from "react";
import { fetchWikiImage } from "../services/wikimedia.js";

/**
 * @param {string|null|undefined} query  Nombre a buscar (null/vacío desactiva el hook)
 * @returns {{src:string, page:string, title:string}|null}
 */
export function useWikiImage(query) {
  const [img, setImg] = useState(/** @type {any} */(null));

  useEffect(() => {
    setImg(null);
    if (!query) return;
    let cancelled = false;
    fetchWikiImage(query).then(res => { if (!cancelled) setImg(res); });
    return () => { cancelled = true; };
  }, [query]);

  return img;
}
