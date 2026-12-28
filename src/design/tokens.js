// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Design System — "Technical Precision & Trackside Grit"
//  Fuente única de verdad. Derivado del design system de Stitch.
//  Estética pit-wall: grises técnicos, oro de podio, morado sector, rojo slick.
//  (Fase 0 del rediseño — reemplaza los antiguos C_DARK / C_LIGHT inline.)
// ════════════════════════════════════════════════════════════════════════════

// ── Paleta por tema ──────────────────────────────────────────────────────────
export const color = {
  dark: {
    // ── Superficies ───────────────────────────────────────────────────────
    //  Negro profundo con matiz frío en vez del gris pavimento anterior: deja
    //  más recorrido para escalonar tarjetas y hace que los acentos de color
    //  destaquen sin subir su saturación.
    bg:        "#050508", // base, casi negro con matiz azulado
    surface:   "#0e0e12", // container-low (cabeceras, barras)
    surface2:  "#141418", // container (tarjetas)
    surface3:  "#1e1e24", // container-high (hover / fila activa)

    // ── Dos tokens de línea, y la razón ───────────────────────────────────
    //  `line` delimita CONTROLES y por eso mantiene 3:1 contra el fondo, que
    //  es lo que exige WCAG 1.4.11: si el borde es lo único que te dice dónde
    //  acaba un botón, tiene que verse.
    //
    //  `lineSubtle` es el filo decorativo de las tarjetas —el equivalente a
    //  un `white/10`—. Medido da 1,3:1, muy por debajo de ese 3:1, y es
    //  correcto que así sea: la tarjeta ya se identifica por su superficie,
    //  el borde solo la remata. Usarlo para un control sería el error.
    // Medido contra las TRES superficies, no solo contra bg: un control puede
    // estar sobre la base, sobre una tarjeta o sobre una fila resaltada, y el
    // caso peor manda. 3,87 / 3,49 / 3,15.
    line:      "#6b6b77", // bordes de control
    lineSubtle:"#26262c", // filo de tarjeta, decorativo — 1,22:1, a propósito
    lineSoft:  "#0e0e12",
    text:      "#ffffff", // on-surface — blanco puro, 18,4:1 sobre surface2
    // Los contrastes se miden contra surface3, que es el fondo MÁS CLARO sobre
    // el que se pinta texto (hover, fila activa, chips). Antes se medían solo
    // contra bg y por eso textMuted y red pasaban en la pantalla general pero
    // se quedaban en 3,60:1 y 3,83:1 encima de una fila resaltada.
    // Grises neutros en vez de los cálidos anteriores: con el fondo frío, el
    // gris cálido tiraba a verdoso. Medidos sobre surface3, el fondo más
    // claro sobre el que se pinta texto.
    textDim:   "#a1a1aa", // 6,6:1 sobre surface3
    textMuted: "#8b8b96", // 4,9:1 sobre surface3
    gold:      "#f2ca50", // podium gold — primario, P1 / premium (uso sobrio)
    // Fondo de los elementos dorados que LLEVAN TEXTO encima (botones,
    // distintivos). Aquí coincide con `gold` porque en oscuro no hay conflicto;
    // en el tema claro no coincide, y ahí está la razón de que exista.
    goldSurface: "#f2ca50", // 10,91:1 con onGold
    goldDeep:  "#d4af37",
    purple:    "#a855f7", // sector purple — "fastest"

    // ── El rojo de competición, y su trampa ───────────────────────────────
    //  `redSurface` (#e10600) es el rojo de marca. Medido, como TEXTO sobre
    //  las superficies oscuras da 3,70:1: vale para texto grande y no llega
    //  al 4,5 del texto normal. Como FONDO con texto blanco encima da 4,97 y
    //  cumple. De ahí la separación: fondo de badge o botón, nunca texto
    //  pequeño.
    //
    //  `red` es la versión aclarada para cuando hace falta rojo COMO TEXTO
    //  (un error, un aviso), y esa sí llega a AA.
    redSurface:"#e10600", // fondo de «EN DIRECTO», badges y botón primario
    red:       "#ff6b6b", // rojo como texto — 5,3:1 sobre surface3
    green:     "#34d399",
    blue:      "#60a5fa",
    // Cian técnico: cronometrajes y datos destacados. 10,2:1, de sobra.
    cyan:      "#22d3ee",
    onGold:    "#241a00", // texto sobre botón oro
    onRed:     "#ffffff", // 4,97:1 sobre redSurface
  },
  light: {
    bg:        "#f8fafc",
    surface:   "#ffffff",
    surface2:  "#f1f3f7",
    surface3:  "#e7eaf1",
    // Era #7791b1, que cumplía contra bg (3,10) pero se quedaba en 2,92 sobre
    // una tarjeta y 2,70 sobre una fila resaltada: justo donde más se usa un
    // borde de control. Lo destapó medir contra las tres superficies en vez
    // de solo contra el fondo. Ahora 3,85 / 3,62 / 3,34.
    line:      "#67819f", // bordes de control
    lineSubtle:"#dfe4ec", // filo decorativo de tarjeta, equivalente claro
    lineSoft:  "#e2e8f0",
    text:      "#121416",
    // Igual que en el tema oscuro: medido contra surface3, el fondo más oscuro
    // sobre el que se pinta texto aquí, no contra bg.
    textDim:   "#5a6472", // 5,99:1 sobre surface3
    textMuted: "#5f6980", // 4,57:1 sobre surface3 (antes #667189 = 4,07:1)
    gold:      "#906909", // 4,21:1 sobre surface3 — solo TEXTO y decoración
    // ── El botón dorado, resuelto ────────────────────────────────────────
    // `gold` tenía dos trabajos opuestos: color de texto sobre fondo claro
    // (quiere ser oscuro) y fondo de botón con texto encima (quiere ser
    // claro). Con un único token el botón se quedaba en 4,21:1, por debajo
    // del 4,5 de AA, y no había forma de subirlo sin hundir el texto.
    //
    // Partido en dos, este es el de superficie. #a87c0d es el único valor de
    // la escala que cumple las DOS condiciones a la vez:
    //   · texto negro encima → 5,55:1, pasa AA (hacía falta 4,5)
    //   · contra surface3    → 3,19:1, pasa WCAG 1.4.11 (hacía falta 3)
    // Más claro mejora el texto pero funde el botón con la página: #c9960f
    // ya baja a 2,26:1 de borde y el botón deja de distinguirse.
    goldSurface: "#a87c0d",
    goldDeep:  "#9a6f00",
    purple:    "#7c3aed",
    red:       "#dc2626",
    // El rojo de marca también en claro: sobre él va texto blanco, igual que
    // en oscuro, así que el par se comporta igual en los dos temas.
    redSurface:"#c40500",
    green:     "#0f996b", // 3,00:1 sobre surface3 (antes #0f9d6e = 2,87:1)
    blue:      "#2563eb",
    cyan:      "#0e7490", // versión oscura del cian, legible sobre fondo claro
    onGold:    "#000000", // 5,55:1 sobre goldSurface
    onRed:     "#ffffff",
  },
};

