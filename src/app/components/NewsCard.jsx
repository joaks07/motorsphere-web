// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · NewsCard — tarjeta de noticia
//
//  La imagen va con VIÑETA, no limpia. Las miniaturas vienen de medios ajenos
//  y llegan con exposiciones, encuadres y dominantes de color de todo tipo;
//  sin tratamiento, una foto clara rompe el bloque oscuro y la tarjeta parece
//  de otra aplicación. El degradado oscuro la ata al fondo sin ocultarla.
//
//  LA FUENTE SE ATRIBUYE, y no es cortesía: estos titulares y miniaturas son
//  de terceros, y la política de AdSense además obliga a que quede claro que
//  no son contenido propio.
// ════════════════════════════════════════════════════════════════════════════
import { useMemo } from "react";
import { BADGE_COLOR } from "../../data/news.js";
import { series as seriesColor } from "../../design/tokens.js";
import { useI18n } from "../../i18n/contexto.js";
import { desfase } from "../../services/newsService.js";

export default function NewsCard({ n, first }) {
  const { lang, t } = useI18n();
  const catCol   = seriesColor[n.cat]   || "var(--c-textMuted)";
  const badgeCol = BADGE_COLOR[n.badge] || "var(--c-textDim)";
  const abrible  = Boolean(n.url);

  // EL IDIOMA SE RESUELVE AQUI, no en el servicio. Las noticias en vivo traen
  // la fecha en crudo (`ts`) y se formatean con el idioma activo; el archivo de
  // temporada, que es texto fijo en espanol, sigue trayendo su `time` ya hecho.
  // Antes el servicio devolvia "Hace 3 dias" en espanol y se imprimia tal cual
  // debajo de una interfaz en ingles.
  const rtf = useMemo(
    // `numeric: "auto"` es lo que convierte -1 dia en "ayer"/"yesterday" en vez
    // de "hace 1 dia", y resuelve los plurales de los seis idiomas.
    () => new Intl.RelativeTimeFormat(lang, { numeric: "auto" }),
    [lang],
  );
  const cuando = n.ts
    ? (() => { const d = desfase(n.ts); return rtf.format(d.valor, d.unidad); })()
    : n.time;
  const etiqueta = n.badgeKey ? t(n.badgeKey, { n: n.badgeN }) : n.badge;

  const abrir = () => abrible && window.open(n.url, "_blank", "noopener,noreferrer");

  return (
    <article
      className={`ms-xhair${abrible ? " ms-card" : ""}`}
      // Una tarjeta que abre un enlace tiene que poder abrirse con el teclado.
      // Sin esto, quien navega con tabulador no llega nunca a las noticias.
      role={abrible ? "link" : undefined}
      tabIndex={abrible ? 0 : undefined}
      onClick={abrir}
      onKeyDown={(e) => {
        if (abrible && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); abrir(); }
      }}
      style={{
        position: "relative", display: "flex", gap: 14, padding: "16px 18px",
        background: first ? "var(--c-surface3)" : "var(--c-surface2)",
        // El filo de color de la serie es la señal de categoría más rápida de
        // leer cuando se recorre la lista con la vista.
        borderLeft: `3px solid ${catCol}`,
        borderBottom: "1px solid var(--c-lineSubtle)",
        cursor: abrible ? "pointer" : "default",
      }}
    >
      <div style={{ fontSize: 22, flexShrink: 0, width: 30, textAlign: "center", paddingTop: 2 }}>
        {n.flag}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7, flexWrap: "wrap" }}>
          {/* Badge translúcido en vez de relleno sólido: el color de la serie
              va en el texto y el borde, y el fondo apenas se tiñe. Así varias
              categorías conviven en la misma lista sin convertirla en un
              semáforo. */}
          <span style={{
            fontSize: 9, fontWeight: 700, letterSpacing: ".06em", padding: "3px 8px",
            color: catCol,
            background: `color-mix(in srgb, ${catCol} 14%, transparent)`,
            border: `1px solid color-mix(in srgb, ${catCol} 38%, transparent)`,
          }}>
            {n.cat}
          </span>
          <span className="ms-label" style={{ color: badgeCol, fontSize: 9 }}>{etiqueta}</span>
        </div>

        <h3 style={{
          margin: "0 0 6px", fontSize: first ? 15 : 14, fontWeight: first ? 700 : 600,
          lineHeight: 1.35, letterSpacing: "-.01em", color: "var(--c-text)",
        }}>
          {n.title}
        </h3>

        {n.sub && (
          <p style={{ margin: "0 0 8px", fontSize: 12, color: "var(--c-textDim)", lineHeight: 1.55 }}>
            {n.sub}
          </p>
        )}

        <div className="ms-label" style={{
          fontSize: 9, color: "var(--c-textMuted)",
          display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap",
        }}>
          <span>{cuando}</span>
          {n.fuente && (
            <>
              <span aria-hidden="true" style={{ opacity: .5 }}>·</span>
              {/* El medio, por encima de la hora en contraste: es la
                  atribución, no un dato más del pie. */}
              <span style={{ color: "var(--c-textDim)", fontWeight: 600 }}>{n.fuente}</span>
            </>
          )}
        </div>
      </div>

      {n.image && (
        <div style={{ position: "relative", width: 112, height: 76, flexShrink: 0, alignSelf: "center" }}>
          <img
            src={n.image} alt="" loading="lazy" decoding="async"
            // Si la miniatura del medio no carga, se esconde el marco entero:
            // dejar el hueco con el degradado encima deja un rectángulo negro
            // que parece un fallo de la app y no del origen.
            onError={(e) => { const c = e.currentTarget.parentElement; if (c) c.style.display = "none"; }}
            style={{
              width: "100%", height: "100%", objectFit: "cover", display: "block",
              border: "1px solid var(--c-lineSubtle)",
            }}
          />
          {/* Viñeta: degradado desde abajo más un velo general muy leve. Ata
              fotos de exposiciones dispares a un mismo fondo oscuro. */}
          <span aria-hidden="true" style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            background: "linear-gradient(to top, rgba(5,5,8,.55) 0%, rgba(5,5,8,.12) 45%, transparent 100%)",
          }} />
        </div>
      )}
    </article>
  );
}
