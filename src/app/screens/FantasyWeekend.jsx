// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Fantasy de fin de semana
//  Se elige entre todo lo que corre ese fin de semana, mezclando categorías,
//  o solo entre las categorías de la liga si su creador las eligió.
//  Motor y reglas en data/weekendFantasy.js; estado en useWeekendFantasy.js.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import Icon from "../icons.jsx";
import DrawerShell, { DrawerHeader } from "../components/DrawerShell.jsx";
import { useWeekendFantasy } from "../useWeekendFantasy.js";
import { WEEKEND_RULES, WEEKEND_SCORING, carrerasDe, puestoEn } from "../../data/weekendFantasy.js";
import { useI18n } from "../../i18n/contexto.js";
import { Pestanas, usePestanasDeLiga } from "./FantasyLeagues.jsx";

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Etiqueta de categoría con su multiplicador, p. ej. «MotoGP ×1». */
function Categoria({ asset, t, size = 8 }) {
  return (
    <span className="ms-label" style={{ fontSize:size, color:asset.color, display:"inline-flex", gap:5 }}>
      {asset.categoria}
      <span title={t("wk.weightHelp")} style={{ color:"var(--c-textMuted)" }}>
        ×{String(asset.peso).replace(".", ",")}
      </span>
    </span>
  );
}

function useFmt() {
  const { t } = useI18n();
  const locale = t("common.locale");
  return useMemo(() => ({
    cr:  (n) => new Intl.NumberFormat(locale, { minimumFractionDigits:1, maximumFractionDigits:1 }).format(n),
    pts: (n) => new Intl.NumberFormat(locale, { maximumFractionDigits:1 }).format(n),
    dia: (ts) => new Date(ts).toLocaleDateString(locale, { day:"2-digit", month:"short" }),
    fecha: (ts) => new Date(ts).toLocaleString(locale, { weekday:"short", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }),
  }), [locale]);
}

const btn = {
  padding:"7px 13px", fontSize:12, fontWeight:600, background:"var(--c-surface2)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

// ── Selector de fin de semana ───────────────────────────────────────────────
function SelectorFinde({ weekends, weekendId, setWeekendId, weekend, t, fmt }) {
  const i = weekends.findIndex(w => w.id === weekendId);
  const ir = (d) => { const n = weekends[i + d]; if (n) setWeekendId(n.id); };
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
      <button onClick={() => ir(-1)} disabled={i <= 0} aria-label={t("wk.prev")}
        style={{ ...btn, opacity: i <= 0 ? .35 : 1, padding:"7px 10px" }}>
        <Icon name="chevronL" size={13} />
      </button>
      <div style={{ minWidth:0 }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("wk.weekend")}</div>
        <div className="ms-mono" style={{ fontSize:14, fontWeight:700 }}>
          {weekend ? fmt.dia(weekend.cierre) + " – " + fmt.dia(weekend.domingo) : "—"}
        </div>
      </div>
      <button onClick={() => ir(1)} disabled={i >= weekends.length - 1} aria-label={t("wk.next")}
        style={{ ...btn, opacity: i >= weekends.length - 1 ? .35 : 1, padding:"7px 10px" }}>
        <Icon name="chevronR" size={13} />
      </button>
      <span style={{ fontSize:11.5, color:"var(--c-textDim)" }}>
        {t("wk.eventCount", { n: weekend?.eventos.length ?? 0, c: weekend?.series.length ?? 0 })}
      </span>
    </div>
  );
}

