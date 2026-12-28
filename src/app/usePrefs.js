// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · usePrefs — preferencias de usuario (panel de personalización)
//  Siempre se guardan en localStorage (funcionan sin cuenta). Si hay sesión
//  Supabase, AccountSheet las sincroniza además en user_metadata.
//  Efectos aplicados:
//   · fontScale    → zoom del contenedor raíz (0.9 · 1 · 1.1 · 1.25)
//   · reduceMotion → clase ms-reduce-motion en <html> (desactiva animaciones)
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";

const STORE_KEY = "ms_prefs";

export const DEFAULT_PREFS = {
  displayName: "",
  favDriver: "",
  favTeam: "",
  favCircuit: "",
  fontScale: 1,
  reduceMotion: false,
};

export function loadPrefs() {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; }
  catch { return { ...DEFAULT_PREFS }; }
}

/** Aplica los efectos visuales de las preferencias al documento. */
export function applyPrefs(prefs) {
  const root = document.getElementById("root");
  // `zoom` escala todo el layout (la app usa px, no rem — rem no serviría aquí)
  if (root) root.style.zoom = prefs.fontScale === 1 ? "" : String(prefs.fontScale);
  document.documentElement.classList.toggle("ms-reduce-motion", !!prefs.reduceMotion);
}

export function usePrefs() {
  const [prefs, setPrefsState] = useState(loadPrefs);

  useEffect(() => { applyPrefs(prefs); }, [prefs]);

  const setPrefs = useCallback((patch) => {
    setPrefsState(prev => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return { prefs, setPrefs };
}
