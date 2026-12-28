// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla Calendar — Fase 4
//  Próximas (cuenta atrás) + Temporada (agenda por meses). Datos: calendar.js.
//  Próximas usa UPCOMING_RACES (multi-serie, hora exacta). Filtro por serie.
// ════════════════════════════════════════════════════════════════════════════
import { TEMPORADA } from "../../config/temporada.js";
import { useState, useEffect, useMemo } from "react";
import Icon from "../icons.jsx";
import DrawerShell, { DrawerHeader } from "../components/DrawerShell.jsx";
import { UPCOMING_RACES, CAL_EVENTS, normRaceSeries as norm } from "../../data/calendar.js";
import { buildSessions, nextSession } from "../../data/sessionFormats.js";
import { solapes } from "../../data/solapes.js";
import { generarIcs } from "../../data/ics.js";
import { series as seriesColor } from "../../design/tokens.js";
import { useI18n } from "../../i18n/contexto.js";
import { useIsMobile } from "../useMediaQuery.js";

// El generador vive en data/ics.js y lo comparte con /api/calendar.ics: la
// versión que había aquí daba 2 h de duración a todo (incluidas las 24 Horas
// de Le Mans), no ponía DTSTAMP y no escapaba las comas de sitios como
// «Surfers Paradise, QLD».
/**
 * Copia al portapapeles la URL del feed al que suscribirse. Se copia en vez
 * de abrirla: abrirla descargaría el archivo, que es justo lo otro. Pegándola
 * en «Añadir desde URL» de Google o Apple Calendar, el calendario se corrige
 * solo cada vez que corregimos un horario.
 */
async function copiarSuscripcion(serie, avisar) {
  const url = `${location.origin}/api/calendar.ics${serie ? `?series=${encodeURIComponent(serie)}` : ""}`;
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // Sin permiso de portapapeles (o sin HTTPS): al menos que la vea y la
    // pueda copiar a mano, en lugar de que el botón no haga nada.
    window.prompt("", url);
    return;
  }
  avisar(true);
  setTimeout(() => avisar(false), 2200);
}

