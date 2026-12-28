// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Flag — bandera de nacionalidad
//  Windows no trae glifos de banderas en su fuente de emoji: 🇮🇹 se dibuja como
//  las letras "IT". Por eso la bandera se pinta como imagen y el emoji queda
//  solo de reserva (y como texto alternativo accesible).
//  El Service Worker cachea flagcdn de forma permanente — ver public/sw.js.
// ════════════════════════════════════════════════════════════════════════════
import { useState } from "react";
import { isoFromEmoji, countryNameFromFlag } from "../../lib/flagIso.js";
import { useT, useI18n } from "../../i18n/contexto.js";

export default function Flag({ emoji, size = 16, style }) {
  const t = useT();
  const { lang } = useI18n();
  const [failed, setFailed] = useState(false);
  const iso = isoFromEmoji(emoji);

  // Sin ISO reconocible (o si la imagen falla) se muestra el emoji original:
  // en Windows se verá como dos letras, pero nunca queda un hueco vacío.
  if (!iso || failed) {
    return <span role="img" aria-label={emoji ? undefined : t("common.noFlag")}
      style={{ lineHeight: 1, ...style }}>{emoji || "🏁"}</span>;
  }

  const nombre = countryNameFromFlag(emoji, lang);
  return (
    <img src={`https://flagcdn.com/w40/${iso}.png`} alt={nombre}
      title={nombre} width={size} height={Math.round(size * 0.75)}
      loading="lazy" decoding="async" draggable={false}
      onError={() => setFailed(true)}
      style={{ objectFit: "cover", flexShrink: 0, verticalAlign: "-1px",
        border: "1px solid var(--c-lineSoft)", ...style }} />
  );
}