// ── Selector de participantes ───────────────────────────────────────────────
function Picker({ tipo, entrants, lineup, validacion, onPick, onClose, t, fmt }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const pool = tipo === "driver" ? entrants.pilotos : entrants.equipos;
  const elegidos = tipo === "driver" ? lineup.pilotos : lineup.equipos;

  const cats = useMemo(() => [...new Set(pool.map(p => p.categoria))].sort(), [pool]);
  const lista = useMemo(() => {
    const busca = norm(q.trim());
    return pool
      .filter(p => !cat || p.categoria === cat)
      .filter(p => !busca || norm(p.nombre).includes(busca) || norm(p.equipo || "").includes(busca))
      .sort((a, b) => b.precio - a.precio)
      .slice(0, 120);
  }, [pool, q, cat]);

  return (
    <DrawerShell ariaLabel={t(tipo === "driver" ? "wk.pickDriver" : "wk.pickTeam")} onClose={onClose}>
      <DrawerHeader icon={tipo === "driver" ? "👤" : "🏭"} iconBg="var(--c-surface3)" onClose={onClose}>
        <div className="ms-label" style={{ color:"var(--c-gold)" }}>
          {fmt.cr(validacion.restante)} {t("fantasy.credits")}
        </div>
        <div style={{ fontSize:15, fontWeight:700 }}>
          {t(tipo === "driver" ? "wk.pickDriver" : "wk.pickTeam")}
        </div>
      </DrawerHeader>

      <div style={{ padding:"12px 20px", borderBottom:"1px solid var(--c-line)", display:"flex", flexDirection:"column", gap:9 }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={t("wk.search")}
          aria-label={t("wk.search")}
          style={{ padding:"8px 11px", background:"var(--c-surface2)", border:"1px solid var(--c-line)",
            color:"var(--c-text)", fontSize:13, outline:"none" }} />
        <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:2 }}>
          <button onClick={() => setCat("")} style={{ ...btn, padding:"4px 9px", fontSize:11, whiteSpace:"nowrap",
            borderColor: cat === "" ? "var(--c-gold)" : "var(--c-line)" }}>{t("wk.allCats")}</button>
          {cats.map(c => (
            <button key={c} onClick={() => setCat(c)} style={{ ...btn, padding:"4px 9px", fontSize:11, whiteSpace:"nowrap",
              borderColor: cat === c ? "var(--c-gold)" : "var(--c-line)" }}>{c}</button>
          ))}
        </div>
      </div>

      <div style={{ overflowY:"auto" }}>
        {!lista.length && (
          <p style={{ padding:"22px 20px", fontSize:13, color:"var(--c-textDim)", textAlign:"center" }}>
            {t("wk.noMatches")}
          </p>
        )}
        {lista.map(a => {
          const dentro = elegidos.includes(a.id);
          const caro = !dentro && a.precio > validacion.restante;
          return (
            <button key={a.id} onClick={() => onPick(a)}
              style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"9px 20px",
                background: dentro ? "var(--c-surface3)" : "transparent", border:"none",
                borderLeft:`3px solid ${a.color}`, cursor:"pointer", color:"var(--c-text)",
                textAlign:"left", opacity: caro ? .45 : 1 }}>
              <span style={{ fontSize:14 }}>{a.bandera}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{a.nombre}</div>
                <div className="ms-truncate" style={{ fontSize:10.5, color:"var(--c-textDim)" }}>
                  <Categoria asset={a} t={t} size={9} />
                  {a.tipo === "driver" && a.equipo ? ` · ${a.equipo}` : ""}
                </div>
              </div>
              <span className="ms-mono" style={{ fontSize:12.5, fontWeight:700,
                color: caro ? "var(--c-red)" : "var(--c-text)" }}>{fmt.cr(a.precio)}</span>
              {dentro && <Icon name="close" size={12} style={{ color:"var(--c-gold)" }} />}
            </button>
          );
        })}
      </div>
    </DrawerShell>
  );
}

