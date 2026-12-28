// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useMediaQuery — hook responsive (sin dependencias)
//  Usa useSyncExternalStore para suscribirse a un media query de forma segura.
// ════════════════════════════════════════════════════════════════════════════
import { useSyncExternalStore } from "react";

export function useMediaQuery(query) {
  const subscribe = (cb) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", cb);
    return () => mql.removeEventListener("change", cb);
  };
  const getSnapshot = () => window.matchMedia(query).matches;
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

// Breakpoints de conveniencia
export const useIsMobile  = () => useMediaQuery("(max-width: 640px)");
export const useIsTablet  = () => useMediaQuery("(max-width: 900px)");
