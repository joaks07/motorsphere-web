// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla Explore (enciclopedia) — Fase 3
//  Pilotos · Equipos · Circuitos + ficha de perfil. Datos: searchData + profiles.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo, useEffect } from "react";
import Icon from "../icons.jsx";
import DrawerShell, { DrawerHeader } from "../components/DrawerShell.jsx";
import GenericTrackIcon from "../components/GenericTrackIcon.jsx";
import Flag from "../components/Flag.jsx";
import { useWikiImage } from "../useWikiImage.js";
import { SEARCH_DATA } from "../../data/searchData.js";
import { CIRCUITS, countryName } from "../../data/circuits.js";
import { banderaDeIso } from "../../data/fichaCircuito.js";
import FichaCircuito from "../components/FichaCircuito.jsx";
import { biografiaDe } from "../../data/biografias.js";
import { titulosDe } from "../../data/titulos.js";
import { getTeamProfile } from "../../data/teamProfiles.js";
import { perfilEquipoAlDia } from "../../data/equiposAlDia.js";
import { MULTI_CHAMP } from "../../data/subChampionships.js";
import { RACE_RESULTS_2026 } from "../../data/raceResults.js";
import { esLider, perfilDeTemporada, perfilAlDia, temporadaEnTabla, lineaDeParrilla, cifrasDeCabecera } from "../../data/temporadaActual.js";
import { claveNombre, coincide, esCodigoGenerado } from "../../data/nombres.js";
import { trayectoriaDe, carreraVerificada } from "../../data/carreraVerificada.js";
import { useI18n } from "../../i18n/contexto.js";
import CreditoFoto from "../components/CreditoFoto.jsx";

