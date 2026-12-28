// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · BottomDock — navegación inferior en móvil
//
//  En pantallas estrechas el rail lateral queda colapsado a una columna de
//  iconos de 64 px pegada al borde izquierdo: ocupa ancho del contenido y cae
//  lejos del pulgar. Esta barra la sustituye en móvil con el patrón que la
//  gente ya conoce de las apps nativas.
//
//  SOLO 4 ENTRADAS, de las nueve que tiene el rail. Un dock con nueve iconos
//  deja de ser navegación y pasa a ser una rejilla donde no se acierta: cada
//  destino bajaría de los 44 px que recomienda Apple como objetivo táctil
//  mínimo. El resto sigue accesible desde el rail y desde el buscador (⌘K).
//
//  La elección no es arbitraria: son las cuatro pantallas con contenido que
//  cambia a diario y a las que se vuelve. El mapa, TV, los juegos y el Lab se
//  visitan con intención, no de paso.
// ════════════════════════════════════════════════════════════════════════════
import Icon from "../icons.jsx";
import { useT } from "../../i18n/contexto.js";

/** Las cuatro de siempre, en el orden en que se usan. */
const DESTINOS = [
  { id: "calendar",  icon: "calendar" },
  { id: "standings", icon: "standings" },
  { id: "fantasy",   icon: "podium" },
  { id: "feed",      icon: "feed" },
];

/**
 * @param {{activa: string, ir: (id: string) => void}} props
 */
export default function BottomDock({ activa, ir }) {
  const t = useT();

  return (
    <nav
      aria-label={t("nav.dockAria")}
      className="ms-glass"
      style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40,
        display: "flex",
        borderTop: "1px solid var(--c-lineSubtle)",
        // El hueco de la barra de gestos del teléfono. Sin esto, en iOS los
        // iconos quedan debajo del indicador de inicio y no se pueden tocar.
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {DESTINOS.map(({ id, icon }) => {
        const on = activa === id;
        return (
          <button
            key={id}
            onClick={() => ir(id)}
            aria-current={on ? "page" : undefined}
            style={{
              flex: 1,
              // 52 px de alto más el área táctil del padding: por encima de
              // los 44 que se recomiendan como mínimo.
              minHeight: 52,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 3,
              padding: "7px 0 6px",
              background: "none", border: "none", cursor: "pointer",
              color: on ? "var(--c-text)" : "var(--c-textMuted)",
            }}
          >
            {/* Marca de la pestaña activa, arriba y no debajo del icono: el
                dedo tapa la parte baja justo al pulsar. */}
            <span
              aria-hidden="true"
              style={{
                position: "absolute", top: 0, width: 22, height: 2,
                background: on ? "var(--c-gold)" : "transparent",
              }}
            />
            <Icon name={icon} size={19} />
            <span style={{ fontSize: 10, fontWeight: on ? 700 : 500, letterSpacing: ".01em" }}>
              {t(`nav.${id}`)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