// ── Colores de identidad de series (identidades reales, no del tema) ─────────
// Fuente única: circuits.js y calendar.js importan de aquí en vez de mantener
// sus propias paletas (antes había 3 copias con valores distintos para la
// misma serie, p.ej. F1 era #ef4444/#e8000d según el archivo).
// F1/NASCAR/IndyCar/Moto2/F2/FormulaE/WEC llevan tonos oscurecidos respecto a
// versiones anteriores: coincidían exactamente con red/gold/purple/green/blue,
// los colores de estado del sistema (líder, en vivo, vuelta rápida...),
// causando ambigüedad visual entre "esta serie" y "este estado".
export const series = {
  F1:"#c81e3a", MotoGP:"#ff6b35", Moto2:"#4d7c0f", Moto3:"#22d3ee",
  IndyCar:"#b45309", NASCAR:"#0e7490", F2:"#701a75", F3:"#22d3ee",
  WorldSBK:"#ec4899", FormulaE:"#134e4a", WEC:"#1e3a8a", GTWS:"#94a3b8",
  F1Academy:"#f472b6", PorscheCup:"#f87171", RookiesCup:"#fb923c",
  FREC:"#2dd4bf", F4:"#a3e635",
  IMSA:"#c084fc", DTM:"#ff8833", Supercars:"#00aaff",
  ELMS:"#3388ee", SuperFormula:"#0066cc",
  IndyNXT:"#facc15", MotoAmerica:"#8b5cf6", BSB:"#065f46",
  SuperGT:"#e11d48", AsianLMS:"#0ea5e9",
  Xfinity:"#0891b2", Trucks:"#78350f",
  WRC:"#f59e0b", MXGP:"#ea580c", BTCC:"#2563eb",
};