export default function Explore({ series, openDriver, onDriverOpened, openTeam, onTeamOpened, onGoToMap }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState("drivers");
  const [sel, setSel] = useState(null);
  const [selTeam, setSelTeam] = useState(null);
  const [selCircuit, setSelCircuit] = useState(null);
  const [q, setQ] = useState("");
  // Los pilotos del Histórico sin ficha (fichasHistoricas.auto.js) son casi dos
  // mil: solo se bajan al buscar o al abrir uno desde la paleta (⌘K).
  const [historicas, setHistoricas] = useState(null);
  const hacenFaltaHistoricas = !!q.trim() || String(sel || "").startsWith("hist~");
  useEffect(() => {
    if (!hacenFaltaHistoricas || historicas) return;
    import("../../data/fichasHistoricas.auto.js").then((m) => setHistoricas(m.FICHAS_HISTORICAS));
  }, [hacenFaltaHistoricas, historicas]);

  // Sub-campeonato activo (solo para series multi-regional como F4, PorscheCup)
  const multiConf = MULTI_CHAMP[series];
  const [subChamp, setSubChamp] = useState(null); // se inicializa al primer sub disponible
  const activeSub = multiConf
    ? (subChamp && multiConf.subs.includes(subChamp) ? subChamp : multiConf.subs[0])
    : null;

  // Apertura directa desde ⌘K
  useEffect(() => {
    if (openDriver) {
      setTab("drivers");
      setSel(openDriver);
      onDriverOpened?.();
    }
  }, [openDriver]);

  useEffect(() => {
    if (openTeam) {
      setTab("teams");
      setSel(null);
      setSelTeam(openTeam);
      onTeamOpened?.();
    }
  }, [openTeam]);

  const items = useMemo(() => {
    const type = tab === "drivers" ? "piloto" : tab === "teams" ? "equipo" : "circuito";
    const t = q.trim();
    if (tab === "circuits") return circuitosDe(series, lang, t);
    const fuente = t && type === "piloto" && historicas ? [...SEARCH_DATA, ...historicas] : SEARCH_DATA;
    return fuente.filter(d => {
      if (d.type !== type) return false;
      if (d.cat !== series && !d.cats?.includes(series)) return false;
      // Filtro por sub-campeonato en series multi-regional
      if (activeSub && d.subcat) {
        if (d.subcat !== activeSub) return false;
      }
      if (t) return coincide(d.name || d.team, t);
      return true;
    });
  }, [tab, series, q, activeSub, lang, historicas]);

  const TABS = [{ id:"drivers", label:t("standings.label.drivers") }, { id:"teams", label:t("standings.label.teams") },
                { id:"circuits", label:t("explore.tabs.circuits") }];

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"18px 28px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>
          {t("explore.kicker", { series })}{activeSub ? ` · ${activeSub}` : ""}
        </div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.explore")}</h1>

        {/* Selector de sub-campeonato (solo para F4, PorscheCup, etc.) */}
        {multiConf && (
          <div role="tablist" aria-label={t("standings.subChampsAria", { series })}
            style={{ display:"flex", gap:6, marginTop:12, overflowX:"auto", paddingBottom:4 }}>
            {multiConf.subs.map(sub => {
              const on = activeSub === sub;
              const col = multiConf.colors[sub] || "var(--c-gold)";
              return (
                <button key={sub} role="tab" aria-selected={on}
                  onClick={() => { setSubChamp(sub); setSel(null); setSelTeam(null); setSelCircuit(null); }}
                  style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 12px", flexShrink:0,
                    background: on ? "var(--c-surface3)" : "transparent",
                    border: "1px solid", borderColor: on ? col : "var(--c-line)",
                    cursor:"pointer", fontSize:12,
                    fontWeight: on ? 700 : 500, color: on ? "var(--c-text)" : "var(--c-textDim)" }}>
                  <span style={{ fontSize:13 }}>{multiConf.flags[sub]}</span>
                  {sub}
                  {on && <span style={{ width:5, height:5, background:col, marginLeft:2 }} />}
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display:"flex", alignItems:"center", gap:16, marginTop:14 }}>
          <div role="tablist" style={{ display:"flex", gap:14, overflowX:"auto", scrollbarWidth:"none", msOverflowStyle:"none" }}>
            {TABS.map(tb => {
              const on = tab===tb.id;
              return (
                <button key={tb.id} role="tab" aria-selected={on} onClick={()=>{ setTab(tb.id); setSel(null); setSelTeam(null); setSelCircuit(null); }}
                  style={{ position:"relative", padding:"9px 0", flexShrink:0, whiteSpace:"nowrap", background:"none", border:"none", cursor:"pointer",
                    fontSize:13, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
                  {tb.label}
                  {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
                </button>
              );
            })}
          </div>
          <div style={{ flex:1 }} />
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 11px", background:"var(--c-surface2)",
            border:"1px solid var(--c-line)", width:220, marginBottom:8 }}>
            <Icon name="search" size={14} style={{ color:"var(--c-textDim)" }} />
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder={t("explore.filterPlaceholder")} aria-label={t("explore.filterAria")}
              style={{ flex:1, background:"none", border:"none", outline:"none", color:"var(--c-text)", fontSize:12 }} />
            {q && <button onClick={()=>setQ("")} aria-label={t("common.clear")} style={{ background:"none", border:"none",
              cursor:"pointer", color:"var(--c-textDim)", display:"flex" }}><Icon name="close" size={13} /></button>}
          </div>
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"18px 24px" }}>
          {items.length===0 && <Empty tab={tab} series={series} onGoMap={onGoToMap} t={t} />}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(240px, 1fr))", gap:12 }}>
            {items.map((d,i) => {
              const isDriver  = tab === "drivers";
              const isTeam    = tab === "teams";
              const isCircuit = tab === "circuits";
              const clickable = isDriver ||
                                (isTeam    && !!getTeamProfile(d.name, series)) ||
                                isCircuit;
              return (
                <EntityCard key={(d.code||d.name||i)+i} d={d} t={t}
                  clickable={clickable}
                  onClick={()=>{
                    if (isDriver)                             setSel(d.code);
                    if (isTeam    && getTeamProfile(d.name, series)) setSelTeam(d.name);
                    if (isCircuit)                            setSelCircuit(d.name);
                  }} />
              );
            })}
          </div>
      </div>

      {sel        && <ProfileSheet     code={sel}        item={SEARCH_DATA.find(d=>d.code===sel) || historicas?.find(d=>d.code===sel)}  series={series} onClose={()=>setSel(null)} t={t} />}
      {selTeam    && <TeamProfileSheet name={selTeam} series={series}
        item={SEARCH_DATA.find(d=>d.name===selTeam && d.type==="equipo" && d.cat===series)
              || SEARCH_DATA.find(d=>d.name===selTeam && d.type==="equipo")}
        onClose={()=>setSelTeam(null)} t={t} />}
      {selCircuit && <FichaCircuito circuito={aCircuito(SEARCH_DATA, selCircuit)} onClose={()=>setSelCircuit(null)} />}
    </section>
  );
}