// ── Pestaña: mi equipo ──────────────────────────────────────────────────────
function TeamTab({ wk, t, fmt }) {
  const { entrants, lineup, validacion, alternar, setCapitan, vaciar, sync, errorSync, cerrado, weekend } = wk;
  const [picker, setPicker] = useState(null);
  const pct = Math.min(100, (validacion.gastado / WEEKEND_RULES.presupuesto) * 100);
  const excedido = validacion.restante < 0;

  const huecos = (tipo) => {
    const ids = tipo === "driver" ? lineup.pilotos : lineup.equipos;
    const tope = tipo === "driver" ? WEEKEND_RULES.pilotos : WEEKEND_RULES.equipos;
    return Array.from({ length: tope }, (_, i) => entrants.porId.get(ids[i]) || null);
  };

  const tarjeta = (a, tipo, idx) => (
    <div key={`${tipo}-${idx}`} style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)",
      borderLeft:`3px solid ${a ? a.color : "var(--c-line)"}`, minHeight:88,
      display:"flex", flexDirection:"column" }}>
      {a ? (
        <div style={{ padding:"9px 11px", display:"flex", flexDirection:"column", gap:5, flex:1 }}>
          <div style={{ display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ fontSize:13 }}>{a.bandera}</span>
            <span className="ms-truncate" style={{ fontSize:12.5, fontWeight:600 }}>{a.nombre}</span>
            {lineup.capitan === a.id && (
              <span className="ms-label" style={{ marginLeft:"auto", fontSize:8, padding:"1px 5px",
                color:"var(--c-onGold)", background:"var(--c-goldSurface)" }}>×2</span>
            )}
          </div>
          <Categoria asset={a} t={t} />
          <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:"auto" }}>
            <span className="ms-mono" style={{ fontSize:12, fontWeight:700 }}>{fmt.cr(a.precio)}</span>
            {!cerrado && <div style={{ marginLeft:"auto", display:"flex", gap:4 }}>
              {tipo === "driver" && lineup.capitan !== a.id && (
                <button onClick={() => setCapitan(a.id)} title={t("fantasy.setCaptain")}
                  aria-label={t("fantasy.setCaptain")} style={mini}>C</button>
              )}
              <button onClick={() => alternar(a)} aria-label={t("fantasy.remove")} style={mini}>
                <Icon name="close" size={11} />
              </button>
            </div>}
          </div>
        </div>
      ) : (
        <button onClick={() => setPicker(tipo)} disabled={cerrado} style={{ flex:1, display:"flex", flexDirection:"column",
          alignItems:"center", justifyContent:"center", gap:5, background:"transparent", border:"none",
          cursor:"pointer", color:"var(--c-textDim)", padding:12 }}>
          <Icon name="user" size={16} />
          <span style={{ fontSize:11 }}>{t("fantasy.pick")}</span>
        </button>
      )}
    </div>
  );

  return (
    <div style={{ padding:"18px 24px", display:"flex", flexDirection:"column", gap:18 }}>
      <div style={{ borderLeft:`3px solid ${cerrado ? "var(--c-textMuted)" : "var(--c-gold)"}`, padding:"8px 12px",
        background:"var(--c-surface2)", fontSize:12.5 }}>
        {cerrado
          ? t("wk.closed", { fecha: fmt.fecha(weekend.cierre) })
          : t("wk.closesAt", { fecha: fmt.fecha(weekend.cierre) })}
      </div>
      <div style={{ display:"grid", gap:16, gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))", alignItems:"start" }}>
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:10 }}>
            <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.budget")}</span>
            <span className="ms-mono" style={{ fontSize:13 }}>
              <strong style={{ color: excedido ? "var(--c-red)" : "var(--c-text)" }}>{fmt.cr(validacion.gastado)}</strong>
              <span style={{ color:"var(--c-textMuted)" }}> / {fmt.cr(WEEKEND_RULES.presupuesto)}</span>
            </span>
          </div>
          <div style={{ height:6, background:"var(--c-surface3)" }}>
            <div style={{ width:`${pct}%`, height:"100%", transition:"width .2s ease",
              background: excedido ? "var(--c-red)" : "var(--c-gold)" }} />
          </div>
          <span className="ms-mono" style={{ fontSize:11, color: excedido ? "var(--c-red)" : "var(--c-textDim)" }}>
            {t("fantasy.remaining")}: {fmt.cr(validacion.restante)} {t("fantasy.credits")}
          </span>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.status")}</span>
          <span style={{ fontSize:13, fontWeight:600, color: validacion.ok ? "var(--c-green)" : "var(--c-textDim)" }}>
            {validacion.ok ? t("fantasy.valid") : t("fantasy.invalid")}
          </span>
          {!!validacion.errores.length && (
            <ul style={{ margin:0, paddingLeft:16, fontSize:11.5, color:"var(--c-textDim)" }}>
              {validacion.errores.slice(0, 3).map((e, i) => <li key={i}>{e.msg}</li>)}
            </ul>
          )}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={vaciar} disabled={cerrado} style={{ ...btn, opacity: cerrado ? .45 : 1 }}>{t("fantasy.reset")}</button>
          {sync !== "local" && (
            <span className="ms-mono" title={t("fantasy.sync.help")}
              style={{ fontSize:10.5, color: sync === "error" ? "var(--c-red)" : "var(--c-textDim)" }}>
              {t(`fantasy.sync.${sync}`)}{sync === "error" && errorSync ? ` · ${t(`fantasy.syncError.${errorSync}`)}` : ""}
            </span>
          )}
        </div>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.drivers")}</span>
        <div style={{ display:"grid", gap:9, gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))" }}>
          {huecos("driver").map((a, i) => tarjeta(a, "driver", i))}
        </div>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.constructors")}</span>
        <div style={{ display:"grid", gap:9, gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))" }}>
          {huecos("constructor").map((a, i) => tarjeta(a, "constructor", i))}
        </div>
      </div>

      <p style={{ margin:0, fontSize:11, color:"var(--c-textMuted)", lineHeight:1.6 }}>
        {t("wk.freeRules")}{wk.sync === "local" ? " · " + t("fantasy.saved") : ""}
      </p>

      {picker && (
        <Picker tipo={picker} entrants={entrants} lineup={lineup} validacion={validacion} t={t} fmt={fmt}
          onPick={(a) => alternar(a)} onClose={() => setPicker(null)} />
      )}
    </div>
  );
}
const mini = {
  display:"flex", alignItems:"center", justifyContent:"center", width:21, height:21,
  background:"var(--c-surface3)", border:"1px solid var(--c-line)", cursor:"pointer",
  color:"var(--c-textDim)", fontSize:10, fontWeight:700, fontFamily:"var(--font-mono)",
};

