// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useAdConsent — consentimiento de publicidad (Google AdSense)
//  Requisito real de Google (política de consentimiento de la UE) para
//  visitantes del EEE/Reino Unido/Suiza: nada de AdSense (script ni anuncio)
//  se carga antes de que el usuario acepte. Al no poder geolocalizar sin un
//  servicio de terceros, se pide a todo el mundo — la opción segura.
//  Estado: null (sin decidir) · "granted" · "denied". Se guarda en localStorage
//  para no volver a preguntar.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useCallback } from "react";

const KEY = "ms_ad_consent";

export function useAdConsent() {
  const [consent, setConsent] = useState(() => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  });

  const grant = useCallback(() => {
    try { localStorage.setItem(KEY, "granted"); } catch { /* ignore */ }
    setConsent("granted");
  }, []);

  const deny = useCallback(() => {
    try { localStorage.setItem(KEY, "denied"); } catch { /* ignore */ }
    setConsent("denied");
  }, []);

  return { consent, grant, deny };
}
