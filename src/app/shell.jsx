// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · AppShell (command center) — Fase 0.5
//  Skeleton navegable: NavRail + TopBar + CommandBar ⌘K + área de contenido.
//  Tema vía variables CSS (--c-*) → toggle instantáneo. Datos: searchData.js.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useRef, useMemo, useCallback, Component, lazy, Suspense } from "react";
import Icon from "./icons.jsx";
import { useTheme } from "../design/theme.js";
import { layout } from "../design/tokens.js";
import { SERIES_CLASS } from "../data/seriesKeys.js";
import { I18nProvider } from "../i18n/index.jsx";
import { useT } from "../i18n/contexto.js";
import { useIsTablet, useMediaQuery } from "./useMediaQuery.js";
import { usePrefs } from "./usePrefs.js";
import { UPCOMING_RACES, normRaceSeries } from "../data/calendar.js";
import { coincide } from "../data/nombres.js";
import { SkeletonCard } from "./components/Skeleton.jsx";
import { FLAGS } from "../config/flags.js";
import { useAdConsent } from "./useAdConsent.js";
import { useAnalytics, debeMedir } from "./useAnalytics.js";
import { useRuta } from "./useRuta.js";
import ConsentBanner from "./components/ConsentBanner.jsx";
import BottomDock from "./components/BottomDock.jsx";

// Code-splitting: cada pantalla en su propio chunk (carga bajo demanda).
// AccountSheet y AdSlot van perezosos: arrastran el SDK de Supabase
// (~35 kB gz — AdSlot lo usa vía useSubscription, para no mostrar el
// hueco a usuarios Pro) que si no dejaría el bundle principal ~200 kB
// más pesado solo para saber si hay sesión iniciada.
const AccountSheet = lazy(() => import("./components/AccountSheet.jsx"));
const AdSlot = lazy(() => import("./components/AdSlot.jsx"));
const Standings = lazy(() => import("./screens/Standings.jsx"));
const Explore   = lazy(() => import("./screens/Explore.jsx"));
const Calendar  = lazy(() => import("./screens/Calendar.jsx"));
const TV        = lazy(() => import("./screens/TV.jsx"));
const Feed       = lazy(() => import("./screens/Feed.jsx"));
const Lab        = lazy(() => import("./screens/Lab.jsx"));
const Fantasy    = lazy(() => import("./screens/Fantasy.jsx"));
const Games      = lazy(() => import("./screens/Games.jsx"));
const CircuitMap = lazy(() => import("./screens/CircuitMap.jsx"));

// ── Navegación: 8 destinos ───────────────────────────────────────────────────
// Las etiquetas se resuelven con i18n en el momento de pintar: aquí solo va la
// clave, para que cambiar de idioma no exija recrear la estructura.
const NAV = [
  { id:"calendar",  icon:"calendar" },
  { id:"fantasy",   icon:"podium" },
  { id:"standings", icon:"standings" },
  { id:"explore",   icon:"explore" },
  { id:"map",       icon:"map" },
  { id:"tv",        icon:"tv" },
  { id:"feed",      icon:"feed" },
  { id:"games",     icon:"star" },
  { id:"lab",       icon:"lab" },
];
// Grupos de series para el TopBar — cada grupo con >1 elemento se muestra como
// un desplegable (categoría ▾). Añadir una categoría nueva: añadir un objeto aquí.
// Añadir una serie a una categoría existente: añadir su nombre a `items`.
const SERIES_GROUPS = [
  { key:"formula",   items:["F1","F2","F3","IndyCar","SuperFormula","FormulaE","F1Academy","FREC","F4"] },
  { key:"bikes",     items:["MotoGP","Moto2","Moto3","WorldSBK","RookiesCup","MotoAmerica","BSB"] },
  { key:"oval",      items:["NASCAR","IndyCar","IndyNXT","Xfinity","Trucks"] },
  { key:"electric",  items:["FormulaE"] },
  { key:"endurance", items:["WEC","IMSA","ELMS","AsianLMS"] },
  { key:"gt",        items:["GTWS","DTM","Supercars","PorscheCup","SuperGT","BTCC"] },
  { key:"offroad",   items:["WRC","MXGP"] },
];
const SERIES = [...new Set(SERIES_GROUPS.flatMap(g => g.items))];

// Pantallas donde puede aparecer publicidad: las que tienen contenido escrito
// propio (trayectorias de pilotos, historia de equipos, fichas de circuitos y
// las notas de cada sistema de puntuación). Se dejan fuera a propósito las
// herramientas (Fantasy, Lab), la guía de TV y el calendario —poco texto— y el
// Feed, que muestra titulares de terceros.
const PANTALLAS_CON_ANUNCIO = new Set(["explore", "standings", "map"]);

// ── Fallback de carga (mientras se descarga el chunk de la pantalla) ──────────
function ScreenLoader() {
  return (
    <div style={{ height:"100%", overflow:"hidden", padding:"24px 28px" }}>
      <SkeletonCard lines={3} />
      <SkeletonCard lines={4} />
      <SkeletonCard lines={2} />
    </div>
  );
}

// ── Chunks caducados tras un despliegue ──────────────────────────────────────
//  Vite pone un hash en el nombre de cada trozo, asi que al desplegar cambian
//  todos. Una pestaña abierta desde ANTES del despliegue sigue pidiendo los
//  nombres de su build, que el servidor ya no tiene: al entrar en cualquier
//  vista perezosa salta "Failed to fetch dynamically imported module" y se
//  queda en el error. No es que la vista este rota, es que la pagina esta
//  vieja; recargar la arregla, porque el index.html nuevo trae los nombres
//  nuevos. Antes el usuario tenia que darse cuenta y recargar a mano.
export const esChunkCaducado = (err) => /dynamically imported module|Importing a module script failed|error loading dynamically imported module/i
  .test(String(err?.message || err));

// Se recarga como mucho una vez cada 10 s. Sin ese freno, una vista que falle
// DE VERDAD al montarse dejaria la pagina recargandose en bucle. La ventana en
// vez de una marca permanente hace que esto siga funcionando en el siguiente
// despliegue sin tener que acordarse de limpiar nada.
const CLAVE_RECARGA = "ms_recarga_chunk";
const VENTANA_RECARGA = 10000;

export function recargarUnaVez() {
  try {
    const ahora = Date.now();
    if (ahora - Number(sessionStorage.getItem(CLAVE_RECARGA) || 0) < VENTANA_RECARGA) return false;
    sessionStorage.setItem(CLAVE_RECARGA, String(ahora));
  } catch { return false; }  // sin sessionStorage no hay freno: mejor el error a la vista que un bucle
  window.location.reload();
  return true;
}

