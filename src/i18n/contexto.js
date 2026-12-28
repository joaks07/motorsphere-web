// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · i18n — contexto y hooks
//  Separado del proveedor porque Fast Refresh exige que un archivo con
//  componentes no exporte además funciones sueltas.
// ════════════════════════════════════════════════════════════════════════════
import { createContext, useContext } from "react";
import { esIdiomaValido, idiomaPorDefecto } from "../data/idiomas.js";

export const CLAVE_IDIOMA = "ms_lang";

export const I18nContext = createContext(null);

export function leerIdiomaGuardado() {
  try {
    const v = localStorage.getItem(CLAVE_IDIOMA);
    if (esIdiomaValido(v)) return v;
  } catch { /* sin localStorage */ }
  return idiomaPorDefecto();
}

// Sustituye {marcadores} por sus valores: t("alerts.raceSoon", { serie: "F1" })
export function interpolar(txt, vars) {
  if (!vars) return txt;
  return txt.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n fuera de I18nProvider");
  return ctx;
}

// Atajo para el caso habitual: const t = useT()
export function useT() {
  return useI18n().t;
}
