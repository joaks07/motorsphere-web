// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · GenericTrackIcon — trazado decorativo genérico
//  Extraído de Live.jsx (TrackPanel) y Explore.jsx (CircuitSheet), que tenían
//  el mismo path SVG duplicado. Es un dibujo ilustrativo, no el trazado real
//  del circuito — se usa siempre etiquetado como tal en la UI.
// ════════════════════════════════════════════════════════════════════════════
export default function GenericTrackIcon({ width = "78%", opacity = 0.85 }) {
  return (
    <svg viewBox="0 0 200 120" width={width} style={{ opacity }}>
      <path d="M30 80 C 20 40, 60 20, 90 35 S 150 20, 170 50 S 150 100, 110 90 S 60 110, 30 80 Z"
        fill="none" stroke="var(--c-gold)" strokeWidth="3" />
      <circle cx="30" cy="80" r="4" fill="var(--c-red)" />
    </svg>
  );
}