function downloadIcs(races) {
  const blob = new Blob([generarIcs(races, { nombre: "Motorsphere 2026" })],
    { type:"text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "motorsphere-2026.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Nombres de mes vía Intl: evita mantener 12 nombres × 6 idiomas a mano.
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mesLargo = (mo, locale) => capitalize(new Date(2026, mo, 1).toLocaleDateString(locale, { month: "long" }));
const mesCorto = (mo, locale) => capitalize(new Date(2026, mo, 1).toLocaleDateString(locale, { month: "short" }));

const catColor = (c) => seriesColor[c] || "var(--c-textMuted)";

function countdown(ts, finalizado) {
  const diff = ts - Date.now();
  if (diff <= 0) return { label: finalizado, past: true };
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  if (d > 0) return { label: `${d}d ${h}h`, urgent: d < 2 };
  const m = Math.floor((diff % 3600000) / 60000);
  return { label: `${h}h ${m}m`, urgent: true };
}

const fmtDateTime = (ts, locale) => new Date(ts).toLocaleString(locale, {
  day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
});

const fmtDate = (ts, locale) => new Date(ts).toLocaleDateString(locale, { day: "2-digit", month: "short" });

const capitalizar = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtSessionTime = (ts, locale) => {
  const d = new Date(ts);
  const dia = capitalizar(d.toLocaleDateString(locale, { weekday: "long" }));
  const hora = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return `${dia} · ${hora}`;
};

export default function Calendar({ series }) {
  const { t } = useI18n();
  const locale = t("common.locale");
  const [tab, setTab] = useState("upcoming");
  const [onlySeries, setOnlySeries] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [, force] = useState(0);
  useEffect(() => { const id = setInterval(() => force(t => t + 1), 60000); return () => clearInterval(id); }, []);

  // Si cambia la serie en el TopBar, mantenemos el filtro; si no hay match, no rompe nada.
  const filterSeries = onlySeries ? series : null;

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"18px 28px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("calendar.season", { year:TEMPORADA })}</div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.calendar")}</h1>
        <div style={{ display:"flex", alignItems:"center", gap:18, marginTop:14 }}>
          <div role="tablist" style={{ display:"flex", gap:18 }}>
            {[["upcoming",t("calendar.tabs.upcoming")],["season",t("calendar.tabs.season")],
              ["clashes",t("calendar.tabs.clashes")]].map(([id,label])=>{
              const on = tab===id;
              return (
                <button key={id} role="tab" aria-selected={on} onClick={()=>setTab(id)}
                  style={{ position:"relative", padding:"9px 0", background:"none", border:"none", cursor:"pointer",
                    fontSize:13, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
                  {label}
                  {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
                </button>
              );
            })}
          </div>
          <div style={{ flex:1 }} />
          {/* Suscribirse: copia la URL del feed, que se actualiza sola. Va
              antes que la descarga porque es lo que casi todo el mundo
              quiere: un archivo suelto queda viejo en cuanto se mueve un
              horario y no hay forma de avisar a quien se lo bajó. */}
          <button onClick={() => copiarSuscripcion(onlySeries ? norm(series) : null, setCopiado)}
            title={t("calendar.subscribeTitle")}
            style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 11px", marginBottom:8,
              background: copiado ? "var(--c-surface3)" : "var(--c-surface2)",
              border:"1px solid", borderColor: copiado ? "var(--c-gold)" : "var(--c-line)",
              cursor:"pointer", color: copiado ? "var(--c-text)" : "var(--c-textDim)", fontSize:12 }}>
            <Icon name="calendar" size={13} />
            {copiado ? t("calendar.subscribeCopied") : t("calendar.subscribe")}
          </button>
          {/* Exportar .ics */}
          <button onClick={() => downloadIcs(UPCOMING_RACES.filter(r => !onlySeries || norm(r.series) === series))}
            title={t("calendar.exportTitle")}
            style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 11px", marginBottom:8,
              background:"var(--c-surface2)", border:"1px solid var(--c-line)", cursor:"pointer",
              color:"var(--c-textDim)", fontSize:12 }}>
            <Icon name="download" size={13} /> .ics
          </button>
          {/* Filtro por serie */}
          <button onClick={()=>setOnlySeries(v=>!v)} aria-pressed={onlySeries}
            title={onlySeries ? t("calendar.showingOnly", { series }) : t("calendar.showAllTitle")}
            style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 11px", marginBottom:8,
              background:onlySeries?"var(--c-surface3)":"var(--c-surface2)", border:"1px solid",
              borderColor:onlySeries?catColor(norm(series)):"var(--c-line)", cursor:"pointer", color:onlySeries?"var(--c-text)":"var(--c-textDim)", fontSize:12, fontWeight:onlySeries?700:500 }}>
            <span style={{ width:8, height:8, background:onlySeries?catColor(norm(series)):"var(--c-textMuted)" }} />
            {onlySeries ? t("calendar.onlyLabel", { series }) : t("calendar.allCatsLabel")}
          </button>
        </div>
      </div>
      <div style={{ flex:1, overflowY:"auto" }}>
        {tab==="upcoming"
          ? <Upcoming filterSeries={filterSeries} t={t} locale={locale} onGoSeason={()=>setTab("season")} />
          : tab==="clashes"
          ? <Solapes filterSeries={filterSeries} t={t} locale={locale} />
          : <Season filterSeries={filterSeries} t={t} locale={locale} />}
      </div>
    </section>
  );
}

// ── Solapes (qué se pisa con qué) ────────────────────────────────────────────
// La utilidad de esta pestaña crece con el número de series que sigas: con dos
// te lo sabes de memoria, con ocho y en husos distintos no. El cálculo vive en
// data/solapes.js; aquí solo se pinta.
const VENTANA_DIAS = 45;

