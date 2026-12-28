// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Mapa Mundial de Circuitos
//  Leaflet + react-leaflet + clustering. Filtros combinables, búsqueda en vivo
//  con auto-zoom, popups con enlace a Google Maps, geolocalización, compartir
//  circuito por URL. Solo se carga al visitar esta pantalla (chunk propio).
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "./CircuitMap.css";
import Icon from "../icons.jsx";
import ShareBtn from "../components/ShareBtn.jsx";
import { useWikiImage } from "../useWikiImage.js";
import { CIRCUITS, CATEGORIES, TYPE_TAGS, ALL_CATEGORY_KEYS, ALL_TAG_KEYS, circuitSummary, countryName } from "../../data/circuits.js";
import { useI18n } from "../../i18n/contexto.js";
import CreditoFoto from "../components/CreditoFoto.jsx";
import FichaCircuito from "../components/FichaCircuito.jsx";
import { UPCOMING_RACES } from "../../data/calendar.js";
import { rutaDe } from "../rutas.js";
import { salirHacia, rematarViaje } from "../viajeMapa.js";

// Cross-reference circuitos con próximas carreras (fuzzy match por nombre)
function buildCircuitRaceMap() {
  const now = Date.now();
  const normStr = s => (s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g," ").replace(/\s+/g," ").trim();
  const future = UPCOMING_RACES.filter(r => r.ts > now - 3600000).sort((a,b) => a.ts - b.ts);
  const result = new Map();
  // Palabras genéricas de nombres de circuito: sin filtrarlas, "Circuit de Spa"
  // casaba con cualquier carrera en un circuito llamado "Circuit ..." ajeno.
  const GENERIC = new Set(["circuit","circuito","international","internacional","autodromo","raceway","speedway","motorsport","street"]);
  for (const c of CIRCUITS) {
    const cWords = normStr(c.name).split(" ").filter(w => w.length >= 4 && !GENERIC.has(w));
    for (const race of future) {
      if (result.has(c.id)) break;
      const rStr = normStr(race.circuit + " " + race.name);
      if (cWords.some(w => rStr.includes(w))) { result.set(c.id, race); break; }
    }
  }
  return result;
}