// ── Circuitos ───────────────────────────────────────────────────────────────
//  El catálogo de fichas solo tenía 18 de los 131: la lista sale del mapa, y las
//  series de apoyo (F2, F3…), que no son categoría del mapa, del catálogo.
function circuitosDe(series, lang, filtro) {
  const delMapa = CIRCUITS.filter(c => c.categories.includes(series)).map(c => ({
    type:"circuito", name:c.name, country:countryName(c, lang), length:c.length, flag:banderaDeIso(c.countryIso),
  }));
  const nombres = new Set(delMapa.map(c => c.name));
  const lista = [...delMapa, ...SEARCH_DATA.filter(d => d.type === "circuito" && d.cat === series && !nombres.has(d.name))];
  return filtro ? lista.filter(d => coincide(d.name, filtro)) : lista;
}

/** Entrada completa del circuito; si solo está en el catálogo, lo que haya allí. */
function aCircuito(catalogo, nombre) {
  const clave = claveNombre(nombre);
  return CIRCUITS.find(c => claveNombre(c.name) === clave)
    || catalogo.find(d => d.type === "circuito" && d.name === nombre);
}

// ── Tarjeta de entidad ───────────────────────────────────────────────────────
function EntityCard({ d, clickable, onClick, t }) {
  const title = d.name || d.team;
  const sub = d.type==="circuito"
    ? `${d.country||""} · ${d.length||""}`
    : d.type==="equipo"
      ? d.drivers || d.cat || ""
      : d.retirado
        ? [t?.("explore.retirado"), d.retirado.anio, d.team].filter(Boolean).join(" · ")
        : `${d.team||d.cat||""}`;
  return (
    <button onClick={clickable ? onClick : undefined}
      className="ms-xhair"
      style={{ position:"relative", textAlign:"left", display:"flex", alignItems:"center", gap:12, padding:"14px",
        background:"var(--c-surface2)", border:"1px solid var(--c-line)", cursor:clickable?"pointer":"default",
        color:"var(--c-text)", transition:"border-color .14s, background .14s" }}
      onMouseEnter={e=>{ if(clickable){ e.currentTarget.style.borderColor="var(--c-gold)"; e.currentTarget.style.background="var(--c-surface3)"; } }}
      onMouseLeave={e=>{ e.currentTarget.style.borderColor="var(--c-line)"; e.currentTarget.style.background="var(--c-surface2)"; }}>
      <div style={{ width:38, height:38, flexShrink:0, background: d.color || "var(--c-surface3)", display:"flex",
        alignItems:"center", justifyContent:"center", fontSize:18 }}><Flag emoji={d.flag} size={22} /></div>
      <div style={{ minWidth:0, flex:1 }}>
        <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{title}</div>
        <div className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)" }}>{sub}</div>
      </div>
      {d.code && !esCodigoGenerado(d.code) && <span className="ms-mono ms-label" style={{ color:"var(--c-textMuted)", fontSize:10 }}>{d.code}</span>}
      {clickable && <Icon name="arrowRight" size={14} style={{ color:"var(--c-textMuted)", flexShrink:0 }} />}
    </button>
  );
}