// ── Posición / podio ─────────────────────────────────────────────────────────
export const podium = { 1:"#f2ca50", 2:"#c0c0c0", 3:"#cd7f32" };

// ── Tipografía ───────────────────────────────────────────────────────────────
export const font = {
  // Las variables se llaman «… Variable» y hay que nombrarlas así. La estática
  // queda detrás como respaldo: si el fichero variable falla, se cae en ella en
  // vez de saltar a la fuente del sistema y descolocar toda la interfaz.
  display: "'Archivo Narrow', system-ui, sans-serif", // titulares + números grandes (itálica)
  body:    "'Inter Variable', 'Inter', system-ui, sans-serif",           // cuerpo
  mono:    "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace", // timing
};

// Escala tipográfica (size en px). Helpers de estilo en design/typography.js (Fase 0.2)
export const type = {
  displayLg: { family:"display", size:48, weight:700, lh:1.05, ls:"-0.02em", italic:true },
  displayMd: { family:"display", size:32, weight:700, lh:1.1,  ls:"-0.01em", italic:true },
  headline:  { family:"display", size:20, weight:600, lh:1.2 },
  title:     { family:"body",    size:16, weight:600, lh:1.3 },
  bodyLg:    { family:"body",    size:16, weight:400, lh:1.6 },
  body:      { family:"body",    size:14, weight:400, lh:1.5 },
  label:     { family:"body",    size:11, weight:700, lh:1.0, ls:"0.05em", caps:true },
  dataMono:  { family:"mono",    size:14, weight:500, lh:1.0, ls:"-0.02em" },
  dataMonoLg:{ family:"mono",    size:18, weight:700, lh:1.0 },
};

// ── Espaciado (unidad base 4px) ──────────────────────────────────────────────
export const space = (n) => `${n * 4}px`;          // space(2) => "8px"
export const SPACE = { unit:4, gutter:16, marginMobile:16, marginDesktop:32 };

// ── Layout ───────────────────────────────────────────────────────────────────
export const layout = {
  rail: 64,           // nav rail colapsado (solo iconos)
  railExpanded: 240,  // nav rail expandido
  topbar: 56,
  maxContent: 1280,
};

// ── Forma / movimiento / elevación ───────────────────────────────────────────
export const radius = 0; // angular / mecánico (sin esquinas redondeadas)
export const motion = {
  fast: "0.12s ease",
  base: "0.18s ease",
  slow: "0.28s cubic-bezier(.4,0,.2,1)",
};
export const z = { base:1, rail:10, tower:10, topbar:20, overlay:50, modal:100, toast:200 };

// ── Helpers ──────────────────────────────────────────────────────────────────
export const alpha = (hex, a) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c=>c+c).join("") : h, 16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
};

export default { color, series, podium, font, type, space, SPACE, layout, radius, motion, z, alpha };