function fmtCd(ts, enCurso) {
  const diff = ts - Date.now();
  if (diff <= 0) return enCurso;
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h` : `${h}h`;
}

// ── Fondo del mapa ──────────────────────────────────────────────────────────
//  CARTO dejó de servir sus basemaps sin clave: desde el 25/10/2026 respondían
//  200 con un PNG de 2 kB que es solo la marca de agua «API KEY REQUIRED», así
//  que el mapa salía vacío con el texto repetido por encima. No era un fallo
//  nuestro ni un corte pasajero: cambiaron la política.
//
//  Se pasa a los tiles del propio OpenStreetMap, que no piden clave. Condiciones
//  de su política de uso (operations.osmfoundation.org/policies/tiles), todas
//  cumplidas aquí:
//    · Atribución visible — la pone el control de Leaflet, abajo a la derecha.
//    · Cabecera Referer válida — la manda el navegador; vercel.json usa
//      «strict-origin-when-cross-origin», que sigue enviando el origen.
//    · Nada de descarga masiva ni precarga — el service worker ignora los
//      orígenes que no son suyos, así que no cachea ni un tile.
//
//  RIESGO QUE HAY QUE SABER: esa misma política avisa de que a los servicios
//  comerciales «se les puede retirar el acceso en cualquier momento». Con el
//  tráfico actual no es problema, pero si el sitio crece hay que pasarse a un
//  proveedor con acuerdo. La alternativa estudiada es OpenFreeMap (sin clave,
//  sin límites y sin restricción comercial en sus términos), que sirve tiles
//  VECTORIALES y obliga a MapLibre: 287 kB gzip, cuadruplicar esta pantalla.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
const WORLD_VIEW = { center: [20, 10], zoom: 2 };

const normalize = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ── Iconos de marcador (cacheados por color+estado para no recrear en cada render) ─
const iconCache = new Map();
// El punto visible va centrado en una caja transparente mayor: toda la caja es
// clicable, así el marcador se acierta con el dedo/ratón sin apuntar al píxel.
function markerIcon(color, active = false) {
  const key = color + (active ? ":on" : ":off");
  if (iconCache.has(key)) return iconCache.get(key);
  const s = active ? 20 : 14;
  const box = 32;
  const icon = L.divIcon({
    className: "ms-marker-wrap",
    html: `<div style="width:${box}px;height:${box}px;display:flex;align-items:center;justify-content:center;cursor:pointer"><div style="width:${s}px;height:${s}px;background:${color};border:2px solid #fff;box-shadow:0 0 0 1px ${color}${active ? `,0 0 0 6px ${color}44` : ""};"></div></div>`,
    iconSize: [box, box],
    iconAnchor: [box / 2, box / 2],
    popupAnchor: [0, -s / 2],
  });
  iconCache.set(key, icon);
  return icon;
}
const userIcon = L.divIcon({ className: "ms-marker-wrap", html: `<div class="ms-user-marker ms-pulse"></div>`, iconSize: [14, 14], iconAnchor: [7, 7] });

function clusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 32 : count < 30 ? 38 : 46;
  return L.divIcon({
    html: `<div class="ms-cluster-icon">${count}</div>`,
    className: "ms-cluster-wrap",
    iconSize: L.point(size, size),
  });
}

// ── Expone la instancia del mapa de Leaflet al componente padre ──────────────
function MapBridge({ onReady }) {
  const map = useMap();
  useEffect(() => { onReady(map); }, [map, onReady]);
  return null;
}

// ── Ficha dentro del popup ────────────────────────────────────────────────────
function CircuitCard({ c, nextRace, onFicha }) {
  const { t, lang } = useI18n();
  // Ruta real del mapa, no location.pathname: si se comparte desde otra
  // sección el enlace debe llevar al mapa igualmente. Los enlaces con el
  // formato antiguo (?screen=map) los sigue entendiendo useRuta.
  const shareUrl = `${location.origin}${rutaDe("map")}?circuit=${c.id}`;
  // Foto real vía Wikipedia (solo se consulta al abrir el popup; con caché local)
  // sinFoto corta la consulta a Wikipedia: para esos circuitos devuelve algo
  // equivocado —un logo, el ayuntamiento del pueblo— y es preferible quedarse
  // con el trazado dibujado, que al menos es cierto. Ver SIN_FOTO en circuits.js.
  const wiki = useWikiImage(c.image || c.sinFoto ? null : c.name);
  const imgSrc = c.image || wiki?.src;
  const credito = c.image ? c.credito : wiki;
  return (
    <div className="ms-circuit-popup">
      <div className="ms-circuit-popup-img">
        {imgSrc ? <img src={imgSrc} alt={c.name} loading="lazy"
            title={credito ? t("foto.credito", { titulo: credito.title || "", texto: [credito.autor, credito.licencia].filter(Boolean).join(" · ") || t("foto.fuente") }) : c.name}
            onError={e => { e.currentTarget.style.display = "none"; }}
            style={{ width:"100%", height:"100%", objectFit:"contain", padding:4 }} />
          : <Icon name="flag" size={26} />}
        {/* Todas salen de Wikimedia, también las de la tabla fija, y sus licencias
            obligan a mostrar autor y licencia. */}
        {imgSrc && <CreditoFoto wiki={credito} sobreImagen />}
      </div>
      <div className="ms-circuit-popup-body">
        <div className="ms-circuit-popup-title">{c.name}</div>
        <div className="ms-circuit-popup-sub">{c.city}, {countryName(c, lang)}</div>
        <div className="ms-circuit-popup-cats">
          {c.categories.map(k => (
            <span key={k} className="ms-circuit-popup-cat" style={{ background: CATEGORIES[k]?.color }}>
              {CATEGORIES[k]?.label || k}
            </span>
          ))}
        </div>
        <div style={{ fontSize:11, color:"var(--c-textDim)", lineHeight:1.5, margin:"8px 0 4px" }}>
          {circuitSummary(c, t, lang)}
        </div>
        {nextRace && (
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 8px", marginBottom:4,
            background:"rgba(242,202,80,.1)", border:"1px solid rgba(242,202,80,.3)" }}>
            <span style={{ fontSize:14 }}>{nextRace.emoji}</span>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:10, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{nextRace.name}</div>
              <div style={{ fontSize:9, color:"var(--c-textDim)" }}>{nextRace.series}</div>
            </div>
            <div className="ms-mono" style={{ fontSize:11, fontWeight:700, color:"var(--c-gold)", flexShrink:0 }}>
              {fmtCd(nextRace.ts, t("common.live"))}
            </div>
          </div>
        )}
        {c.length && <div className="ms-circuit-popup-row"><span>{t("map.length")}</span><b>{c.length}</b></div>}
        {c.record && <div className="ms-circuit-popup-row"><span>{t("map.record")}</span><b style={{ fontSize:9 }}>{c.record}</b></div>}
        <div className="ms-circuit-popup-row"><span>{t("map.coords")}</span><b>{c.lat.toFixed(4)}, {c.lon.toFixed(4)}</b></div>
        <button type="button" className="ms-circuit-popup-ficha" onClick={() => onFicha(c)}>
          {t("circuito.fichaTecnica")}
        </button>
        <div className="ms-circuit-popup-actions">
          <a className="primary" href={c.googleMaps} target="_blank" rel="noopener noreferrer">
            <Icon name="flag" size={12} /> {t("map.openMaps")}
          </a>
          {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer">{t("map.officialSite")}</a>}
          <ShareBtn title={c.name} text={`${c.city}, ${countryName(c, lang)}`} url={shareUrl} label={t("map.shareLabel")} style={{ width:"100%" }} />
        </div>
      </div>
    </div>
  );
}

export default function CircuitMap({ initialCircuitId, onCircuitOpened }) {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const [activeCats, setActiveCats] = useState(() => new Set());
  const [activeTags, setActiveTags] = useState(() => new Set());
  const [onlyUpcoming, setOnlyUpcoming] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [ficha, setFicha] = useState(null);
  const [userPos, setUserPos] = useState(null);
  const [geoStatus, setGeoStatus] = useState("idle"); // idle · loading · error
  const [toast, setToast] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Cross-reference: circuitId → próxima carrera
  const circuitRaceMap = useMemo(() => buildCircuitRaceMap(), []);

  const mapRef = useRef(null);
  const markerRefs = useRef({});
  const clusterRef = useRef(null);
  // Hace falta ESTADO, no basta el ref. El efecto del enlace profundo
  // comprobaba `mapRef.current` y, si el mapa aún no estaba montado, no hacía
  // nada; como asignar un ref no provoca re-render, el efecto no volvía a
  // ejecutarse nunca y ?circuit=… no abría la ficha jamás. Con un estado, el
  // montaje del mapa sí dispara el efecto otra vez.
  const [mapaListo, setMapaListo] = useState(false);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  // ── Filtrado combinado: categorías OR entre sí, tags OR entre sí, ambos AND, + búsqueda + upcoming ──
  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return CIRCUITS.filter(c => {
      if (activeCats.size > 0 && !c.categories.some(k => activeCats.has(k))) return false;
      if (activeTags.size > 0 && !c.tags.some(k => activeTags.has(k))) return false;
      if (onlyUpcoming && !circuitRaceMap.has(c.id)) return false;
      if (q) {
        const hay = normalize(`${c.name} ${c.city} ${c.country} ${countryName(c, lang)}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, activeCats, activeTags, onlyUpcoming, circuitRaceMap, lang]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return filtered.slice(0, 7);
  }, [query, filtered]);

  // ── Navegar a un circuito: vuela el mapa y abre su popup ─────────────────────
  const flyToCircuit = useCallback((c, { openPopup = true } = {}) => {
    const mapa = mapRef.current;
    if (!mapa) return;
    setSelectedId(c.id);
    salirHacia(mapa, [c.lat, c.lon]);
    if (!openPopup) return;

    // ── Abrir la ficha: por qué cuesta tanto ─────────────────────────────
    //  Primero había un setTimeout de 650 ms para un vuelo que dura 1100: el
    //  popup se abría a mitad de camino, cuando el marcador todavía podía
    //  estar agrupado, y abrir el popup de un marcador agrupado no hace nada.
    //  De ahí que buscar un circuito centrara el mapa pero no abriera su ficha.
    //
    //  Esperar a `moveend` tampoco sirve, y esto costó verlo: al elegir en el
    //  buscador se limpia la caja, la lista filtrada pasa de un marcador a los
    //  131 y React los vuelve a montar. Eso interrumpe la animación y el
    //  evento NO llega a dispararse nunca. Comprobado instrumentando: el
    //  manejador no corría ni una sola vez.
    //
    //  Tampoco vale la referencia guardada: el callback de ref ignora el
    //  desmontaje (`if (el)`), así que apunta al marcador viejo, ya retirado.
    //  Ni el grupo, que no siempre expone su instancia por `ref`.
    //
    //  Lo único estable es el MAPA y las COORDENADAS. Se reintenta un puñado
    //  de veces porque el grupo añade los marcadores por tandas
    //  (`chunkedLoading`) y puede no estar listo al primer intento.
    const esElNuestro = (m) => {
      const p = m?.getLatLng?.();
      return !!p && Math.abs(p.lat - c.lat) < 1e-6 && Math.abs(p.lng - c.lon) < 1e-6;
    };
    const marcadorVivo = () => {
      let encontrado = null;
      mapa.eachLayer(m => { if (!encontrado && esElNuestro(m)) encontrado = m; });
      if (encontrado) return encontrado;
      const capas = clusterRef.current?.getLayers?.() || [];
      return capas.find(esElNuestro) || markerRefs.current[c.id] || null;
    };

    let quedan = 8;
    let primerIntento = true;
    const intentar = () => {
      if (primerIntento) rematarViaje(mapa, [c.lat, c.lon]);
      primerIntento = false;
      const marcador = marcadorVivo();
      if (marcador?.isPopupOpen?.()) return;
      if (marcador) {
        const grupo = clusterRef.current;
        if (grupo?.zoomToShowLayer) grupo.zoomToShowLayer(marcador, () => marcador.openPopup());
        else marcador.openPopup();
      }
      if (--quedan > 0) setTimeout(intentar, 300);
    };
    setTimeout(intentar, 1200);
  }, []);

  // Buscar un circuito abre su ficha: el mapa se coloca detrás.
  const selectFromSearch = useCallback((c) => { flyToCircuit(c); setFicha(c); setQuery(""); }, [flyToCircuit]);

  // ── Deep-link: abre directamente un circuito si llega por URL compartida ─────
  useEffect(() => {
    if (!initialCircuitId || !mapaListo) return;
    const c = CIRCUITS.find(x => x.id === initialCircuitId);
    if (c) { flyToCircuit(c); setFicha(c); onCircuitOpened?.(); }
  }, [initialCircuitId, mapaListo, flyToCircuit, onCircuitOpened]);

  const toggleCat = (key) => setActiveCats(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const toggleTag = (key) => setActiveTags(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  const resetAll = useCallback(() => {
    setActiveCats(new Set()); setActiveTags(new Set()); setQuery(""); setSelectedId(null); setOnlyUpcoming(false);
    mapRef.current?.flyTo(WORLD_VIEW.center, WORLD_VIEW.zoom, { duration: 1 });
  }, []);

  const locateMe = useCallback(() => {
    if (!navigator.geolocation) { showToast(t("map.geoUnavailable")); return; }
    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserPos([latitude, longitude]);
        setGeoStatus("idle");
        mapRef.current?.flyTo([latitude, longitude], 8, { duration: 1.2 });
      },
      () => { setGeoStatus("error"); showToast(t("map.geoDenied")); },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [showToast, t]);

  const hasFilters = activeCats.size > 0 || activeTags.size > 0 || query.trim().length > 0 || onlyUpcoming;

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"18px 28px 14px", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div style={{ display:"flex", alignItems:"flex-start", gap:16, flexWrap:"wrap" }}>
          <div style={{ flex:1, minWidth:200 }}>
            <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("map.kicker")}</div>
            <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:28, fontWeight:700 }}>{t("map.title")}</h1>
          </div>

          {/* Buscador */}
          <div style={{ position:"relative", width:280, maxWidth:"100%" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px",
              background:"var(--c-surface2)", border:"1px solid var(--c-line)" }}>
              <Icon name="search" size={15} style={{ color:"var(--c-textDim)", flexShrink:0 }} />
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("map.searchPlaceholder")}
                aria-label={t("map.searchAria")}
                // Enter abre el primer resultado. Escribir «Suzuka» y pulsar
                // Enter no hacía nada: había que soltar el teclado e ir al
                // ratón, que es justo lo que no espera quien acaba de teclear.
                onKeyDown={e => { if (e.key === "Enter" && searchResults[0]) { e.preventDefault(); selectFromSearch(searchResults[0]); } }}
                style={{ flex:1, background:"none", border:"none", outline:"none", color:"var(--c-text)", fontSize:13 }} />
              {query && <button onClick={()=>setQuery("")} aria-label={t("common.clear")} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--c-textDim)", display:"flex", flexShrink:0 }}>
                <Icon name="close" size={13} />
              </button>}
            </div>
            {searchResults.length > 0 && (
              <div style={{ position:"absolute", top:"calc(100% + 4px)", left:0, right:0, zIndex:1000,
                background:"var(--c-surface3)", border:"1px solid var(--c-line)", boxShadow:"0 12px 32px rgba(0,0,0,.5)",
                maxHeight:280, overflowY:"auto" }}>
                {searchResults.map(c => (
                  <button key={c.id} onClick={()=>selectFromSearch(c)}
                    style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"9px 12px",
                      background:"none", border:"none", borderBottom:"1px solid var(--c-lineSoft)", cursor:"pointer",
                      color:"var(--c-text)", textAlign:"left" }}
                    onMouseEnter={e=>e.currentTarget.style.background="var(--c-surface2)"}
                    onMouseLeave={e=>e.currentTarget.style.background="none"}>
                    <span style={{ width:8, height:8, flexShrink:0, background:CATEGORIES[c.categories[0]]?.color || "var(--c-textMuted)" }} />
                    <div style={{ minWidth:0, flex:1 }}>
                      <div className="ms-truncate" style={{ fontSize:12, fontWeight:600 }}>{c.name}</div>
                      <div className="ms-truncate" style={{ fontSize:10, color:"var(--c-textDim)" }}>{c.city}, {countryName(c, lang)}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Barra de acciones + toggle filtros */}
        <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:12, flexWrap:"wrap" }}>
          <button onClick={()=>setFiltersOpen(o=>!o)} aria-expanded={filtersOpen}
            style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 12px",
              background: filtersOpen || hasFilters ? "var(--c-surface3)" : "var(--c-surface2)",
              border:"1px solid", borderColor: hasFilters ? "var(--c-gold)" : "var(--c-line)",
              color:"var(--c-text)", cursor:"pointer", fontSize:12, fontWeight:600 }}>
            <Icon name="layers" size={14} />
            {t("map.filters")} {(activeCats.size + activeTags.size) > 0 && `(${activeCats.size + activeTags.size})`}
          </button>
          {hasFilters && (
            <button onClick={resetAll} style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 12px",
              background:"none", border:"1px solid var(--c-line)", color:"var(--c-textDim)", cursor:"pointer",
              fontSize:12 }}>
              <Icon name="close" size={12} /> {t("map.showAll")}
            </button>
          )}
          <button onClick={() => setOnlyUpcoming(v => !v)} aria-pressed={onlyUpcoming}
            style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 12px",
              background: onlyUpcoming ? "var(--c-surface3)" : "var(--c-surface2)",
              border:"1px solid", borderColor: onlyUpcoming ? "var(--c-gold)" : "var(--c-line)",
              color: onlyUpcoming ? "var(--c-text)" : "var(--c-textDim)", cursor:"pointer", fontSize:12, fontWeight: onlyUpcoming?700:500 }}>
            🏁 {t("map.upcoming")} {onlyUpcoming && `(${filtered.length})`}
          </button>
          <button onClick={locateMe} disabled={geoStatus==="loading"} style={{ display:"flex", alignItems:"center", gap:7,
            padding:"6px 12px", background:"var(--c-surface2)", border:"1px solid var(--c-line)",
            color:"var(--c-text)", cursor:"pointer", fontSize:12, fontWeight:600 }}>
            <Icon name="locate" size={14} className={geoStatus==="loading" ? "ms-pulse" : undefined} />
            {geoStatus==="loading" ? t("map.locating") : t("map.myLocation")}
          </button>
          <div style={{ flex:1 }} />
          <span className="ms-label" style={{ color:"var(--c-textDim)" }}>
            {t("map.visible", { n: filtered.length, total: CIRCUITS.length })}
          </span>
        </div>

        {/* Panel de filtros */}
        {filtersOpen && (
          <div className="ms-fade" style={{ marginTop:12, padding:14, background:"var(--c-surface2)", border:"1px solid var(--c-line)" }}>
            <div className="ms-label" style={{ marginBottom:8, fontSize:9 }}>{t("map.categories")}</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:14 }}>
              {ALL_CATEGORY_KEYS.map(k => {
                const on = activeCats.has(k);
                const col = CATEGORIES[k].color;
                return (
                  <button key={k} onClick={()=>toggleCat(k)} aria-pressed={on}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 11px",
                      background: on ? "var(--c-surface3)" : "transparent", border:"1px solid",
                      borderColor: on ? col : "var(--c-line)", color: on ? "var(--c-text)" : "var(--c-textDim)",
                      cursor:"pointer", fontSize:11, fontWeight: on?700:500 }}>
                    <span style={{ width:7, height:7, background:col, flexShrink:0 }} />
                    {CATEGORIES[k].label}
                  </button>
                );
              })}
            </div>
            <div className="ms-label" style={{ marginBottom:8, fontSize:9 }}>{t("map.circuitType")}</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
              {ALL_TAG_KEYS.map(k => {
                const on = activeTags.has(k);
                const col = TYPE_TAGS[k].color;
                return (
                  <button key={k} onClick={()=>toggleTag(k)} aria-pressed={on}
                    style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 11px",
                      background: on ? "var(--c-surface3)" : "transparent", border:"1px solid",
                      borderColor: on ? col : "var(--c-line)", color: on ? "var(--c-text)" : "var(--c-textDim)",
                      cursor:"pointer", fontSize:11, fontWeight: on?700:500 }}>
                    <span style={{ width:7, height:7, background:col, flexShrink:0 }} />
                    {t(`tag.${k}`)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mapa */}
      {/* isolation: Leaflet usa z-index de hasta 1000 y, sin esto, sus popups quedan
          por encima de la ficha del circuito. */}
      <div className="ms-leaflet-wrap" style={{ position:"relative", flex:1, minHeight:0, isolation:"isolate" }}>
        <MapContainer center={WORLD_VIEW.center} zoom={WORLD_VIEW.zoom} minZoom={2} worldCopyJump
          style={{ width:"100%", height:"100%", background:"var(--c-bg)" }} zoomControl={true}>
          <MapBridge onReady={(map)=>{ mapRef.current = map; setMapaListo(true); }} />
          <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

          <MarkerClusterGroup ref={clusterRef} chunkedLoading iconCreateFunction={clusterIcon} maxClusterRadius={40} spiderfyOnMaxZoom>
            {filtered.map(c => (
              <Marker key={c.id} position={[c.lat, c.lon]} icon={markerIcon(CATEGORIES[c.categories[0]]?.color || "#888", c.id===selectedId)}
                ref={el => { if (el) markerRefs.current[c.id] = el; }}
                eventHandlers={{ click: () => setSelectedId(c.id) }}>
                <Popup minWidth={248} maxWidth={260}>
                  <CircuitCard c={c} nextRace={circuitRaceMap.get(c.id) || null} onFicha={setFicha} />
                </Popup>
              </Marker>
            ))}
          </MarkerClusterGroup>

          {userPos && <Marker position={userPos} icon={userIcon} />}
        </MapContainer>

        {/* Leyenda — todas las categorías (antes se truncaba a las 7 primeras y
            los marcadores de las 4 restantes aparecían sin entrada en la leyenda) */}
        <div style={{ position:"absolute", bottom:14, left:14, zIndex:500, background:"rgba(18,20,22,.92)",
          border:"1px solid var(--c-line)", padding:"10px 12px", maxWidth:200, maxHeight:"min(240px, 50vh)",
          overflowY:"auto", backdropFilter:"blur(6px)" }}>
          <div className="ms-label" style={{ fontSize:8, marginBottom:6 }}>{t("map.legend")}</div>
          <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
            {ALL_CATEGORY_KEYS.map(k => (
              <div key={k} style={{ display:"flex", alignItems:"center", gap:7 }}>
                <span style={{ width:8, height:8, flexShrink:0, background:CATEGORIES[k].color }} />
                <span style={{ fontSize:10, color:"var(--c-textDim)" }}>{CATEGORIES[k].label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="ms-fade" style={{ position:"absolute", bottom:14, right:14, zIndex:600,
            background:"var(--c-goldSurface)", color:"var(--c-onGold)", padding:"9px 16px", fontSize:12, fontWeight:700,
            maxWidth:"min(320px, 60vw)", wordBreak:"break-word" }}>
            {toast}
          </div>
        )}
      </div>
      {ficha && <FichaCircuito circuito={ficha} onClose={() => setFicha(null)} />}
    </section>
  );
}
