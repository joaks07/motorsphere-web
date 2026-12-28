// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · ShareBtn — botón de compartir genérico (Web Share API)
//  Migrado desde App.jsx (legacy). Usa navigator.share() en móvil/soportado,
//  cae a portapapeles si no. Añadido prop `url` opcional (legacy solo usaba
//  window.location.href) para poder compartir enlaces profundos como un
//  circuito concreto del Mapa Mundial — necesario para integrarlo ahí.
// ════════════════════════════════════════════════════════════════════════════
import { useState } from "react";
import Icon from "../icons.jsx";
import { useT } from "../../i18n/contexto.js";

export default function ShareBtn({ title, text, url, style = {}, label }) {
  const t = useT();
  const [shared, setShared] = useState(false);
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");

  const doShare = async () => {
    try {
      if (canShare) {
        await navigator.share({ title, text, url: shareUrl });
      } else {
        await navigator.clipboard?.writeText(`${title}\n${text}\n${shareUrl}`);
      }
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch { /* usuario canceló el share sheet — no es un error */ }
  };

  return (
    <button onClick={doShare} style={{
      display:"flex", alignItems:"center", gap:6, padding:"6px 12px",
      border:"1px solid var(--c-line)", background:"var(--c-surface2)", cursor:"pointer",
      fontSize:11, fontWeight:700,
      color: shared ? "var(--c-green)" : "var(--c-text)", ...style,
    }}>
      <Icon name={shared ? "flag" : "link"} size={12} />
      {shared
        ? t("share.copied")
        : t(canShare ? "share.share" : "share.copy", { que: label || t("share.default") })}
    </button>
  );
}
