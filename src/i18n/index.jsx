// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · i18n — proveedor
//  Sin librería externa: son unas pocas líneas de contexto y un diccionario
//  plano de clave → texto.
//
//  El español va incrustado porque es el idioma fuente y hace de respaldo: si a
//  una traducción le falta una clave, se ve el texto en español en vez de la
//  clave cruda. El resto se cargan bajo demanda, así el bundle inicial lleva uno.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState, useCallback } from "react";
import es from "./locales/es.js";
import { esIdiomaValido } from "../data/idiomas.js";
import { I18nContext, CLAVE_IDIOMA, leerIdiomaGuardado, interpolar } from "./contexto.js";

const cargadores = {
  es: async () => es,
  en: () => import("./locales/en.js").then(m => m.default),
  it: () => import("./locales/it.js").then(m => m.default),
  fr: () => import("./locales/fr.js").then(m => m.default),
  de: () => import("./locales/de.js").then(m => m.default),
  pt: () => import("./locales/pt.js").then(m => m.default),
};

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(leerIdiomaGuardado);
  const [dict, setDict] = useState(() => (lang === "es" ? es : null));

  useEffect(() => {
    let cancelado = false;
    if (lang === "es") { setDict(es); return; }
    (cargadores[lang] || cargadores.es)()
      .then(d => { if (!cancelado) setDict(d); })
      .catch(() => { if (!cancelado) setDict(es); });
    return () => { cancelado = true; };
  }, [lang]);

  // El atributo lang del documento importa para lectores de pantalla y para que
  // el navegador ofrezca traducir la página con el idioma correcto.
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((v) => {
    if (!esIdiomaValido(v)) return;
    setLangState(v);
    try { localStorage.setItem(CLAVE_IDIOMA, v); } catch { /* sin localStorage */ }
  }, []);

  const valor = useMemo(() => {
    // Mientras carga el diccionario se usa el español: es preferible ver texto
    // real un instante que un parpadeo de claves crudas.
    const activo = dict || es;
    const t = (clave, vars) => {
      const txt = activo[clave] ?? es[clave];
      if (txt === undefined) {
        if (import.meta.env.DEV) console.warn(`[i18n] falta la clave "${clave}"`);
        return clave;
      }
      return interpolar(txt, vars);
    };
    return { lang, setLang, t, cargando: !dict };
  }, [dict, lang, setLang]);

  return <I18nContext.Provider value={valor}>{children}</I18nContext.Provider>;
}