// ── Error boundary (evita pantallas en blanco si una vista falla) ────────────
// Es un componente de clase, así que no puede usar hooks: el texto traducido
// llega por prop desde quien lo monta.
class ErrorBoundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) {
    if (esChunkCaducado(err)) recargarUnaVez();
  }
  render() {
    if (this.state.err) return (
      <div style={{ height:"100%", display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", gap:12, padding:24, textAlign:"center", color:"var(--c-textDim)" }}>
        <div style={{ width:50, height:50, border:"1px solid var(--c-red)", display:"flex",
          alignItems:"center", justifyContent:"center", color:"var(--c-red)" }}><Icon name="close" size={24} /></div>
        <div style={{ fontSize:14, color:"var(--c-text)" }}>{this.props.mensaje}</div>
        <div className="ms-mono" style={{ fontSize:11, color:"var(--c-textMuted)", maxWidth:420, wordBreak:"break-word" }}>
          {String(this.state.err?.message || this.state.err)}
        </div>
        {/* Si el recargado automatico esta frenado por la ventana, al menos hay
            un boton: quedarse mirando un error sin salida es lo peor de todo. */}
        <button onClick={() => window.location.reload()}
          style={{ marginTop:4, padding:"9px 18px", background:"var(--c-redSurface)",
            color:"var(--c-onRed)", border:"1px solid var(--c-redSurface)",
            fontSize:13, fontWeight:700, cursor:"pointer" }}>
          {this.props.textoRecargar}
        </button>
      </div>
    );
    return this.props.children;
  }
}

// ── NavRail ──────────────────────────────────────────────────────────────────
function NavRail({ items, active, setActive, collapsed, setCollapsed, lockCollapsed }) {
  const t = useT();
  const W = collapsed ? layout.rail : layout.railExpanded;
  return (
    <nav aria-label={t("nav.aria")} style={{
      width:W, flexShrink:0, background:"var(--c-surface)", borderRight:"1px solid var(--c-line)",
      display:"flex", flexDirection:"column", transition:"width .22s cubic-bezier(.4,0,.2,1)",
      overflow:"hidden", position:"relative",
    }}>
      {/* Marca */}
      <div style={{ height:layout.topbar, display:"flex", alignItems:"center", gap:10,
        padding:"0 16px", borderBottom:"1px solid var(--c-line)" }}>
        <img src="/icons/icon-96.png" alt="" width={28} height={28} style={{ flexShrink:0 }} />
        {!collapsed && <span className="ms-display" style={{ fontSize:15, fontWeight:700,
          letterSpacing:"1.5px", whiteSpace:"nowrap" }}>MOTORSPHERE</span>}
      </div>

      {/* Items */}
      <div style={{ flex:1, padding:"8px", overflowY:"auto" }}>
        {items.map(item => {
          const on = active === item.id;
          const label = t(`nav.${item.id}`);
          return (
            <button key={item.id} onClick={() => setActive(item.id)} title={collapsed?label:undefined}
              aria-current={on ? "page" : undefined}
              style={{
                position:"relative", display:"flex", alignItems:"center", gap:12, width:"100%",
                padding:"10px 12px", marginBottom:2, background:on?"var(--c-surface3)":"transparent",
                border:"none", cursor:"pointer", color:on?"var(--c-text)":"var(--c-textDim)",
                justifyContent:collapsed?"center":"flex-start", transition:"background .13s,color .13s",
                textAlign:"left",
              }}
              onMouseEnter={e=>{ if(!on) e.currentTarget.style.background="var(--c-surface2)"; }}
              onMouseLeave={e=>{ if(!on) e.currentTarget.style.background="transparent"; }}>
              {on && <span style={{ position:"absolute", left:0, top:8, bottom:8, width:3, background:"var(--c-gold)" }} />}
              <Icon name={item.icon} size={18} style={{ flexShrink:0 }} />
              {!collapsed && <span style={{ fontSize:13, fontWeight:on?600:500 }}>{label}</span>}
            </button>
          );
        })}
      </div>

      {/* Colapsar (oculto cuando el rail está bloqueado por tamaño de pantalla) */}
      {!lockCollapsed && (
        <div style={{ padding:8, borderTop:"1px solid var(--c-line)" }}>
          <button onClick={() => setCollapsed(c=>!c)} aria-label={collapsed?t("nav.expand"):t("nav.collapse")}
            style={{ display:"flex", alignItems:"center", gap:12, width:"100%", padding:"9px 12px",
              background:"transparent", border:"none", cursor:"pointer", color:"var(--c-textMuted)",
              justifyContent:collapsed?"center":"flex-start" }}>
            <Icon name={collapsed?"chevronR":"chevronL"} size={16} />
            {!collapsed && <span style={{ fontSize:12, color:"var(--c-textDim)" }}>{t("nav.collapse")}</span>}
          </button>
        </div>
      )}
      {/* Disclaimer legal — solo visible con el rail expandido */}
      {!collapsed && (
        <div style={{ padding:"6px 14px 10px" }}>
          <p style={{ margin:0, fontSize:9, lineHeight:1.5, color:"var(--c-textMuted)" }}>
            {t("nav.disclaimer")}
          </p>
          <a href="/sobre" style={{ display:"inline-block", marginTop:6, fontSize:11, color:"var(--c-textDim)" }}>{t("nav.sobre")}</a>
        </div>
      )}
    </nav>
  );
}

// ── Llamada a la acción ──────────────────────────────────────────────────────
// Una sola en toda la app. Va sobre el contenido y no dentro del rail porque
// el rail se colapsa por debajo de 1024 px y ahí no la vería ni la mitad de la
// gente. Se descarta con la ✕ y no vuelve.
function CtaCuenta({ onAccount, onCerrar }) {
  const t = useT();
  // En pantalla estrecha la descripción sobra: se corta a media frase y empuja
  // el contenido hacia abajo. Se queda el titular, que ya dice qué se gana.
  const estrecho = useMediaQuery("(max-width: 560px)");
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap",
      padding:estrecho ? "8px 10px" : "9px 16px", background:"var(--c-surface2)",
      borderBottom:"1px solid var(--c-line)", borderLeft:"3px solid var(--c-gold)" }}>
      <span style={{ fontSize:12.5, fontWeight:700, flexShrink:0 }}>{t("cta.titulo")}</span>
      {!estrecho && (
        <span className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", flex:"1 1 180px", minWidth:0 }}>
          {t("cta.texto")}
        </span>
      )}
      {estrecho && <span style={{ flex:1 }} />}
      <button onClick={onAccount}
        style={{ padding:"6px 14px", background:"var(--c-goldSurface)", color:"var(--c-onGold)",
          border:"none", cursor:"pointer", fontSize:12, fontWeight:700, flexShrink:0 }}>
        {t("cta.boton")}
      </button>
      <button onClick={onCerrar} aria-label={t("common.close")}
        style={{ background:"none", border:"none", cursor:"pointer", color:"var(--c-textDim)",
          display:"flex", padding:4, flexShrink:0 }}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