function Solapes({ filterSeries, t, locale }) {
  // En móvil la columna de la hora al lado dejaba ~180 px para el nombre del
  // evento y lo partía en «GP EEUU…». Apilada, cada línea cabe entera.
  const estrecho = useIsMobile();
  const lista = useMemo(
    () => solapes({ series: filterSeries ? [filterSeries] : null, dias: VENTANA_DIAS }),
    [filterSeries],
  );

  if (!lista.length) return <Bare msg={t("calendar.clashes.empty", { dias: VENTANA_DIAS })} />;

  // Agrupados por día: lo que se pregunta es «¿qué domingo tengo problema?».
  const porDia = [];
  for (const s of lista) {
    const dia = new Date(s.desde).toLocaleDateString(locale,
      { weekday: "long", day: "numeric", month: "long" });
    const ultimo = porDia[porDia.length - 1];
    if (ultimo && ultimo.dia === dia) ultimo.items.push(s);
    else porDia.push({ dia, items: [s] });
  }

  const hora = (ts) => new Date(ts).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

  return (
    <div style={{ padding:"18px 28px 40px" }}>
      <p style={{ margin:"0 0 18px", fontSize:12, lineHeight:1.6, color:"var(--c-textDim)", maxWidth:620 }}>
        {t("calendar.clashes.intro", { dias: VENTANA_DIAS })}
      </p>

      {porDia.map(({ dia, items }) => (
        <div key={dia} style={{ marginBottom:22 }}>
          <div className="ms-label" style={{ marginBottom:8, color:"var(--c-gold)" }}>{capitalizar(dia)}</div>

          {items.map((s, i) => (
            <div key={i} style={{ display:"flex", gap: estrecho ? 4 : 14,
              flexDirection: estrecho ? "column" : "row",
              border:"1px solid var(--c-line)",
              background:"var(--c-surface2)", padding:"11px 14px", marginBottom:6 }}>

              {/* Franja horaria del cruce */}
              <div style={estrecho
                ? { display:"flex", alignItems:"baseline", gap:8 }
                : { minWidth:92, borderRight:"1px solid var(--c-line)", paddingRight:12 }}>
                <div className="ms-mono" style={{ fontSize:13, fontWeight:700 }}>{hora(s.desde)}</div>
                <div style={{ fontSize:10, color:"var(--c-textMuted)", marginTop: estrecho ? 0 : 2 }}>
                  {t("calendar.clashes.overlap", { min: s.minutos })}
                </div>
              </div>

              {/* Las dos sesiones que chocan */}
              <div style={{ flex:1, minWidth:0 }}>
                {[s.a, s.b].map((x, j) => (
                  <div key={j} className="ms-truncate" style={{ fontSize:12, lineHeight:1.7 }}>
                    <span aria-hidden="true">{x.emoji} </span>
                    <strong style={{ color: catColor(x.serieKey) }}>{x.serie}</strong>
                    <span style={{ color:"var(--c-textDim)" }}> · {x.evento}</span>
                    <span style={{ color:"var(--c-textMuted)" }}> — {x.circuito}</span>
                  </div>
                ))}
                {/* Si alguna duración es supuesta se dice: no se afirma un
                    final que no tengamos. */}
                {s.aproximado && (
                  <div style={{ fontSize:10, color:"var(--c-textMuted)", marginTop:5 }}>
                    {t("calendar.clashes.approx")}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Próximas (UPCOMING_RACES — multi-serie con hora exacta) ──────────────────
function Upcoming({ filterSeries, t, locale, onGoSeason }) {
  const now = Date.now();
  const [selected, setSelected] = useState(null);
  const list = useMemo(() =>
    UPCOMING_RACES
      .filter(r => r.ts > now - 3600000)
      .filter(r => !filterSeries || norm(r.series) === filterSeries)
      .sort((a,b)=>a.ts-b.ts),
  [now, filterSeries]);

  if (!list.length) return (
    <Bare msg={filterSeries
      ? t("calendar.noUpcomingFiltered", { series:filterSeries })
      : t("calendar.noUpcoming")}
      action={<button onClick={onGoSeason} style={{ marginTop:4, padding:"8px 16px", fontSize:12.5,
        fontWeight:600, background:"var(--c-surface2)", border:"1px solid var(--c-line)",
        color:"var(--c-text)", cursor:"pointer" }}>{t("calendar.tabs.season")}</button>} />
  );

  return (
    <>
    <div style={{ padding:"20px 24px", display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(340px,1fr))", gap:12 }}>
      {list.map(ev => {
        const key = norm(ev.series);
        const next = nextSession({ series:key, ts:ev.ts, sprint:ev.sprint }, now);
        const cd = countdown(next.ts, t("calendar.finished"));
        const col = catColor(key);
        return (
          <div key={ev.key} role="button" tabIndex={0}
            onClick={() => setSelected(ev)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(ev); } }}
            className="ms-xhair" style={{ position:"relative", display:"flex", gap:14, padding:"16px", cursor:"pointer",
            background:ev.special?"rgba(242,202,80,.06)":"var(--c-surface2)", border:"1px solid",
            borderColor:ev.special?"var(--c-gold)":"var(--c-line)", borderLeft:`3px solid ${col}` }}>
            <div style={{ width:42, height:42, flexShrink:0, background:"var(--c-surface3)", display:"flex",
              alignItems:"center", justifyContent:"center", fontSize:20 }}>{ev.emoji}</div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span className="ms-truncate" style={{ fontSize:14, fontWeight:600 }}>{ev.name}</span>
                {ev.special && <span className="ms-label" style={{ color:"var(--c-gold)", fontSize:8 }}>{t("calendar.featured")}</span>}
              </div>
              <div className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", marginTop:2 }}>{ev.circuit}</div>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:9, flexWrap:"wrap" }}>
                <span style={{ fontSize:9, fontWeight:700, letterSpacing:".5px", padding:"2px 7px", color:"#0a0a0a",
                  background:col }}>{ev.series}</span>
                {ev.sprint && (
                  <span className="ms-label" title={t("calendar.sprintWeekend")}
                    style={{ fontSize:8, fontWeight:700, padding:"2px 6px", color:"var(--c-onGold)",
                      background:"var(--c-goldSurface)" }}>{t("session.sprint")}</span>
                )}
                <span className="ms-label" style={{ fontSize:9, color:"var(--c-gold)" }}>{t(`session.${next.key}`)}</span>
                {/* Calendario generado (calendario.auto.js): se sabe el día, no la hora. */}
                <span className="ms-mono" style={{ fontSize:11, color:"var(--c-textDim)" }}>
                  {ev.horaAprox ? `${fmtDate(next.ts, locale)} · ${t("calendar.horaPorConfirmar")}` : fmtDateTime(next.ts, locale)}
                </span>
              </div>
            </div>
            <div style={{ textAlign:"right", display:"flex", flexDirection:"column", justifyContent:"center" }}>
              <div className="ms-mono" style={{ fontSize:15, fontWeight:700,
                color: cd.past?"var(--c-textMuted)":cd.urgent?"var(--c-red)":"var(--c-gold)" }}>{cd.label}</div>
              <div className="ms-label" style={{ fontSize:8, marginTop:3 }}>{cd.past?"":t("calendar.remaining")}</div>
            </div>
          </div>
        );
      })}
    </div>
    {selected && (
      <SessionScheduleSheet event={{ ...selected, seriesKey:norm(selected.series) }}
        onClose={() => setSelected(null)} onSelect={setSelected} t={t} locale={locale} />
    )}
    </>
  );
}

// Fin de semana compartido: mismo circuito exacto, referencia (carrera final)
// a menos de 4 días de diferencia — cubre a las categorías de apoyo, cuyo
// propio offset 0 cae unas horas antes que el de la cabeza de cartel.
const WEEKEND_WINDOW_MS = 4 * 86400000;
function sameWeekendEvents(event) {
  return UPCOMING_RACES.filter(r =>
    r.key !== event.key &&
    r.circuit === event.circuit &&
    Math.abs(r.ts - event.ts) < WEEKEND_WINDOW_MS
  ).sort((a, b) => a.ts - b.ts);
}

// Etiqueta de una sesión que da puntos: «Puntúa», «Pole +2» o «Top 3 puntúa».
function PuntosSesion({ puntos, col, t }) {
  const texto = puntos === true ? t("session.puntos.carrera")
    : puntos.pole ? t("session.puntos.pole", { n: puntos.pole })
    : t("session.puntos.top");
  return (
    <span className="ms-mono" style={{ fontSize:9.5, fontWeight:700, letterSpacing:".04em", textTransform:"uppercase",
      padding:"2px 6px", color:"var(--c-text)", border:`1px solid ${col}`, borderLeftWidth:3, whiteSpace:"nowrap" }}>
      {texto}
    </span>
  );
}

// ── Panel de programación del fin de semana (al pulsar una tarjeta) ─────────
function SessionScheduleSheet({ event, onClose, onSelect, t, locale }) {
  const sessions = buildSessions({ series:event.seriesKey, ts:event.ts, sprint:event.sprint });
  const col = catColor(event.seriesKey);
  const shared = useMemo(() => sameWeekendEvents(event), [event]);
  return (
    <DrawerShell ariaLabel={t("calendar.schedule.title")} onClose={onClose}>
      <DrawerHeader icon={event.emoji} iconBg="var(--c-surface3)" onClose={onClose}>
        <div className="ms-label" style={{ color:col }}>{event.series}</div>
        <div style={{ fontSize:15, fontWeight:700 }}>{event.name}</div>
      </DrawerHeader>
      <div style={{ padding:"18px 20px", overflowY:"auto" }}>
        <div className="ms-label" style={{ marginBottom:12 }}>{t("calendar.schedule.title")}</div>
        <div style={{ display:"flex", flexDirection:"column", gap:1, border:"1px solid var(--c-line)" }}>
          {sessions.map(s => (
            <div key={s.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
              padding:"11px 14px", background:"var(--c-surface2)" }}>
              <span style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
                <span style={{ fontSize:13, fontWeight:600 }}>{t(`session.${s.key}`)}</span>
                {s.puntos && <PuntosSesion puntos={s.puntos} col={col} t={t} />}
              </span>
              <span className="ms-mono" style={{ fontSize:12, color:"var(--c-textDim)", flexShrink:0 }}>
                {event.horaAprox ? capitalizar(new Date(s.ts).toLocaleDateString(locale, { weekday: "long" })) : fmtSessionTime(s.ts, locale)}
              </span>
            </div>
          ))}
        </div>
        <div style={{ fontSize:11, color:"var(--c-textDim)", marginTop:8, lineHeight:1.5 }}>
          {event.horaAprox && <div>{t("calendar.schedule.horaAprox")}</div>}
          {sessions.some(s => s.puntos) && <div>{t("calendar.schedule.resultadosSolos")}</div>}
        </div>

        {shared.length > 0 && (
          <>
            <div className="ms-label" style={{ margin:"22px 0 12px" }}>{t("calendar.schedule.sharedWeekend")}</div>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {shared.map(ev => {
                const evCol = catColor(norm(ev.series));
                return (
                  <button key={ev.key} onClick={() => onSelect(ev)}
                    style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", cursor:"pointer",
                      background:"var(--c-surface2)", border:"1px solid var(--c-line)", borderLeft:`3px solid ${evCol}`,
                      textAlign:"left" }}>
                    <span style={{ fontSize:16, flexShrink:0 }}>{ev.emoji}</span>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div className="ms-truncate" style={{ fontSize:12.5, fontWeight:600 }}>{ev.name}</div>
                      <div style={{ fontSize:10, color:"var(--c-textDim)" }}>{ev.series}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </DrawerShell>
  );
}

// ── Temporada (agenda por meses) ─────────────────────────────────────────────
function Season({ filterSeries, t, locale }) {
  const byMonth = useMemo(() => {
    const groups = {};
    Object.keys(CAL_EVENTS).sort().forEach(date => {
      const events = CAL_EVENTS[date].filter(e => !filterSeries || e.cat === filterSeries);
      if (!events.length) return;
      const mo = +date.slice(5,7) - 1;
      (groups[mo] ||= []).push({ date, events });
    });
    return groups;
  }, [filterSeries]);

  const months = Object.keys(byMonth);
  if (!months.length) return (
    <Bare msg={t("calendar.noSeasonEvents", { series:filterSeries })} />
  );

  return (
    <div style={{ padding:"8px 0 24px" }}>
      {months.map(mo => (
        <div key={mo}>
          <div className="ms-label ms-display" style={{ position:"sticky", top:0, zIndex:1, padding:"10px 28px",
            background:"var(--c-bg)", borderBottom:"1px solid var(--c-line)", fontSize:15, fontStyle:"italic",
            fontWeight:700, color:"var(--c-text)", letterSpacing:0, textTransform:"none" }}>{mesLargo(mo, locale)}</div>
          {byMonth[mo].map(({ date, events }) => (
            <div key={date} style={{ display:"flex", gap:16, padding:"11px 28px", borderBottom:"1px solid var(--c-lineSoft)" }}>
              <div style={{ width:42, flexShrink:0, textAlign:"center" }}>
                <div className="ms-mono" style={{ fontSize:18, fontWeight:700 }}>{date.slice(8,10)}</div>
                <div className="ms-label" style={{ fontSize:8, color:"var(--c-textDim)" }}>{mesCorto(+date.slice(5,7)-1, locale)}</div>
              </div>
              <div style={{ flex:1, display:"flex", flexDirection:"column", gap:6, paddingTop:2 }}>
                {events.map((e,i)=>(
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:9 }}>
                    <span style={{ width:8, height:8, flexShrink:0, background:catColor(e.cat) }} />
                    <span className="ms-truncate" style={{ fontSize:13 }}>{e.name}</span>
                    <span className="ms-label" style={{ marginLeft:"auto", color:"var(--c-textMuted)", fontSize:9 }}>{e.cat}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Bare({ msg, action }) {
  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
      gap:12, color:"var(--c-textDim)", padding:24, textAlign:"center" }}>
      <div style={{ width:50, height:50, border:"1px solid var(--c-line)", display:"flex",
        alignItems:"center", justifyContent:"center" }}><Icon name="calendar" size={24} /></div>
      <div style={{ fontSize:14, maxWidth:340 }}>{msg}</div>
      {action}
    </div>
  );
}