// ── Ficha de piloto (drawer) ─────────────────────────────────────────────────
const POS_COLOR = { 1:"var(--c-gold)", 2:"#c7c7c7", 3:"#cd7f32" };
function posStyle(pos) {
  if (pos === 99) return { bg:"rgba(255,90,90,.14)", fg:"var(--c-red)" };
  if (pos <= 3) return { bg:"rgba(242,202,80,.14)", fg:POS_COLOR[pos] };
  if (pos <= 10) return { bg:"var(--c-surface2)", fg:"var(--c-text)" };
  return { bg:"transparent", fg:"var(--c-textDim)" };
}

function ProfileSheet({ code, item, series, onClose, t }) {
  // 402 de los 814 pilotos no tenían perfil y su ficha ni se abría. Sin biografía
  // escrita se enseña lo que sí sabemos: su temporada.
  const seasonResults = RACE_RESULTS_2026[series]?.drivers?.[code];
  const escrito = useMemo(() => perfilAlDia(biografiaDe(code, item)), [code, item]);
  const p = useMemo(() => escrito || (item ? perfilDeTemporada(item, series) : null), [escrito, item, series]);
  // La trayectoria sale de tablas, nunca de texto escrito (ver
  // data/carreraVerificada.js). Los dos índices pesan: se cargan aparte.
  const [indices, setIndices] = useState(null);
  const [sinIndices, setSinIndices] = useState(false);
  useEffect(() => {
    let vivo = true;
    Promise.all([import("../../data/trayectorias.auto.js"), import("../../data/trayectoriasPrevias.auto.js")])
      .then(([a, b]) => { if (vivo) setIndices({ propias: a.TRAYECTORIAS, previas: b.PREVIAS }); })
      .catch(() => { if (vivo) setSinIndices(true); });
    return () => { vivo = false; };
  }, []);
  const nombres = useMemo(() => [item?.name, p?.full], [item, p]);
  const trayectoria = useMemo(() => trayectoriaDe(indices?.propias, ...nombres), [indices, nombres]);
  const previas = useMemo(() => trayectoriaDe(indices?.previas, ...nombres), [indices, nombres]);
  const tablas = useMemo(() => [...trayectoria, ...temporadaEnTabla(item, series, trayectoria)], [trayectoria, item, series]);
  const titulos = useMemo(() => titulosDe(nombres, tablas), [nombres, tablas]);
  const carrera = useMemo(() => carreraVerificada(tablas, previas, titulos, lineaDeParrilla(item, tablas)), [tablas, previas, titulos, item]);
  const cifras = useMemo(() => cifrasDeCabecera(code, series, trayectoria), [code, series, trayectoria]);
  const [view, setView] = useState(escrito ? "career" : "season");
  // Foto real del piloto (Wikipedia/Commons, licencia libre) — null mientras carga.
  // wikiQuery tiene prioridad: algunos nombres son ambiguos en Wikipedia (p.ej.
  // "Carlos Sainz" devuelve primero a su padre) y necesitan un término de
  // búsqueda distinto al nombre que se muestra en la interfaz.
  //
  // Sin perfil no se busca: con un nombre poco conocido, Wikipedia puede devolver
  // la foto de otra persona que se llame igual.
  const wiki = useWikiImage(p?.soloTemporada ? null : p?.wikiQuery || item?.name || p?.full);
  const liderando = useMemo(() => esLider(code, series), [code, series]);
  if (!p) return null;
  // Cada cifra lleva su año y sale de una tabla; la que no se sabe no se pinta.
  const stats = !cifras ? [] : [
    { v:cifras.pos, l:t("explore.stat.posYear", { year:cifras.anio }) },
    { v:cifras.wins, l:t("explore.team.winsYear", { year:cifras.anio }) },
    { v:cifras.podiums, l:t("explore.team.podiumsYear", { year:cifras.anio }) },
    { v:cifras.pts, l:t("explore.stat.pts", { year:cifras.anio }) },
  ].filter((s) => s.v != null);
  const seasonData = RACE_RESULTS_2026[series];
  return (
    <DrawerShell ariaLabel={p.full} onClose={onClose}>
        <DrawerHeader onClose={onClose}
          icon={wiki?.src
            ? <img src={wiki.src} alt={p.full}
                title={t("foto.credito", { titulo:wiki.title || "", texto:[wiki.autor, wiki.licencia].filter(Boolean).join(" · ") || t("foto.fuente") })}
                onError={e => { e.currentTarget.style.display = "none"; }}
                style={{ width:48, height:48, objectFit:"cover" }} />
            : <Flag emoji={item?.flag} size={26} />}>
          <div className="ms-truncate" style={{ fontSize:18, fontWeight:700 }}>{p.full}</div>
          <div className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", marginTop:2 }}>
            {[p.number != null && `#${p.number}`, item?.team, p.dob, p.age != null && t("explore.age", { age:p.age })].filter(Boolean).join(" · ")}
          </div>
          {titulos.length > 0 && (
            <div className="ms-label" style={{ color:"var(--c-gold)", marginTop:5 }}
              title={titulos.map((x) => `${x.serie}: ${x.anios.join(", ")}`).join(" · ")}>
              🏆 {titulos.map((x) => `${x.anios.length}× ${x.serie}`).join(" · ")}
            </div>
          )}
          {item?.retirado && (
            // Lo dice la entradilla de su artículo de Wikipedia, no la ausencia en
            // nuestras tablas: ver scripts/retirados.js.
            <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:6, flexWrap:"wrap" }}>
              <span className="ms-label" style={{ fontSize:9, padding:"2px 7px", color:"var(--c-textDim)",
                border:"1px solid var(--c-line)", background:"var(--c-surface3)" }}>{t("explore.retirado")}</span>
              <span style={{ fontSize:11, color:"var(--c-textMuted)" }}>
                {t("explore.ultimaTemporada", { anio:item.retirado.anio })}
              </span>
            </div>
          )}
          {!item?.retirado && item?.historico && (
            // Solo está en el Histórico: su última temporada en nuestras tablas.
            <div style={{ fontSize:11, color:"var(--c-textMuted)", marginTop:6 }}>
              {t("explore.ultimaTemporada", { anio:item.historico })}
            </div>
          )}
        </DrawerHeader>
        {stats.length > 0 && <div style={{ display:"grid", gridTemplateColumns:`repeat(${stats.length},1fr)`, gap:1, background:"var(--c-line)",
          borderBottom:"1px solid var(--c-line)" }}>
          {stats.map(s=>(
            <div key={s.l} style={{ background:"var(--c-surface)", padding:"12px 4px", textAlign:"center" }}>
              <div className="ms-mono" style={{ fontSize:18, fontWeight:700, lineHeight:1 }}>{s.v}</div>
              <div className="ms-label" style={{ fontSize:8, marginTop:4 }}>{s.l}</div>
            </div>
          ))}
        </div>}
        {seasonResults && (
          <div role="tablist" style={{ display:"flex", gap:16, padding:"0 20px", borderBottom:"1px solid var(--c-line)" }}>
            {[["career",t("explore.tabs.career")],["season",t("explore.tabs.driverSeason", { year:2026 })]].map(([id,label])=>{
              const on = view===id;
              return (
                <button key={id} role="tab" aria-selected={on} onClick={()=>setView(id)}
                  style={{ position:"relative", padding:"10px 0", background:"none", border:"none", cursor:"pointer",
                    fontSize:12, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
                  {label}
                  {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
                </button>
              );
            })}
          </div>
        )}
        <div style={{ flex:1, overflowY:"auto", padding:"16px 20px" }}>
          {view === "season" && seasonResults ? (
            <>
              <div className="ms-label" style={{ marginBottom:14 }}>{t("explore.resultsByGp")}</div>
              <div style={{ display:"flex", flexDirection:"column", gap:1, background:"var(--c-line)", border:"1px solid var(--c-line)" }}>
                {seasonData.rounds.map((r, i) => {
                  const pos = seasonResults[i];
                  if (pos == null) return null;
                  const st = posStyle(pos);
                  return (
                    <div key={r.key} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 10px",
                      background:"var(--c-surface)" }}>
                      <span style={{ width:22, flexShrink:0, display:"inline-flex" }}><Flag emoji={r.flag} size={17} /></span>
                      <div style={{ flex:1, minWidth:0 }}>
                        <span className="ms-truncate" style={{ fontSize:13 }}>{r.gp}</span>
                        {r.sprint && <span className="ms-label" style={{ marginLeft:8, fontSize:8, color:"var(--c-textMuted)" }}>{t("explore.sprint")}</span>}
                        {r.carrera && <span className="ms-label" style={{ marginLeft:8, fontSize:8, color:"var(--c-textMuted)" }}>{t("explore.carrera", { n:r.carrera })}</span>}
                      </div>
                      <span className="ms-mono" style={{ flexShrink:0, minWidth:38, textAlign:"center", padding:"3px 8px",
                        fontSize:12, fontWeight:700, background:st.bg, color:st.fg }}>
                        {pos === 99 ? "DNF" : `P${pos}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="ms-label" style={{ marginBottom:14 }}>{t("explore.tabs.career")}</div>
              {!indices && (
                <p role="status" style={{ margin:0, fontSize:13, color:"var(--c-textDim)" }}>{t(sinIndices ? "common.error.title" : "common.loading")}</p>
              )}
              {indices && !carrera.some((c) => !c.inscrito) && (
                <p style={{ margin:"0 0 14px", fontSize:13, lineHeight:1.6, color:"var(--c-textDim)" }}>
                  {p.debut && <><strong style={{ color:"var(--c-text)" }}>{t("explore.debutEn", { anio:p.debut, cat:item?.subcat ? `${item.cat} ${item.subcat}` : item?.cat })}</strong><br /></>}
                  {item?.retirado ? t("explore.sinTrayectoriaRetirado") : t("explore.sinTrayectoria")}
                </p>
              )}
              {indices && carrera.length > 0 && <div style={{ position:"relative", paddingLeft:18 }}>
                <div style={{ position:"absolute", left:5, top:6, bottom:6, width:1, background:"var(--c-line)" }} />
                {carrera.map((c,i)=>{
                  const oro = c.campeon || (c.enCurso && liderando);
                  const badge = c.inscrito ? t("standings.temporada.parrilla", { anio:c.year }) : c.badge;
                  return (
                    <div key={i} style={{ position:"relative", marginBottom:14 }}>
                      <span style={{ position:"absolute", left:-16, top:4, width:8, height:8, background:oro?"var(--c-gold)":"var(--c-textMuted)",
                        border:"2px solid var(--c-surface)" }} />
                      <div style={{ display:"flex", gap:8, alignItems:"baseline", flexWrap:"wrap" }}>
                        <span className="ms-mono" style={{ fontSize:13, fontWeight:700 }}>{c.year}</span>
                        <span style={{ fontSize:12, color:"var(--c-textDim)" }}>{c.series}</span>
                        {c.team && <span style={{ fontSize:11, color:"var(--c-textMuted)" }}>· {c.team}</span>}
                      </div>
                      {badge && (
                        <div style={{ marginTop:3, display:"inline-block", padding:"3px 9px", fontSize:11,
                          background:oro?"rgba(242,202,80,.14)":"var(--c-surface2)",
                          color:oro?"var(--c-gold)":c.inscrito?"var(--c-green)":"var(--c-textDim)" }}>{badge}</div>
                      )}
                    </div>
                  );
                })}
              </div>}
            </>
          )}
        </div>
    </DrawerShell>
  );
}

// ── Ficha de equipo (drawer) ─────────────────────────────────────────────────
function TeamProfileSheet({ name, series, item, onClose, t }) {
  const p = perfilEquipoAlDia(name, series);
  if (!p) return null;
  const statsCols = [
    { v: p.champ.constructors, l: t("explore.team.constructorsChamp") },
    { v: p.champ.pilots,       l: t("explore.team.driversChamp") },
    { v: p.stats2026.wins,     l: t("explore.team.winsYear", { year:2026 }) },
    { v: p.stats2026.podiums,  l: t("explore.team.podiumsYear", { year:2026 }) },
    { v: p.stats2026.pts,      l: t("explore.stat.pts", { year:2026 }) },
  ].filter((x) => x.v != null);
  return (
    <DrawerShell ariaLabel={name} onClose={onClose}>
        <DrawerHeader icon={item?.flag || "🏁"} iconBg={item?.color} iconSize={20} onClose={onClose}
          badge={(p.champ.constructors > 0 || p.champ.pilots > 0) &&
            <span className="ms-label" style={{ color:"var(--c-gold)" }}>🏆 {p.champ.constructors}C · {p.champ.pilots}P</span>}>
          <div className="ms-truncate" style={{ fontSize:18, fontWeight:700 }}>{name}</div>
          <div className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", marginTop:2 }}>
            {t("explore.team.founded", { year:p.founded, base:p.base })}
          </div>
        </DrawerHeader>
        {/* Pilotos 2026 */}
        <div style={{ padding:"12px 20px", borderBottom:"1px solid var(--c-line)", display:"flex", gap:8, flexWrap:"wrap" }}>
          {(p.drivers2026||[]).map(d=>(
            <span key={d} style={{ padding:"4px 10px", background:"var(--c-surface3)", fontSize:12,
              border:"1px solid var(--c-line)", fontWeight:600 }}>{d}</span>
          ))}
        </div>
        {/* Stats */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:1, background:"var(--c-line)",
          borderBottom:"1px solid var(--c-line)" }}>
          {statsCols.map(s=>(
            <div key={s.l} style={{ background:"var(--c-surface)", padding:"12px 4px", textAlign:"center" }}>
              <div className="ms-mono" style={{ fontSize:18, fontWeight:700, lineHeight:1 }}>{s.v}</div>
              <div className="ms-label" style={{ fontSize:8, marginTop:4 }}>{s.l}</div>
            </div>
          ))}
        </div>
        {/* Historia */}
        <div style={{ flex:1, overflowY:"auto", padding:"16px 20px" }}>
          <div className="ms-label" style={{ marginBottom:14 }}>{t("explore.history")}</div>
          <div style={{ position:"relative", paddingLeft:18 }}>
            <div style={{ position:"absolute", left:5, top:6, bottom:6, width:1, background:"var(--c-line)" }} />
            {(p.history||[]).map((h,i)=>{
              const champ = (h.note||"").includes("🏆");
              const dot = champ ? "var(--c-gold)" : "var(--c-textMuted)";
              return (
                <div key={i} style={{ position:"relative", marginBottom:14 }}>
                  <span style={{ position:"absolute", left:-16, top:4, width:8, height:8, background:dot,
                    border:"2px solid var(--c-surface)" }} />
                  <div style={{ display:"flex", gap:8, alignItems:"baseline" }}>
                    <span className="ms-mono" style={{ fontSize:13, fontWeight:700 }}>{h.year}</span>
                  </div>
                  <div style={{ marginTop:3, fontSize:12, color: champ ? "var(--c-gold)" : "var(--c-textDim)",
                    background: champ ? "rgba(242,202,80,.10)" : "var(--c-surface2)",
                    padding:"3px 9px", display:"inline-block" }}>{h.note}</div>
                </div>
              );
            })}
          </div>
        </div>
    </DrawerShell>
  );
}

function Empty({ tab, series, onGoMap, t }) {
  if (tab === "circuits") {
    return (
      <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
        <div style={{ marginBottom:12 }}>
          {t("explore.empty.noCircuits", { series })}
        </div>
        <button onClick={onGoMap}
          style={{ padding:"7px 16px", background:"var(--c-goldSurface)", color:"var(--c-onGold)",
            border:"none", cursor:"pointer", fontSize:12, fontWeight:700 }}>
          {t("explore.empty.viewMap")}
        </button>
      </div>
    );
  }
  return (
    <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
      {tab==="drivers" ? t("explore.empty.noDrivers", { series }) : t("explore.empty.noTeams", { series })}
    </div>
  );
}