// ── TopBar ───────────────────────────────────────────────────────────────────
// ── Botón de una serie individual (usado dentro y fuera de desplegables) ─────
function SeriesBtn({ s, on, onClick, menuItem }) {
  const t = useT();
  return (
    <button role={menuItem?"menuitem":"tab"} aria-selected={!menuItem?on:undefined} onClick={onClick}
      style={menuItem ? {
        display:"flex", alignItems:"center", gap:8, width:"100%", padding:"8px 12px",
        background:on?"var(--c-surface3)":"transparent", border:"none", cursor:"pointer",
        color:on?"var(--c-text)":"var(--c-textDim)", fontWeight:on?700:500,
        fontSize:12.5, textAlign:"left", whiteSpace:"nowrap",
      } : {
        // Chip translúcido: el estado activo se marca con superficie Y borde,
        // no solo con negrita. Con 31 series en la barra, distinguir la activa
        // por el grosor de la fuente obliga a comparar unas con otras.
        display:"inline-flex", alignItems:"center", gap:6,
        padding:"6px 12px", fontSize:12, fontWeight:on?700:500, whiteSpace:"nowrap",
        background:on?"var(--c-surface3)":"transparent",
        border:"1px solid",
        borderColor:on?"var(--c-line)":"var(--c-lineSubtle)",
        color:on?"var(--c-text)":"var(--c-textDim)",
        cursor:"pointer", flexShrink:0,
      }}>
      {menuItem && <span style={{ width:5, height:5, flexShrink:0, background:on?"var(--c-gold)":"transparent" }} />}
      {s}
      {menuItem && SERIES_CLASS[s] && (
        <span style={{ marginLeft:"auto", paddingLeft:14, fontSize:10, fontWeight:500,
          color:"var(--c-textMuted)" }}>{t(`class.${SERIES_CLASS[s]}`)}</span>
      )}
    </button>
  );
}

// ── Categoría del TopBar: botón directo si tiene 1 serie, desplegable si tiene varias ─
// El desplegable usa position:fixed (con coordenadas calculadas) en vez de absolute:
// el carril de series tiene overflow-x:auto, que por la CSSOM fuerza overflow-y a
// "auto" también (recorta el eje "visible"), así que un panel absolute anclado al
// botón quedaría recortado. position:fixed escapa a ese recorte.
const MENU_MIN_W = 180;

function SeriesGroup({ group, series, setSeries, openIdx, setOpenIdx, idx }) {
  const t = useT();
  const closeTimer = useRef(null);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null);
  const isOpen = openIdx === idx;
  const activeInGroup = group.items.includes(series);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // El panel se ancla al botón pero se recorta contra el viewport: en móvil, un
  // grupo cerca del borde derecho lo dejaba fuera de pantalla por completo.
  const colocar = useCallback((ancho) => {
    if (!wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const margen = 8;
    const left = Math.max(margen, Math.min(r.left, window.innerWidth - ancho - margen));
    setPos(prev => (prev && prev.left === left && prev.top === r.bottom + 6)
      ? prev
      : { top: r.bottom + 6, left });
  }, []);

  // Primera colocación con el ancho mínimo conocido; el panel aún no existe.
  useEffect(() => { if (isOpen) colocar(MENU_MIN_W); }, [isOpen, colocar]);

  // Ref de callback: se dispara en cuanto el panel entra en el DOM, que es el
  // único momento en que se puede medir su ancho real.
  const medirMenu = useCallback((node) => {
    menuRef.current = node;
    if (node) colocar(node.offsetWidth);
  }, [colocar]);

  if (group.items.length === 1) {
    const s = group.items[0];
    return <SeriesBtn s={s} on={series === s} onClick={() => setSeries(s)} />;
  }

  const openNow   = () => { clearTimeout(closeTimer.current); setOpenIdx(idx); };
  const closeSoon = () => { closeTimer.current = setTimeout(() => setOpenIdx(g => g === idx ? null : g), 140); };

  return (
    <div ref={wrapRef} onMouseEnter={openNow} onMouseLeave={closeSoon} style={{ position:"relative", flexShrink:0 }}>
      <button role="tab" aria-haspopup="true" aria-expanded={isOpen} aria-selected={activeInGroup}
        onClick={() => setOpenIdx(g => g === idx ? null : idx)}
        style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"6px 12px", fontSize:12,
          fontWeight:activeInGroup?700:500, whiteSpace:"nowrap",
          background:activeInGroup?"var(--c-surface3)":"transparent", border:"1px solid",
          // Mismo tratamiento que el chip suelto: el filo tenue da forma al
          // grupo sin competir con el activo, que sí lleva borde de control.
          borderColor:activeInGroup?"var(--c-line)":"var(--c-lineSubtle)",
          color:activeInGroup?"var(--c-text)":"var(--c-textDim)",
          cursor:"pointer", flexShrink:0 }}>
        {t(`group.${group.key}`)}
        {activeInGroup && <span style={{ width:5, height:5, background:"var(--c-gold)" }} />}
        <Icon name="chevronD" size={11}
          style={{ opacity:.7, transform:isOpen?"rotate(180deg)":"none", transition:"transform .16s ease" }} />
      </button>
      {isOpen && pos && (
        <div ref={medirMenu} role="menu" aria-label={t(`group.${group.key}`)} className="ms-fade"
          onMouseEnter={openNow} onMouseLeave={closeSoon}
          style={{ position:"fixed", top:pos.top, left:pos.left, minWidth:MENU_MIN_W,
            maxWidth:"calc(100vw - 16px)", zIndex:60,
            background:"var(--c-surface2)", border:"1px solid var(--c-line)",
            boxShadow:"0 12px 28px rgba(0,0,0,.35)", padding:"4px 0" }}>
          {group.items.map(s => (
            <SeriesBtn key={s} s={s} on={series === s} menuItem
              onClick={() => { setSeries(s); setOpenIdx(null); }} />
          ))}
        </div>
      )}
    </div>
  );
}

