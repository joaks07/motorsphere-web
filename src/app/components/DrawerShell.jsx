// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · DrawerShell — panel lateral compartido (fichas de Explore)
//  Extraído de ProfileSheet/TeamProfileSheet/CircuitSheet para no triplicar el
//  overlay + accesibilidad de diálogo. Añade lo que las 3 fichas no tenían:
//  aria-modal, foco inicial en el cierre, trampa de foco (Tab no se escapa del
//  panel), cierre con Escape y restauración del foco al cerrar.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef } from "react";
import Icon from "../icons.jsx";
import { useT } from "../../i18n/contexto.js";

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export default function DrawerShell({ ariaLabel, onClose, children, width = "min(440px,94vw)" }) {
  const asideRef = useRef(null);
  const restoreFocusTo = useRef(null);

  useEffect(() => {
    restoreFocusTo.current = document.activeElement;
    const closeBtn = asideRef.current?.querySelector("[data-drawer-close]");
    (closeBtn || asideRef.current)?.focus();

    const onKeyDown = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !asideRef.current) return;
      const focusables = asideRef.current.querySelectorAll(FOCUSABLE);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      restoreFocusTo.current?.focus?.();
    };
  }, [onClose]);

  return (
    <>
      <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.5)", zIndex:90 }} />
      <aside ref={asideRef} role="dialog" aria-modal="true" aria-label={ariaLabel} tabIndex={-1} className="ms-xhair"
        style={{ position:"fixed", top:0, right:0, bottom:0, width, background:"var(--c-surface)",
          borderLeft:"1px solid var(--c-line)", zIndex:91, display:"flex", flexDirection:"column",
          boxShadow:"-16px 0 50px rgba(0,0,0,.5)", animation:"ms-fade .2s ease-out", outline:"none" }}>
        {children}
      </aside>
    </>
  );
}

// ── Cabecera compartida: icono + bloque de título + badge opcional + cerrar ───
export function DrawerHeader({ icon, iconBg, iconSize = 22, badge, onClose, children }) {
  const t = useT();
  return (
    <div style={{ padding:"18px 20px", borderBottom:"1px solid var(--c-line)", display:"flex", gap:14, alignItems:"center" }}>
      <div style={{ width:48, height:48, flexShrink:0, background: iconBg || "var(--c-surface3)", display:"flex",
        alignItems:"center", justifyContent:"center", fontSize:iconSize }}>{icon}</div>
      <div style={{ flex:1, minWidth:0 }}>{children}</div>
      {badge}
      <button data-drawer-close onClick={onClose} aria-label={t("common.close")} style={{ background:"none", border:"none",
        cursor:"pointer", color:"var(--c-textDim)" }}><Icon name="close" size={18} /></button>
    </div>
  );
}
