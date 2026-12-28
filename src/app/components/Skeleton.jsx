// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Skeleton — esqueletos de carga
//
//  UN ESQUELETO GENÉRICO NO SIRVE DE NADA. Si la silueta no coincide con lo
//  que va a aparecer, al llegar los datos el contenido salta: el usuario está
//  leyendo o a punto de pulsar algo y la página se mueve bajo el dedo. Eso es
//  justo lo que mide el CLS, y se arregla de una sola forma: que el hueco
//  reservado tenga la MISMA altura que lo que va a ocuparlo.
//
//  Por eso hay una variante por forma real —noticia, fila de clasificación,
//  evento de calendario— y cada una copia los paddings, altos de línea y
//  bordes de su componente de verdad. Si uno cambia, su esqueleto tiene que
//  cambiar con él; están en el mismo fichero precisamente para que se note.
// ════════════════════════════════════════════════════════════════════════════

export function SkeletonBlock({ w = "100%", h = 14, mb = 8, inline = false }) {
  return (
    <div className="ms-shimmer" style={{
      display: inline ? "inline-block" : "block",
      width: w, height: h, marginBottom: mb, flexShrink: 0,
    }} />
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div style={{ background:"var(--c-surface2)", border:"1px solid var(--c-lineSubtle)", padding:"12px 14px", marginBottom:8 }}>
      <SkeletonBlock h={13} w="60%" mb={6} />
      {Array.from({ length: lines - 1 }).map((_, i) => (
        <SkeletonBlock key={i} h={10} w={i === lines - 2 ? "40%" : "85%"} mb={4} />
      ))}
    </div>
  );
}

/**
 * Noticia. Copia la estructura de NewsCard: bandera a la izquierda, badges,
 * titular, bajada, pie, y la miniatura de 112×76 a la derecha.
 */
export function SkeletonNoticia({ conImagen = true }) {
  return (
    <div style={{
      display: "flex", gap: 14, padding: "16px 18px",
      background: "var(--c-surface2)",
      borderLeft: "3px solid var(--c-surface3)",
      borderBottom: "1px solid var(--c-lineSubtle)",
    }}>
      <SkeletonBlock w={22} h={22} mb={0} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 7, marginBottom: 7 }}>
          <SkeletonBlock w={46} h={15} mb={0} inline />
          <SkeletonBlock w={62} h={15} mb={0} inline />
        </div>
        {/* Dos líneas de titular: es lo que ocupan casi todos a este ancho.
            Reservar una sola haría que al cargar empujara todo hacia abajo. */}
        <SkeletonBlock h={14} w="92%" mb={5} />
        <SkeletonBlock h={14} w="68%" mb={8} />
        <SkeletonBlock h={11} w="100%" mb={4} />
        <SkeletonBlock h={11} w="80%" mb={9} />
        <SkeletonBlock h={9} w={120} mb={0} />
      </div>
      {conImagen && <SkeletonBlock w={112} h={76} mb={0} />}
    </div>
  );
}

/** Lista de noticias. */
export function SkeletonFeed({ filas = 5 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 1, border: "1px solid var(--c-lineSubtle)" }}>
      {Array.from({ length: filas }).map((_, i) => (
        // No todas llevan imagen: alternarlas evita una columna de rectángulos
        // idénticos, que se lee como un patrón decorativo y no como contenido
        // cargando.
        <SkeletonNoticia key={i} conImagen={i % 3 !== 1} />
      ))}
    </div>
  );
}

/**
 * Fila de clasificación: posición, movimiento, bandera, nombre, equipo y las
 * columnas numéricas de la derecha.
 */
export function SkeletonFilaClasificacion() {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "11px 18px", borderBottom: "1px solid var(--c-lineSubtle)",
    }}>
      <SkeletonBlock w={16} h={14} mb={0} />
      <SkeletonBlock w={18} h={10} mb={0} />
      <SkeletonBlock w={20} h={14} mb={0} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <SkeletonBlock h={13} w="52%" mb={5} />
        <SkeletonBlock h={10} w="32%" mb={0} />
      </div>
      <SkeletonBlock w={26} h={12} mb={0} />
      <SkeletonBlock w={26} h={12} mb={0} />
      <SkeletonBlock w={44} h={16} mb={0} />
    </div>
  );
}

/** Tabla de clasificación completa, con su cabecera. */
export function SkeletonClasificacion({ filas = 10 }) {
  return (
    <div>
      <div style={{
        display: "flex", alignItems: "center", gap: 12, padding: "9px 18px",
        borderBottom: "1px solid var(--c-line)", background: "var(--c-surface)",
      }}>
        <SkeletonBlock w={28} h={8} mb={0} />
        <SkeletonBlock w={54} h={8} mb={0} />
        <div style={{ flex: 1 }} />
        <SkeletonBlock w={34} h={8} mb={0} />
      </div>
      {Array.from({ length: filas }).map((_, i) => <SkeletonFilaClasificacion key={i} />)}
    </div>
  );
}

/** Evento de calendario: emoji, nombre, circuito, etiquetas y cuenta atrás. */
export function SkeletonEvento() {
  return (
    <div style={{
      display: "flex", gap: 13, padding: "14px 16px",
      background: "var(--c-surface2)", border: "1px solid var(--c-lineSubtle)",
    }}>
      <SkeletonBlock w={24} h={24} mb={0} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <SkeletonBlock h={13} w="62%" mb={6} />
        <SkeletonBlock h={10} w="44%" mb={9} />
        <div style={{ display: "flex", gap: 6 }}>
          <SkeletonBlock w={42} h={14} mb={0} inline />
          <SkeletonBlock w={58} h={14} mb={0} inline />
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <SkeletonBlock w={54} h={15} mb={5} />
        <SkeletonBlock w={34} h={8} mb={0} />
      </div>
    </div>
  );
}

/** Rejilla de eventos del calendario. */
export function SkeletonCalendario({ filas = 6 }) {
  return (
    <div style={{
      display: "grid", gap: 10, padding: "16px 20px",
      gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
    }}>
      {Array.from({ length: filas }).map((_, i) => <SkeletonEvento key={i} />)}
    </div>
  );
}