function TopBar({ series, setSeries, onOpenCmd, isDark, toggle, onBell, favCount, onAccount, userLabel }) {
  const t = useT();
  const [openIdx, setOpenIdx] = useState(null);
  const compact = useMediaQuery("(max-width: 640px)");
  const tablistRef = useRef(null);
  const [scrollEdges, setScrollEdges] = useState({ left:false, right:false });

  // El carril de categorías no cabe entero en móvil (6 grupos en ~300px): el
  // corte a media palabra ("Fo" de FormulaE) parecía un fallo. Estos degradados
  // en los bordes avisan de que hay más contenido con el que hacer scroll.
  const checkScrollEdges = useCallback(() => {
    const el = tablistRef.current;
    if (!el) return;
    setScrollEdges({
      left: el.scrollLeft > 4,
      right: el.scrollWidth - el.scrollLeft - el.clientWidth > 4,
    });
  }, []);
  useEffect(() => {
    const el = tablistRef.current;
    if (!el) return;
    checkScrollEdges();
    const ro = new ResizeObserver(checkScrollEdges);
    ro.observe(el);
    window.addEventListener("resize", checkScrollEdges);
    return () => { ro.disconnect(); window.removeEventListener("resize", checkScrollEdges); };
  }, [checkScrollEdges]);
  // La serie activa cambia el grosor (negrita) del botón correspondiente, lo
  // que puede alterar cuánto sobra por hacer scroll sin cambiar el ancho del contenedor.
  useEffect(() => { checkScrollEdges(); }, [series, checkScrollEdges]);

  // Cierra el desplegable abierto al hacer clic fuera, pulsar Escape, o hacer scroll/resize
  // (evita que el panel position:fixed quede con coordenadas obsoletas)
  useEffect(() => {
    if (openIdx == null) return;
    const close = () => setOpenIdx(null);
    const onDocClick = (e) => { if (!e.target.closest('[role="tablist"]')) close(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [openIdx]);

  // El selector de series es el control principal de la app, pero en una sola
  // fila a 375px se quedaba en ~107px (menos que un chip) mientras los iconos
  // ocupaban el doble. En móvil pasa a su propia fila a todo lo ancho.
  const seriesTablist = (
    <div style={{ position:"relative", flex:1, minWidth:0, display:"flex", alignItems:"center" }}>
      <div ref={tablistRef} role="tablist" aria-label={t("topbar.series")} onScroll={checkScrollEdges}
        style={{ display:"flex", width:"100%", minWidth:0, gap:0, overflowX:"auto", overflowY:"visible", alignItems:"center",
          scrollbarWidth:"none", msOverflowStyle:"none" }}>
        {SERIES_GROUPS.map((grp, gi) => (
          <div key={grp.key} style={{ display:"flex", alignItems:"center", flexShrink:0 }}>
            {gi > 0 && (
              <span style={{ width:1, height:18, background:"var(--c-line)", flexShrink:0, margin:"0 5px", opacity:.6 }} />
            )}
            <SeriesGroup group={grp} series={series} setSeries={setSeries}
              openIdx={openIdx} setOpenIdx={setOpenIdx} idx={gi} />
          </div>
        ))}
      </div>
      {scrollEdges.left && <div aria-hidden style={{ position:"absolute", left:0, top:0, bottom:0, width:20,
        pointerEvents:"none", background:"linear-gradient(to left, transparent, var(--c-bg))" }} />}
      {scrollEdges.right && <div aria-hidden style={{ position:"absolute", right:0, top:0, bottom:0, width:20,
        pointerEvents:"none", background:"linear-gradient(to right, transparent, var(--c-bg))" }} />}
    </div>
  );

  // Con la fila propia hay sitio para el buscador completo: en móvil ya no se
  // colapsa a icono y se lee "Buscar…" como en escritorio.
  const searchBtn = (
    <button onClick={onOpenCmd} aria-label={t("topbar.search")} style={{ display:"flex", alignItems:"center", gap:8,
      width: compact ? "auto" : 260, flex: compact ? 1 : undefined, minWidth:0, flexShrink: compact ? 1 : 0,
      justifyContent:"flex-start", padding:"7px 12px", background:"var(--c-surface2)",
      border:"1px solid var(--c-line)", cursor:"pointer", color:"var(--c-textDim)" }}>
      <Icon name="search" size={15} style={{ flexShrink:0 }} />
      <span className="ms-truncate" style={{ fontSize:13, flex:1, textAlign:"left" }}>{t("topbar.searchPlaceholder")}</span>
      {!compact && <kbd className="ms-mono" style={{ fontSize:10, padding:"1px 5px", background:"var(--c-surface3)",
        color:"var(--c-textDim)", border:"1px solid var(--c-line)" }}>⌘K</kbd>}
    </button>
  );

  if (compact) return (
    <header style={{ flexShrink:0, display:"flex", flexDirection:"column", gap:0,
      borderBottom:"1px solid var(--c-line)", background:"var(--c-bg)" }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px" }}>
        {searchBtn}
        <TopBarIcons onBell={onBell} favCount={favCount} isDark={isDark} toggle={toggle}
          onAccount={onAccount} userLabel={userLabel} />
      </div>
      <div style={{ display:"flex", padding:"0 12px 7px" }}>{seriesTablist}</div>
    </header>
  );

  return (
    <header style={{ height:layout.topbar, flexShrink:0, display:"flex", alignItems:"center",
      gap:10, padding:"0 16px", borderBottom:"1px solid var(--c-line)", background:"var(--c-bg)" }}>
      {seriesTablist}
      {searchBtn}
      <TopBarIcons onBell={onBell} favCount={favCount} isDark={isDark} toggle={toggle}
        onAccount={onAccount} userLabel={userLabel} />
    </header>
  );
}

// Alertas · tema · cuenta — compartidos por las dos disposiciones del TopBar
function TopBarIcons({ onBell, favCount, isDark, toggle, onAccount, userLabel }) {
  const t = useT();
  return (
    <>
      <button aria-label={t("topbar.alerts")} onClick={onBell} style={{ ...iconBtn, position:"relative" }}>
        <Icon name="bell" size={17} />
        {favCount>0 && <span style={{ position:"absolute", top:7, right:8, width:6, height:6, background:"var(--c-gold)" }} />}
      </button>
      <button aria-label={t("topbar.theme")} onClick={toggle} style={iconBtn}><Icon name={isDark?"sun":"moon"} size={17} /></button>
      <button aria-label={t("topbar.account")} onClick={onAccount}
        style={{ width:30, height:30, background:"var(--c-goldSurface)", color:"var(--c-onGold)", border:"none",
          cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:11, fontWeight:800, flexShrink:0 }}>
        {userLabel || <Icon name="user" size={16} />}
      </button>
    </>
  );
}
const iconBtn = { display:"flex", alignItems:"center", justifyContent:"center", width:34, height:34,
  background:"transparent", border:"none", cursor:"pointer", color:"var(--c-textDim)", flexShrink:0 };

// ── CommandBar (⌘K) ──────────────────────────────────────────────────────────
function CommandBar({ open, onClose, nav, setActive, gotoDriver, gotoTeam, gotoCircuit }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);
  useEffect(() => { if (open) { setQ(""); setSel(0); setTimeout(()=>inputRef.current?.focus(), 30); } }, [open]);

  // El catálogo de pilotos, equipos y circuitos pesa ~107 kB y solo hace falta
  // al escribir aquí, así que se baja la primera vez que se abre la paleta en
  // vez de cargarlo en el arranque de la app.
  const [catalogo, setCatalogo] = useState(null);
  useEffect(() => {
    if (!open || catalogo) return;
    let vivo = true;
    // Los circuitos salen del mapa: el catálogo solo tiene 18 de los 131.
    // Con los pilotos del Histórico que no tienen ficha (fichasHistoricas).
    Promise.all([import("../data/searchData.js"), import("../data/circuits.js"), import("../data/fichasHistoricas.auto.js")])
      .then(([datos, mapa, historicas]) => {
        if (!vivo) return;
        setCatalogo([
          ...datos.SEARCH_DATA.filter(d => d.type !== "circuito"),
          ...historicas.FICHAS_HISTORICAS,
          ...mapa.CIRCUITS.map(c => ({ type:"circuito", id:c.id, name:c.name, country:`${c.city}, ${c.country}` })),
        ]);
      })
      .catch(() => { if (vivo) setCatalogo([]); });   // sin catálogo, solo navegación
    return () => { vivo = false; };
  }, [open, catalogo]);

  const results = useMemo(() => {
    const navHits = nav.map(n => ({ kind:t("cmd.kind.goto"), label:t(`nav.${n.id}`),
      sub:t(`nav.${n.id}.sub`), icon:n.icon, go:()=>setActive(n.id) }));
    if (!q.trim()) return navHits;
    const busca = q.toLowerCase();
    const navMatches = navHits.filter(n => n.label.toLowerCase().includes(busca));
    const data = (catalogo || [])
      .filter(d => coincide(d.name||d.team, q) || (d.code||"").toLowerCase().includes(busca)
        || (d.type==="circuito" && coincide(d.country, q)))
      .slice(0, 8)
      .map(d => ({ kind:d.type==="piloto"?t("cmd.kind.driver"):d.type==="equipo"?t("cmd.kind.team"):t("cmd.kind.circuit"),
        label:d.name||d.team, sub:`${d.flag||""} ${d.team||d.country||d.cat||""}`.trim(),
        icon:d.type==="circuito"?"flag":d.type==="equipo"?"standings":"explore",
        go: d.type==="piloto" && d.code
          ? ()=>gotoDriver(d.code)
          : d.type==="circuito"
            ? ()=>gotoCircuit(d.id)
            : ()=>gotoTeam(d.name||d.team, d.cat) }));
    return [...navMatches, ...data];
  }, [q, nav, setActive, gotoDriver, gotoTeam, gotoCircuit, t, catalogo]);

  useEffect(() => { setSel(0); }, [q]);
  if (!open) return null;
  const choose = (i) => { results[i]?.go(); onClose(); };
  const onKey = (e) => {
    if (e.key==="ArrowDown"){ e.preventDefault(); setSel(s=>Math.min(s+1, results.length-1)); }
    else if (e.key==="ArrowUp"){ e.preventDefault(); setSel(s=>Math.max(s-1,0)); }
    else if (e.key==="Enter"){ e.preventDefault(); choose(sel); }
    else if (e.key==="Escape"){ onClose(); }
  };
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.55)",
      zIndex:100, display:"flex", justifyContent:"center", alignItems:"flex-start", paddingTop:"12vh" }}>
      <div onClick={e=>e.stopPropagation()} role="dialog" aria-label={t("cmd.aria")} className="ms-fade"
        style={{ width:560, maxWidth:"92vw", background:"var(--c-surface)", border:"1px solid var(--c-line)",
          boxShadow:"0 24px 60px rgba(0,0,0,.5)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, padding:"14px 16px",
          borderBottom:"1px solid var(--c-line)" }}>
          <Icon name="search" size={18} style={{ color:"var(--c-textDim)" }} />
          <input ref={inputRef} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={onKey}
            placeholder={t("cmd.placeholder")} aria-label={t("topbar.search")}
            style={{ flex:1, background:"transparent", border:"none", outline:"none",
              color:"var(--c-text)", fontSize:15 }} />
          <kbd className="ms-mono" style={{ fontSize:10, padding:"2px 6px", color:"var(--c-textMuted)",
            border:"1px solid var(--c-line)" }}>ESC</kbd>
        </div>
        <div style={{ maxHeight:360, overflowY:"auto", padding:"6px" }}>
          {results.length===0 && <div style={{ padding:"24px", textAlign:"center", color:"var(--c-textDim)",
            fontSize:13 }}>{t("cmd.noResults", { q })}</div>}
          {results.map((r,i)=>(
            <button key={i} onMouseEnter={()=>setSel(i)} onClick={()=>choose(i)}
              style={{ display:"flex", alignItems:"center", gap:12, width:"100%", padding:"10px 12px",
                background:i===sel?"var(--c-surface3)":"transparent", border:"none", cursor:"pointer",
                color:"var(--c-text)", textAlign:"left" }}>
              <Icon name={r.icon} size={16} style={{ color:"var(--c-textDim)", flexShrink:0 }} />
              <div style={{ flex:1, minWidth:0 }}>
                <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{r.label}</div>
                {r.sub && <div className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)" }}>{r.sub}</div>}
              </div>
              <span className="ms-label" style={{ color:"var(--c-textMuted)" }}>{r.kind}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Pantalla de reserva ──────────────────────────────────────────────────────
// Red de seguridad: las ocho entradas de NAV tienen pantalla propia, así que
// esto solo aparecería si se añadiera una nueva sin implementarla.
function Screen({ id }) {
  const t = useT();
  const meta = NAV.find(n=>n.id===id) || NAV[0];
  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column" }}>
      <div style={{ padding:"20px 28px", borderBottom:"1px solid var(--c-line)" }}>
        <div className="ms-label">{t(`nav.${meta.id}.sub`)}</div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:32, fontWeight:700, letterSpacing:"-.01em" }}>
          {t(`nav.${meta.id}`)}
        </h1>
      </div>
      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
        justifyContent:"center", gap:14, padding:24, color:"var(--c-textDim)" }}>
        <div style={{ width:54, height:54, border:"1px solid var(--c-line)", display:"flex",
          alignItems:"center", justifyContent:"center", color:"var(--c-textDim)" }}>
          <Icon name={meta.icon} size={26} />
        </div>
      </div>
    </section>
  );
}

