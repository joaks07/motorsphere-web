// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · AdSlot — hueco de publicidad discreto (Google AdSense)
//
//  Va al final del contenido y SOLO en las pantallas con material editorial
//  propio: Explorar (fichas de pilotos, equipos y circuitos), Clasificación y
//  Mapa. La lista vive en PANTALLAS_CON_ANUNCIO (shell.jsx).
//
//  Antes estaba en el NavRail, lo que lo ponía en todas las pantallas a la vez.
//  AdSense lo marcó como infracción: prohíbe anuncios en pantallas sin
//  contenido del editor, en las que se está creando o editando algo (Fantasy,
//  Lab) y en superficies de navegación. Tampoco se pone en Noticias, cuyos
//  titulares son de terceros.
//
//  Los usuarios
//  Motorsphere Pro no ven nunca este hueco (useSubscription). Sin cuenta de
//  AdSense aprobada (FLAGS.ADSENSE_CLIENT_ID vacío) tampoco renderiza nada en
//  producción — nunca se simula un anuncio. Sin consentimiento del usuario
//  (useAdConsent) tampoco: el script de AdSense ni siquiera se carga hasta
//  que acepta el banner (ver ConsentBanner.jsx / shell.jsx).
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";
import { FLAGS } from "../../config/flags.js";
import { useSubscription } from "../useSubscription.js";
import { useAdConsent } from "../useAdConsent.js";
import { permisos } from "../../config/pro.js";

export default function AdSlot({ style }) {
  const { isPro } = useSubscription();
  // El reparto gratis/Pro vive en config/pro.js, no repartido por pantallas.
  const { sinAnuncios } = permisos(isPro);
  const { consent } = useAdConsent();
  const insRef = useRef(null);
  const [unfilled, setUnfilled] = useState(false);

  const active = !sinAnuncios && Boolean(FLAGS.ADSENSE_CLIENT_ID) && consent === "granted";

  useEffect(() => {
    if (!active || !insRef.current) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* ignore */ }

    // Google reserva el hueco en blanco mientras decide si tiene un anuncio
    // que servir (data-ad-status="unfilled" si no lo hay). Sin esto, cuentas
    // nuevas o inventario agotado dejan un rectángulo blanco vacío contra el
    // tema oscuro. Se colapsa el hueco y se vuelve a mostrar solo si Google
    // rellena un anuncio más adelante (cambia el atributo, no se remonta).
    const el = insRef.current;
    const sync = () => setUnfilled(el.getAttribute("data-ad-status") === "unfilled");
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });
    return () => obs.disconnect();
  }, [active]);

  if (sinAnuncios) return null; // Motorsphere Pro: sin publicidad

  if (!active) {
    if (!import.meta.env.DEV) return null;
    const motivo = !FLAGS.ADSENSE_CLIENT_ID ? "falta VITE_ADSENSE_CLIENT_ID"
      : "esperando consentimiento del usuario";
    return (
      <div style={{ margin:"12px 0", padding:"10px 12px", border:"1px dashed var(--c-line)",
        color:"var(--c-textMuted)", fontSize:10.5, textAlign:"center", ...style }}>
        AdSlot — reservado, {motivo} (marcador solo visible en desarrollo)
      </div>
    );
  }

  return (
    <div style={{ width: "100%", overflow: "hidden", ...style }}>
      <ins ref={insRef} className="adsbygoogle"
        style={{ display: unfilled ? "none" : "block", width: "100%",
          margin: unfilled ? 0 : "12px 0", boxSizing: "border-box" }}
        data-ad-client={FLAGS.ADSENSE_CLIENT_ID}
        data-ad-slot="2743361172"
        data-ad-format="auto"
        data-full-width-responsive="true" />
    </div>
  );
}
