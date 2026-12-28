// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · ConsentBanner — aviso de consentimiento de publicidad
//  Se muestra hasta que el usuario decide (aceptar/rechazar). Botones con el
//  mismo peso visual (ninguno preseleccionado ni destacado sobre el otro) —
//  requisito de la guía de cookies AEPD 2023 citada en 07-Legal.md.
// ════════════════════════════════════════════════════════════════════════════
import { useT } from "../../i18n/contexto.js";

export default function ConsentBanner({ onAccept, onReject, conAnuncios = true }) {
  const t = useT();
  return (
    <div role="dialog" aria-label={t("consent.aria")} className="ms-fade" style={{
      position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 120,
      background: "var(--c-surface)", borderTop: "1px solid var(--c-line)",
      boxShadow: "0 -16px 40px rgba(0,0,0,.35)",
      display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16,
      padding: "16px 20px",
    }}>
      <p style={{ flex: "1 1 320px", minWidth: 0, margin: 0, fontSize: 12.5,
        lineHeight: 1.6, color: "var(--c-textDim)" }}>
        {t(conAnuncios ? "consent.text" : "consent.textSoloMedicion")}
      </p>
      <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
        <button onClick={onReject} style={{
          padding: "10px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer",
          background: "var(--c-surface2)", border: "1px solid var(--c-line)",
          color: "var(--c-text)",
        }}>
          {t("consent.reject")}
        </button>
        <button onClick={onAccept} style={{
          padding: "10px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer",
          background: "var(--c-surface2)", border: "1px solid var(--c-line)",
          color: "var(--c-text)",
        }}>
          {t("consent.accept")}
        </button>
      </div>
    </div>
  );
}