// ── AppShell ─────────────────────────────────────────────────────────────────
// ── Favoritos (Mis categorías) + drawer de alertas ───────────────────────────
function useFavs() {
  const [favs, setFavs] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem("ms_favs") || "[]")); } catch { return new Set(); }
  });
  const toggleFav = useCallback((s) => setFavs(prev => {
    const n = new Set(prev); n.has(s) ? n.delete(s) : n.add(s);
    try { localStorage.setItem("ms_favs", JSON.stringify([...n])); } catch { /* ignore */ }
    return n;
  }), []);
  return { favs, toggleFav };
}

// ── Notificaciones de carrera (Push API del navegador) ───────────────────────
function useRaceNotifications(favs, t) {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem("ms_notif_enabled") === "1"; } catch { return false; }
  });

  const requestEnable = useCallback(() => {
    if (typeof Notification === "undefined") return;
    Notification.requestPermission().then(perm => {
      if (perm === "granted") {
        setEnabled(true);
        try { localStorage.setItem("ms_notif_enabled", "1"); } catch { /* ignore */ }
      }
    });
  }, []);

  const disable = useCallback(() => {
    setEnabled(false);
    try { localStorage.setItem("ms_notif_enabled", "0"); } catch { /* ignore */ }
  }, []);

  // Programa un aviso 1h antes de la próxima carrera de cada categoría seguida
  useEffect(() => {
    if (!enabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const now = Date.now();
    const timers = [...favs].map(s => {
      const next = UPCOMING_RACES
        .filter(r => normRaceSeries(r.series) === s && r.ts > now)
        .sort((a, b) => a.ts - b.ts)[0];
      if (!next) return null;
      const delay = (next.ts - 3600000) - now; // 1h antes del inicio
      if (delay <= 0 || delay > 2147000000) return null; // pasado o fuera de rango de setTimeout
      return setTimeout(() => {
        try {
          new Notification(`🏁 ${t("alerts.raceSoon", { serie: next.series })}`, {
            body: `${next.name} · ${next.circuit}`,
            icon: "/favicon.svg",
            tag: `ms-race-${next.key}`,
          });
        } catch { /* ignore */ }
      }, delay);
    }).filter(Boolean);
    return () => timers.forEach(clearTimeout);
  }, [enabled, favs, t]);

  return { enabled, requestEnable, disable };
}