// ── Pestaña: resultados ─────────────────────────────────────────────────────
function ResultsTab({ wk, t, fmt }) {
  const { weekend, entrants, resultados, oficiales, alternarPuesto, alternarAbandono, limpiarEvento } = wk;
  const [abierto, setAbierto] = useState(weekend?.eventos[0]?.key || null);

  if (!weekend) return null;

  return (
    <div style={{ padding:"18px 24px", display:"flex", flexDirection:"column", gap:12 }}>
      <p style={{ margin:0, fontSize:12.5, color:"var(--c-textDim)", lineHeight:1.65, maxWidth:"62ch" }}>
        {t("wk.resultsHelp")}
      </p>

      {weekend.eventos.map(ev => {
        const r = resultados[ev.key] || { orden: [], dnf: [] };
        const pool = entrants.pilotos.filter(p => p.claveSerie === ev.claveSerie);
        const abierta = abierto === ev.key;
        const oficial = !!oficiales[ev.key];
        return (
          <div key={ev.key} style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)" }}>
            <button onClick={() => setAbierto(abierta ? null : ev.key)}
              aria-expanded={abierta}
              style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 13px",
                background:"transparent", border:"none", cursor:"pointer", color:"var(--c-text)", textAlign:"left" }}>
              <span style={{ fontSize:14 }}>{ev.emoji}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{ev.name}</div>
                <div style={{ fontSize:10.5, color:"var(--c-textDim)" }}>{ev.series} · {fmt.dia(ev.ts)}</div>
              </div>
              {oficial ? (
                <span className="ms-label" style={{ fontSize:8, padding:"2px 6px",
                  color:"var(--c-green)", border:"1px solid var(--c-green)" }}>{t("wk.official")}</span>
              ) : r.orden.length > 0 && (
                <span className="ms-label" style={{ fontSize:8, padding:"2px 6px",
                  color:"var(--c-onGold)", background:"var(--c-goldSurface)" }}>{r.orden.length}</span>
              )}
              <Icon name="chevronD" size={12} style={{ transform: abierta ? "rotate(180deg)" : "none" }} />
            </button>

            {abierta && (
              <div style={{ padding:"0 13px 13px", display:"flex", flexDirection:"column", gap:10 }}>
                {/* DTM y GT: dos carreras en el mismo evento, cada una con su orden. */}
                {carrerasDe(r).map((c, k) => (
                  <div key={c.carrera || k} style={{ display:"flex", flexDirection:"column", gap:10 }}>
                    <div>
                      <span className="ms-label" style={{ color:"var(--c-textDim)" }}>
                        {c.carrera ? `${t("wk.carrera", { n:c.carrera })} · ` : ""}{t("wk.finishOrder")}
                      </span>
                      <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6, minHeight:26 }}>
                        {!c.orden.length && (
                          <span style={{ fontSize:11.5, color:"var(--c-textMuted)" }}>{t("wk.tapToAdd")}</span>
                        )}
                        {c.orden.map((n, i) => (
                          <button key={n} onClick={() => alternarPuesto(ev.key, n)} disabled={oficial}
                            style={{ display:"flex", alignItems:"center", gap:5, padding:"3px 8px", fontSize:11.5,
                              background:"var(--c-surface3)", border:"1px solid var(--c-gold)",
                              color:"var(--c-text)", cursor:"pointer" }}>
                            {/* El puesto real: en GT los pilotos de un coche lo comparten. */}
                            <span className="ms-mono" style={{ color:"var(--c-gold)", fontWeight:700 }}>{puestoEn(c, n) ?? i + 1}</span>
                            {n}
                            {!oficial && <Icon name="close" size={9} />}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Resistencia: las demás clases, cada una con su orden. */}
                    {Object.entries(c.porClase || {}).map(([clase, nombres]) => (
                      <div key={clase}>
                        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{clase} · {t("wk.finishOrder")}</span>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6 }}>
                          {nombres.map(n => (
                            <span key={n} style={{ display:"flex", alignItems:"center", gap:5, padding:"3px 8px", fontSize:11.5,
                              background:"var(--c-surface3)", border:"1px solid var(--c-line)", color:"var(--c-text)" }}>
                              <span className="ms-mono" style={{ color:"var(--c-gold)", fontWeight:700 }}>{puestoEn(c, n)}</span>
                              {n}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}

                    {!!c.dnf?.length && (
                      <div>
                        <span className="ms-label" style={{ color:"var(--c-red)" }}>{t("wk.retirements")}</span>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6 }}>
                          {c.dnf.map(n => (
                            <button key={n} onClick={() => alternarAbandono(ev.key, n)} disabled={oficial}
                              style={{ padding:"3px 8px", fontSize:11.5, background:"transparent",
                                border:"1px solid var(--c-red)", color:"var(--c-red)", cursor:"pointer" }}>
                              {n} ✕
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {!oficial && <div>
                  <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("wk.pickFinisher")}</span>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6, maxHeight:200, overflowY:"auto" }}>
                    {pool.map(p => {
                      const puesto = r.orden.indexOf(p.nombre);
                      const fuera = (r.dnf || []).includes(p.nombre);
                      if (puesto >= 0 || fuera) return null;
                      return (
                        <span key={p.id} style={{ display:"flex", border:"1px solid var(--c-line)" }}>
                          <button onClick={() => alternarPuesto(ev.key, p.nombre)}
                            disabled={r.orden.length >= 10}
                            title={t("wk.addFinisher")}
                            style={{ padding:"3px 8px", fontSize:11.5, background:"var(--c-surface)",
                              border:"none", color:"var(--c-text)",
                              cursor: r.orden.length >= 10 ? "not-allowed" : "pointer",
                              opacity: r.orden.length >= 10 ? .4 : 1 }}>
                            {p.nombre}
                          </button>
                          <button onClick={() => alternarAbandono(ev.key, p.nombre)} title={t("wk.markDnf")}
                            aria-label={`${t("wk.markDnf")}: ${p.nombre}`}
                            style={{ padding:"3px 6px", fontSize:10, background:"var(--c-surface2)",
                              border:"none", borderLeft:"1px solid var(--c-line)",
                              color:"var(--c-textDim)", cursor:"pointer" }}>
                            DNF
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>}

                {!oficial && (r.orden.length > 0 || r.dnf?.length > 0) && (
                  <button onClick={() => limpiarEvento(ev.key)} style={{ ...btn, alignSelf:"flex-start", fontSize:11 }}>
                    {t("wk.clearRace")}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Pestaña: puntos ─────────────────────────────────────────────────────────
function PointsTab({ wk, t, fmt }) {
  const { puntuacion, validacion } = wk;
  if (!validacion.ok || !puntuacion) {
    return (
      <div style={{ padding:"46px 24px", textAlign:"center", color:"var(--c-textDim)", fontSize:14 }}>
        {t("fantasy.points.needTeam")}
      </div>
    );
  }
  const sinResultados = puntuacion.conResultado === 0;
  return (
    <div style={{ padding:"18px 24px", display:"flex", flexDirection:"column", gap:18 }}>
      <div>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.points.total")}</span>
        <div className="ms-mono" style={{ fontSize:36, fontWeight:700, color:"var(--c-gold)", lineHeight:1.1 }}>
          {fmt.pts(puntuacion.total)}
        </div>
        <div style={{ fontSize:11.5, color:"var(--c-textDim)" }}>
          {t("wk.racesScored", { n: puntuacion.conResultado, total: puntuacion.totalEventos })}
        </div>
      </div>

      {sinResultados && (
        <p style={{ margin:0, fontSize:12.5, color:"var(--c-textDim)", lineHeight:1.65,
          borderLeft:"3px solid var(--c-gold)", paddingLeft:12, maxWidth:"62ch" }}>
          {t("wk.noResultsYet")}
        </p>
      )}

      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {puntuacion.filas.map(f => (
          <div key={f.asset.id} style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)",
            borderLeft:`3px solid ${f.asset.color}`, padding:"9px 12px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontSize:13 }}>{f.asset.bandera}</span>
              <span className="ms-truncate" style={{ fontSize:13, fontWeight:600, flex:1 }}>{f.asset.nombre}</span>
              {f.esCapitan && (
                <span className="ms-label" style={{ fontSize:8, padding:"1px 5px",
                  color:"var(--c-onGold)", background:"var(--c-goldSurface)" }}>×2</span>
              )}
              <span className="ms-mono" style={{ fontSize:13, fontWeight:700 }}>{fmt.pts(f.total)}</span>
            </div>
            <div style={{ marginTop:3 }}><Categoria asset={f.asset} t={t} /></div>
            {!!f.detalle.length && (
              <ul style={{ margin:"6px 0 0", paddingLeft:15, fontSize:11, color:"var(--c-textDim)" }}>
                {f.detalle.map((d, i) => (
                  <li key={i}>{d.evento} · {d.concepto} <span className="ms-mono">{fmt.pts(d.pts)}</span></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div style={{ fontSize:11, color:"var(--c-textMuted)", lineHeight:1.7 }}>
        {t("wk.scoringNote", {
          pos: WEEKEND_SCORING.posicion.join("·"),
          fin: WEEKEND_SCORING.clasificado,
          dnf: WEEKEND_SCORING.abandono,
        })}
        <br />{t("wk.weightNote")}
      </div>
    </div>
  );
}

// ── Pestaña: mercado ────────────────────────────────────────────────────────
// Todos los que corren este fin de semana, con su precio: para mirar antes de
// fichar. Se ficha desde «Mi equipo».
function MarketTab({ wk, t, fmt }) {
  const [tipo, setTipo] = useState("driver");
  const [cat, setCat] = useState("");
  const pool = tipo === "driver" ? wk.entrants.pilotos : wk.entrants.equipos;
  const cats = useMemo(() => [...new Set(pool.map(p => p.categoria))].sort(), [pool]);
  const elegidos = new Set([...wk.lineup.pilotos, ...wk.lineup.equipos]);
  const lista = pool.filter(p => !cat || p.categoria === cat).slice().sort((a, b) => b.precio - a.precio);

  return (
    <div style={{ padding:24, display:"flex", flexDirection:"column", gap:12 }}>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
        {[["driver", t("fantasy.drivers")], ["constructor", t("standings.label.teams")]].map(([id, label]) => (
          <button key={id} onClick={() => { setTipo(id); setCat(""); }}
            style={{ ...btn, borderColor: tipo === id ? "var(--c-gold)" : "var(--c-line)" }}>{label}</button>
        ))}
      </div>
      {cats.length > 1 && (
        <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:2 }}>
          <button onClick={() => setCat("")} style={{ ...btn, padding:"4px 9px", fontSize:11, whiteSpace:"nowrap",
            borderColor: cat === "" ? "var(--c-gold)" : "var(--c-line)" }}>{t("wk.allCats")}</button>
          {cats.map(c => (
            <button key={c} onClick={() => setCat(c)} style={{ ...btn, padding:"4px 9px", fontSize:11, whiteSpace:"nowrap",
              borderColor: cat === c ? "var(--c-gold)" : "var(--c-line)" }}>{c}</button>
          ))}
        </div>
      )}
      <div style={{ border:"1px solid var(--c-line)" }}>
        {lista.map(a => (
          <div key={a.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 14px",
            borderBottom:"1px solid var(--c-lineSoft)", borderLeft:`3px solid ${a.color}`,
            background: elegidos.has(a.id) ? "var(--c-surface3)" : "transparent" }}>
            <span style={{ fontSize:14 }}>{a.bandera}</span>
            <div style={{ flex:1, minWidth:0 }}>
              <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{a.nombre}</div>
              <div className="ms-truncate" style={{ fontSize:10.5, color:"var(--c-textDim)" }}>
                <Categoria asset={a} t={t} size={9} />
                {a.tipo === "driver" && a.equipo ? ` · ${a.equipo}` : ""}
                {a.posCampeonato ? ` · P${a.posCampeonato}` : ""}
              </div>
            </div>
            <span className="ms-mono" style={{ fontSize:12.5, fontWeight:700 }}>{fmt.cr(a.precio)}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize:11, color:"var(--c-textMuted)" }}>{t("wk.freeRules")}</div>
    </div>
  );
}

// ── Pantalla ────────────────────────────────────────────────────────────────
/**
 * @param {object} p
 * @param {object|null} p.liga       la liga elegida, o null en el juego individual
 * @param {string} p.modalidad       "global" o la de una liga personalizada
 * @param {string[]|null} p.categorias
 */
export default function FantasyWeekend({ liga = null, lg = null, modalidad = "global", categorias = null, onSalir = () => {} }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const wk = useWeekendFantasy({ modalidad, categorias });
  const [tab, setTab] = useState(wk.weekend ? "team" : "standings");
  const deLiga = usePestanasDeLiga({ liga, lg, onSalir, t, tab, setTab });

  const tabs = [
    ...(wk.weekend ? [
      ["team",    t("fantasy.tabs.team")],
      ["market",  t("fantasy.tabs.market")],
      ["results", t("wk.tabs.results")],
    ] : []),
    ...(liga ? deLiga.tabs : wk.weekend ? [["standings", t("fantasy.tabs.points")]] : []),
  ];

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"10px 24px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        {wk.weekend
          ? <SelectorFinde weekends={wk.weekends} weekendId={wk.weekendId} setWeekendId={wk.setWeekendId}
              weekend={wk.weekend} t={t} fmt={fmt} />
          : <div style={{ fontSize:13, color:"var(--c-textDim)", paddingBottom:8 }}>{t("wk.noWeekends")}</div>}
        {!!tabs.length && <div style={{ marginTop:10 }}><Pestanas tabs={tabs} tab={tab} setTab={setTab} /></div>}
      </div>
      <div style={{ flex:1, overflowY:"auto" }}>
        {wk.weekend && tab === "team"    && <TeamTab    wk={wk} t={t} fmt={fmt} />}
        {wk.weekend && tab === "market"  && <MarketTab  wk={wk} t={t} fmt={fmt} />}
        {wk.weekend && tab === "results" && <ResultsTab wk={wk} t={t} fmt={fmt} />}
        {deLiga.pinta(wk.weekend ? <PointsTab wk={wk} t={t} fmt={fmt} /> : null)}
      </div>
    </div>
  );
}
