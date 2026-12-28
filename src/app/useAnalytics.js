// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useAnalytics — medición de visitas
//
//  Usa Vercel Web Analytics, que es donde ya está desplegada la app. Se carga
//  su script directamente en vez de instalar @vercel/analytics: el paquete no
//  hace otra cosa que inyectar esta misma etiqueta, y así no entra una
//  dependencia más en el bundle.
//
//  QUÉ MIDE Y QUÉ NO: cuenta visitas y páginas vistas de forma agregada. No
//  pone cookies, no guarda un identificador persistente y no sigue al usuario
//  entre sitios, así que no crea perfiles de navegación.
//
//  AUN ASÍ ESPERA AL CONSENTIMIENTO. Que sea sin cookies la deja fuera del
//  artículo 22 de la LSSI, pero sigue siendo un tratamiento por un tercero
//  (Vercel) y la postura prudente es no cargar NADA hasta que el usuario
//  decida. El banner cubre los dos usos, publicidad y medición, así que el
//  consentimiento es informado. Si se rechaza, no se carga nunca.
//
//  SE RESPETA «Do Not Track»: si el navegador lo pide, no se carga nada. Es una
//  decisión nuestra, no un requisito; para dejar de respetarlo basta con quitar
//  la comprobación de abajo.
//
//  ACTIVO EN VERCEL desde el 24/10/2026. Comprobado en producción: script.js y
//  el beacon /view responden 200 y el panel cuenta las visitas. Si alguna vez
//  se desactiva, el script pasa a responder 404 y simplemente deja de medirse,
//  sin romper la página.
//
//  SOLO CUENTA «/». La app no cambia la URL al cambiar de pantalla —no hay
//  router ni pushState, la pantalla activa es estado de React— y el script de
//  Vercel cuenta una página vista por cada cambio de URL. Así que el panel da
//  visitantes totales, pero no dice qué secciones se usan: su tabla de páginas
//  tiene una sola fila. Distinguirlas exige rutas de verdad, y eso a su vez
//  obliga a devolver el rewrite a index.html en vercel.json, que se quitó para
//  que 404.html pudiera dar un 404 real.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect } from "react";

const SRC = "/_vercel/insights/script.js";

/** true si el visitante ha pedido no ser seguido. */
export function noQuiereSeguimiento(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav) return true;
  const dnt = nav.doNotTrack ?? nav.msDoNotTrack ??
    (typeof window !== "undefined" ? window.doNotTrack : null);
  return dnt === "1" || dnt === "yes" || nav.globalPrivacyControl === true;
}

/** true si tiene sentido medir en este entorno. */
export function debeMedir({ dev = import.meta.env.DEV, host = typeof location !== "undefined" ? location.hostname : "" } = {}) {
  if (dev) return false;                       // en local solo ensuciaría los datos
  if (!host || host === "localhost" || host === "127.0.0.1") return false;
  return !noQuiereSeguimiento();
}

/**
 * @param {string|null} consentimiento "granted" | "denied" | null (sin decidir)
 */
export function useAnalytics(consentimiento) {
  useEffect(() => {
    if (consentimiento !== "granted") return;
    if (!debeMedir()) return;
    if (document.querySelector(`script[src="${SRC}"]`)) return;
    const s = document.createElement("script");
    s.src = SRC;
    s.defer = true;
    // Si Analytics no está activado en el panel, el 404 no debe ensuciar la
    // consola de nadie ni disparar el error boundary.
    s.onerror = () => s.remove();
    document.head.appendChild(s);
  }, [consentimiento]);
}
