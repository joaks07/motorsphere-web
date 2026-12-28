// MOTORSPHERE · Iconos (SVG de línea, estilo Lucide). stroke=currentColor.
const P = {
  live:      "M22 12h-4l-3 9L9 3l-3 9H2",                                    // activity / pulso
  calendar:  "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  standings: "M6 20v-5M12 20V8M18 20v-9M4 20h16",                           // barras
  explore:   "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z", // brújula
  tv:        "M2 7h20v13H2zM17 2l-5 5-5-5",
  feed:      "M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16M6 19a1 1 0 1 0 0-.01",
  lab:       "M9 2v6l-5.6 9.3A2 2 0 0 0 5.1 21h13.8a2 2 0 0 0 1.7-3L15 8V2M8 2h8M7.5 14h9",
  search:    "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.35-4.35",
  bell:      "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  sun:       "M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  moon:      "M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z",
  chevronL:  "M15 18l-6-6 6-6",
  chevronR:  "M9 18l6-6-6-6",
  chevronD:  "M6 9l6 6 6-6",
  star:      "M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 18.3 6.2 21l1.1-6.5L2.6 9.8l6.5-.9L12 3z",
  close:     "M18 6 6 18M6 6l12 12",
  // Triángulo de aviso: lo usan los estados vacíos de error.
  alert:     "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
  arrowRight:"M5 12h14M13 6l6 6-6 6",
  flag:      "M4 22V4M4 4s1-1 4-1 4 2 7 2 4-1 4-1v11s-1 1-4 1-4-2-7-2-4 1-4 1",
  map:       "M2 7l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 4v15M15 7v15",
  locate:    "M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  link:      "M10 13a5 5 0 0 0 7.07 0l1.93-1.93a5 5 0 0 0-7.07-7.07L10.5 5.43M14 11a5 5 0 0 0-7.07 0L5 12.93a5 5 0 0 0 7.07 7.07l1.43-1.43",
  layers:    "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
  download:  "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 3v13",
  expand:    "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  podium:    "M12 20V8M6 20v-4M18 20v-8",
  user:      "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
};
export default function Icon({ name, size = 18, stroke = 1.75, style, ...rest }) {
  const d = P[name];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
      style={style} aria-hidden="true" {...rest}>
      {d.split("M").filter(Boolean).map((seg, i) => <path key={i} d={"M" + seg} />)}
    </svg>
  );
}