function fmtDiff(ts, enCurso) {
  const diff = ts - Date.now();
  if (diff <= 0) return enCurso;
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((diff % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function AlertsDrawer({ open, onClose, favs, toggleFav, notifEnabled, onEnableNotif, onDisableNotif }) {
  const t = useT();
  const now = Date.now();
  // Próxima carrera por cada serie seguida
  const nextByS = useMemo(() => {
    const map = {};
    [...favs].forEach(s => {
      const next = UPCOMING_RACES
        .filter(r => normRaceSeries(r.series) === s && r.ts > now - 3600000)
        .sort((a,b) => a.ts - b.ts)[0];
      if (next) map[s] = next;
    });
    return map;
  }, [favs]);

  if (!open) return null;

  const followed = SERIES.filter(s => favs.has(s));
  const unfollowed = SERIES.filter(s => !favs.has(s));

  return (
    <>
      <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.5)", zIndex:90 }} />
      <aside role="dialog" aria-label={t("alerts.aria")} className="ms-fade" style={{ position:"fixed", top:0, right:0,
        bottom:0, width:"min(380px,94vw)", background:"var(--c-surface)", borderLeft:"1px solid var(--c-line)", zIndex:91,
        display:"flex", flexDirection:"column", boxShadow:"-16px 0 50px rgba(0,0,0,.5)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, padding:"16px 18px", borderBottom:"1px solid var(--c-line)" }}>
          <Icon name="bell" size={18} />
          <strong style={{ fontSize:15 }}>{t("alerts.title")}</strong>
          <div style={{ flex:1 }} />
          <button onClick={onClose} aria-label={t("common.close")} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--c-textDim)" }}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div style={{ flex:1, overflowY:"auto" }}>

          {/* Notificaciones de carrera (Push API) */}
          <div style={{ padding:"14px 18px", borderBottom:"1px solid var(--c-line)" }}>
            <button onClick={notifEnabled ? onDisableNotif : onEnableNotif}
              style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"9px 12px",
                background: notifEnabled ? "rgba(242,202,80,.1)" : "var(--c-surface2)",
                border:"1px solid", borderColor: notifEnabled ? "var(--c-gold)" : "var(--c-line)",
                cursor:"pointer", textAlign:"left" }}>
              <Icon name="bell" size={14} style={{ color: notifEnabled ? "var(--c-gold)" : "var(--c-textMuted)", flexShrink:0 }} />
              <span style={{ flex:1, fontSize:12, color: notifEnabled ? "var(--c-text)" : "var(--c-textDim)" }}>
                {notifEnabled ? t("alerts.notifOn") : t("alerts.notifOff")}
              </span>
              <span className="ms-label" style={{ fontSize:9, color: notifEnabled ? "var(--c-gold)" : "var(--c-textMuted)" }}>
                {notifEnabled ? t("alerts.on") : t("alerts.enable")}
              </span>
            </button>
          </div>

          {/* Próximas carreras de categorías seguidas */}
          {followed.length > 0 && (
            <div style={{ padding:"14px 18px" }}>
              <div className="ms-label" style={{ marginBottom:10 }}>{t("alerts.nextSessions")}</div>
              {followed.map(s => {
                const ev = nextByS[s];
                return (
                  <div key={s} style={{ display:"flex", gap:10, alignItems:"center", padding:"10px 12px",
                    marginBottom:4, background:"var(--c-surface2)", border:"1px solid var(--c-line)" }}>
                    <div style={{ fontSize:18, flexShrink:0 }}>{ev?.emoji || "🏁"}</div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>
                        {s}
                        <span className="ms-label" style={{ marginLeft:8, color:"var(--c-gold)", fontSize:8 }}>{t("alerts.following")}</span>
                      </div>
                      {ev ? (
                        <div className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)", marginTop:2 }}>
                          {ev.name} · {ev.circuit}
                        </div>
                      ) : (
                        <div style={{ fontSize:11, color:"var(--c-textMuted)", marginTop:2 }}>{t("alerts.noRaces")}</div>
                      )}
                    </div>
                    {ev && (
                      <div className="ms-mono" style={{ fontSize:12, fontWeight:700, flexShrink:0,
                        color: ev.ts - Date.now() <= 0 ? "var(--c-red)" : "var(--c-gold)" }}>
                        {fmtDiff(ev.ts, t("common.live"))}
                      </div>
                    )}
                    <button onClick={()=>toggleFav(s)} title={t("alerts.unfollow")}
                      style={{ background:"none", border:"none", cursor:"pointer", color:"var(--c-gold)", flexShrink:0, padding:4 }}>
                      <Icon name="star" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Lista de todas las categorías para seguir/dejar de seguir */}
          <div style={{ padding:"14px 18px", borderTop: followed.length > 0 ? "1px solid var(--c-line)" : "none" }}>
            <div className="ms-label" style={{ marginBottom:10 }}>
              {followed.length > 0 ? t("alerts.addMore") : t("alerts.chooseCats")}
            </div>
            {unfollowed.map(s => (
              <button key={s} onClick={()=>toggleFav(s)}
                style={{ display:"flex", alignItems:"center", gap:10, width:"100%",
                  padding:"9px 12px", marginBottom:3, background:"var(--c-surface2)",
                  border:"1px solid var(--c-line)", cursor:"pointer", color:"var(--c-textDim)", textAlign:"left" }}>
                <Icon name="star" size={14} style={{ color:"var(--c-textMuted)" }} />
                <span style={{ flex:1, fontSize:13 }}>{s}</span>
                <span className="ms-label" style={{ fontSize:9, color:"var(--c-textMuted)" }}>{t("alerts.follow")}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}

export default function AppShell() {
  return (
    <I18nProvider>
      <AppShellInterno />
    </I18nProvider>
  );
}

function AppShellInterno() {
  const t = useT();
  const { isDark, toggle } = useTheme();
  // La pantalla activa vive en la URL, no en un useState: ver useRuta.js.
  const [active, setActive] = useRuta();
  const [collapsed, setCollapsed] = useState(false);
  const isTablet = useIsTablet();
  const railCollapsed = isTablet || collapsed; // en pantallas estrechas el rail siempre va colapsado
  // Por debajo de 768 px la navegación pasa al dock inferior y el rail se
  // retira: mantener los dos sería navegación duplicada quitándole ancho al
  // contenido, que es justo lo que escasea en un móvil.
  const enMovil = useMediaQuery("(max-width: 767px)");
  const [series, setSeries] = useState("F1");
  const [cmd, setCmd] = useState(false);
  const [notif, setNotif] = useState(false);
  const [openDriver, setOpenDriver] = useState(null);
  const [openTeam, setOpenTeam] = useState(null);
  const [initialCircuitId, setInitialCircuitId] = useState(null);
  const [account, setAccount] = useState(false);
  // La llamada a la acción se descarta una vez y no vuelve.
  const [ctaFuera, setCtaFuera] = useState(() => {
    try { return localStorage.getItem("ms_cta_cuenta") === "fuera"; } catch { return false; }
  });
  const descartarCta = useCallback(() => {
    setCtaFuera(true);
    try { localStorage.setItem("ms_cta_cuenta", "fuera"); } catch { /* modo privado */ }
  }, []);
  const { favs, toggleFav } = useFavs();
  const { enabled: notifEnabled, requestEnable: enableNotif, disable: disableNotif } = useRaceNotifications(favs, t);
  const { prefs, setPrefs } = usePrefs(); // personalización (tamaño texto, animaciones, favoritos)
  const { consent, grant, deny } = useAdConsent();

  // Publicidad (Google AdSense): el script solo se pide a Google una vez el
  // usuario acepta el banner de consentimiento, y solo si hay cuenta
  // aprobada (FLAGS.ADSENSE_CLIENT_ID). El propio AdSlot (perezoso) ya
  // comprueba si el usuario es Pro para no mostrar el hueco — repetirlo aquí
  // obligaría a cargar el SDK de Supabase en el bundle principal solo para
  // esto, así que este efecto no distingue Pro: como mucho el script se pide
  // de más para un usuario Pro, sin que llegue a mostrarse ningún anuncio.
  useEffect(() => {
    if (consent !== "granted" || !FLAGS.ADSENSE_CLIENT_ID) return;
    if (document.getElementById("ms-adsense-script")) return;
    const script = document.createElement("script");
    script.id = "ms-adsense-script";
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${FLAGS.ADSENSE_CLIENT_ID}`;
    script.crossOrigin = "anonymous";
    document.head.appendChild(script);
  }, [consent]);

  // PWA: registra el service worker (cacheo offline del app shell) — SOLO en
  // producción. En dev interceptaría los módulos JS que sirve Vite y los serviría
  // cacheados aunque cambie el código o se reinicie el servidor.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* no disponible, no es crítico */ });
    } else {
      // Limpieza: si un SW quedó registrado de una sesión de dev anterior (antes
      // de este fix), lo desregistramos para que deje de servir JS cacheado.
      navigator.serviceWorker.getRegistrations()
        .then(regs => regs.forEach(r => r.unregister()))
        .catch(() => { /* ignore */ });
    }
  }, []);

  useAnalytics(consent);
  // Si no se puede medir (desarrollo, localhost o Do Not Track) y tampoco hay
  // anuncios, no hay nada que consentir y el banner sobra.
  const puedeMedir = useMemo(() => debeMedir(), []);

  const openCmd = useCallback(() => setCmd(true), []);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="k") { e.preventDefault(); setCmd(o=>!o); return; }
      const tag = document.activeElement?.tagName;
      if (tag==="INPUT" || tag==="TEXTAREA" || document.activeElement?.isContentEditable) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const idx = parseInt(e.key) - 1;
        if (idx >= 0 && idx < NAV.length) setActive(NAV[idx].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Deep-link al cargar: /map?circuit=ID abre directo el circuito compartido.
  // De qué pantalla se trata ya se ha encargado useRuta —incluido el formato
  // antiguo ?screen=map—; aquí solo queda el parámetro del circuito.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const circuit = params.get("circuit");
    if (circuit) setInitialCircuitId(circuit);
    // /explore?piloto=CÓDIGO: el enlace «abrir en la app» de las páginas fijas.
    const piloto = params.get("piloto");
    if (piloto) setOpenDriver(piloto);
  }, []);

  const goto = useCallback((id) => { setActive(id); setCmd(false); }, []);
  const gotoDriver = useCallback((code) => { setActive("explore"); setOpenDriver(code); setCmd(false); }, []);
  // La ficha de un equipo depende de la serie que se esté viendo: hay que
  // cambiar a la suya antes de abrirla.
  const gotoTeam = useCallback((name, cat) => { setActive("explore"); setSeries(cat); setOpenTeam(name); setCmd(false); }, []);
  const gotoCircuit = useCallback((id) => { setActive("map"); setInitialCircuitId(id); setCmd(false); }, []);

  // El contenedor raíz va con position:fixed + inset:0, no solo height:100vh.
  //
  // No es un capricho: con `height` la altura depende de UN valor, y basta con
  // que algo externo imponga `height:auto !important` sobre este nodo para que
  // el shell se derrumbe a la altura de su contenido (582 px medidos en una
  // ventana de 945) y deje el resto en negro. Pasa de verdad — lo hacen
  // extensiones y herramientas que preparan la página para capturarla entera —
  // y se vio igual en Chrome y en el navegador integrado.
  //
  // Con los cuatro bordes a 0 la altura se DERIVA de ellos, así que `auto` deja
  // de significar «lo que ocupe el contenido» y pasa a significar «de arriba
  // abajo». Comprobado en vivo: reaplicando height:auto !important, el shell
  // sigue llenando la ventana.
  //
  // height:100vh se queda detrás como respaldo por si `inset` no estuviera
  // disponible.
  return (
    <div style={{ display:"flex", position:"fixed", inset:0, height:"100vh",
      background:"var(--c-bg)", color:"var(--c-text)",
      overflow:"hidden", fontFamily:"var(--font-body)" }}>
      {!enMovil && (
        <NavRail items={NAV} active={active} setActive={setActive} collapsed={railCollapsed}
          setCollapsed={setCollapsed} lockCollapsed={isTablet} />
      )}
      <div style={{ flex:1, display:"flex", flexDirection:"column", minWidth:0 }}>
        <TopBar series={series} setSeries={setSeries} onOpenCmd={openCmd} isDark={isDark} toggle={toggle}
          onBell={()=>setNotif(true)} favCount={favs.size} onAccount={()=>setAccount(true)}
          userLabel={(prefs.displayName || "").trim().split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase() || null} />
        {!ctaFuera && !prefs.displayName && (
          <CtaCuenta
            onAccount={() => { setAccount(true); descartarCta(); }}
            onCerrar={descartarCta} />
        )}
        <main className="ms-grid-bg" key={active} style={{ flex:1, overflowY:"auto", minHeight:0,
          display:"flex", flexDirection:"column",
          // El dock va fijo encima del contenido, así que hay que reservarle
          // sitio o la última fila de cualquier lista queda debajo y no se
          // puede leer ni tocar.
          paddingBottom: enMovil ? "calc(60px + env(safe-area-inset-bottom, 0px))" : 0 }}>
          <ErrorBoundary key={active} mensaje={t("common.error.title")} textoRecargar={t("common.retry")}>
            <Suspense fallback={<ScreenLoader />}>
              {active==="standings" ? <Standings series={series} />
               : active==="explore"   ? <Explore series={series} openDriver={openDriver} onDriverOpened={()=>setOpenDriver(null)} openTeam={openTeam} onTeamOpened={()=>setOpenTeam(null)} onGoToMap={()=>goto("map")} />
               : active==="calendar"  ? <Calendar series={series} />
               : active==="map"       ? <CircuitMap initialCircuitId={initialCircuitId} onCircuitOpened={()=>setInitialCircuitId(null)} />
               : active==="tv"        ? <TV />
               : active==="feed"      ? <Feed />
               : active==="lab"       ? <Lab series={series} />
               : active==="fantasy"   ? <Fantasy />
               : active==="games"     ? <Games />
               : <Screen id={active} />}
            </Suspense>
          </ErrorBoundary>
          {/* El anuncio solo acompaña a pantallas con contenido editorial propio
              (fichas de pilotos, equipos y circuitos, y las clasificaciones con
              sus notas). Nunca en herramientas donde se crea o edita algo
              —Fantasy, Lab— ni en el Feed, cuyos titulares son de terceros:
              la política de AdSense lo prohíbe expresamente. */}
          {PANTALLAS_CON_ANUNCIO.has(active) && (
            <Suspense fallback={null}><AdSlot /></Suspense>
          )}
        </main>
      </div>
      {enMovil && <BottomDock activa={active} ir={goto} />}
      <CommandBar open={cmd} onClose={()=>setCmd(false)} nav={NAV} setActive={goto} gotoDriver={gotoDriver} gotoTeam={gotoTeam} gotoCircuit={gotoCircuit} />
      <AlertsDrawer open={notif} onClose={()=>setNotif(false)} favs={favs} toggleFav={toggleFav}
        notifEnabled={notifEnabled} onEnableNotif={enableNotif} onDisableNotif={disableNotif} />
      {account && (
        <Suspense fallback={null}>
          <AccountSheet onClose={()=>setAccount(false)} prefs={prefs} setPrefs={setPrefs}
            isDark={isDark} toggleTheme={toggle} />
        </Suspense>
      )}
      {/* El banner cubre DOS usos: publicidad y medición de visitas. Antes
          solo salía si AdSense estaba configurado; ahora también cuando solo
          hay medición, porque si no el consentimiento nunca se pediría y la
          analítica —que espera a ese permiso— no se cargaría jamás. */}
      {consent == null && (FLAGS.ADSENSE_CLIENT_ID || puedeMedir) && (
        <ConsentBanner onAccept={grant} onReject={deny} conAnuncios={!!FLAGS.ADSENSE_CLIENT_ID} />
      )}
    </div>
  );
}
