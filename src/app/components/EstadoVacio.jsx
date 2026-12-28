// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · EstadoVacio — cuando no hay nada que enseñar
//
//  Una lista vacía sin explicación se lee como un fallo: el usuario no sabe si
//  la app se ha roto, si su filtro es demasiado estrecho o si simplemente no
//  hay datos todavía. Este componente separa esas tres cosas y, cuando se
//  puede, ofrece la salida.
//
//  TRES PIEZAS, Y LA TERCERA ES OPCIONAL A PROPÓSITO:
//    · el icono, que da peso visual al hueco;
//    · el mensaje, que dice QUÉ pasa, no «no hay datos»;
//    · la acción, solo si de verdad hay una. Un botón que no lleva a ninguna
//      parte es peor que ningún botón: promete una salida que no existe.
//
//  El acento rojo del botón usa `redSurface` con texto blanco encima, que es
//  el par medido a 4,97:1. El rojo como TEXTO se queda en 3,70 y no llega al
//  mínimo, así que aquí nunca se usa de esa forma (ver tokens.js).
// ════════════════════════════════════════════════════════════════════════════
import Icon from "../icons.jsx";

/**
 * @param {object} props
 * @param {string}   [props.icono]    nombre del icono (ver icons.jsx)
 * @param {string}   props.titulo     qué ocurre, en una línea
 * @param {string}   [props.detalle]  por qué, o qué puede hacerse
 * @param {string}   [props.accion]   texto del botón; sin él no se pinta botón
 * @param {Function} [props.onAccion]
 * @param {boolean}  [props.compacto] para huecos dentro de una tarjeta
 */
export default function EstadoVacio({
  icono = "search", titulo, detalle, accion, onAccion, compacto = false,
}) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", textAlign: "center",
      padding: compacto ? "28px 20px" : "56px 24px",
      gap: 4,
    }}>
      {/* El icono va en un disco tenue en vez de suelto: sin fondo se pierde
          contra una pantalla oscura y el hueco sigue pareciendo un error. */}
      <div aria-hidden="true" style={{
        width: compacto ? 40 : 54, height: compacto ? 40 : 54,
        display: "grid", placeItems: "center", marginBottom: 10,
        background: "var(--c-surface3)",
        border: "1px solid var(--c-lineSubtle)",
        color: "var(--c-textMuted)",
      }}>
        <Icon name={icono} size={compacto ? 18 : 24} />
      </div>

      <div style={{ fontSize: compacto ? 14 : 16, fontWeight: 700, color: "var(--c-text)" }}>
        {titulo}
      </div>

      {detalle && (
        <div style={{
          fontSize: 12, lineHeight: 1.6, color: "var(--c-textDim)",
          maxWidth: 340, marginTop: 2,
        }}>
          {detalle}
        </div>
      )}

      {accion && onAccion && (
        <button
          onClick={onAccion}
          style={{
            marginTop: 16, padding: "9px 18px",
            background: "var(--c-redSurface)", color: "var(--c-onRed)",
            border: "1px solid var(--c-redSurface)",
            fontSize: 13, fontWeight: 700, cursor: "pointer",
          }}
        >
          {accion}
        </button>
      )}
    </div>
  );
}
