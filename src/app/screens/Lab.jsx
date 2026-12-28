// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla Lab — Herramientas de análisis
//  Calculadora pit stop · Duelo de pilotos · Predicción de vuelta rápida
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo, useEffect } from "react";
import Icon from "../icons.jsx";
import Flag from "../components/Flag.jsx";
import { SEARCH_DATA } from "../../data/searchData.js";
import { biografiaDe } from "../../data/biografias.js";
import { cifrasDeCabecera } from "../../data/temporadaActual.js";
import { titulosDe } from "../../data/titulos.js";
import { STANDINGS_DATA } from "../../data/standings.js";
import { UPCOMING_RACES, normRaceSeries } from "../../data/calendar.js";
import { podium } from "../../design/tokens.js";
import { SERIES_KEY as KEY } from "../../data/seriesKeys.js";
import { useI18n } from "../../i18n/contexto.js";
import { countryNameFromFlag } from "../../lib/flagIso.js";

const TOOL_IDS = [
  { id:"title",      key:"title",       icon:"standings" },
  { id:"pitstop",    key:"pitstop",     icon:"lab" },
  { id:"duel",       key:"duel",        icon:"explore" },
  { id:"circuits",   key:"circuits",    icon:"flag" },
  { id:"laptimes",   key:"laptimes",    icon:"live" },
  { id:"predictions",key:"predictions", icon:"star" },
  { id:"stats",      key:"stats",       icon:"layers" },
];

const ALL_CIRCUITS = SEARCH_DATA.filter(d => d.type === "circuito");

function ToolHelp({ tool, t }) {
  const [open, setOpen] = useState(false);
  const help = t(`lab.help.${tool}`);
  if (!help) return null;
  return (
    <div style={{ marginBottom:18, border:"1px solid var(--c-line)", background:"var(--c-surface2)", maxWidth:680 }}>
      <button onClick={()=>setOpen(o=>!o)} aria-expanded={open}
        style={{ display:"flex", alignItems:"center", gap:8, width:"100%", padding:"9px 12px",
          background:"none", border:"none", cursor:"pointer", color:"var(--c-textDim)",
          fontSize:12, fontWeight:600, textAlign:"left" }}>
        <Icon name="chevronD" size={13} style={{ transform:open?"rotate(180deg)":"none",
          transition:"transform .15s", flexShrink:0 }} />
        {t("lab.helpToggle")}
      </button>
      {open && (
        <div className="ms-fade" style={{ padding:"0 12px 11px 33px", fontSize:12,
          color:"var(--c-textDim)", lineHeight:1.65 }}>
          {help}
        </div>
      )}
    </div>
  );
}

export default function Lab({ series }) {
  const { t, lang } = useI18n();
  const [tool, setTool] = useState("title");
  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"18px 28px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("lab.kicker")}</div>
        <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.lab")}</h1>
        <div role="tablist" style={{ display:"flex", gap:18, marginTop:14, overflowX:"auto",
          scrollbarWidth:"none", msOverflowStyle:"none" }}>
          {TOOL_IDS.map(tb => {
            const on = tool === tb.id;
            return (
              <button key={tb.id} role="tab" aria-selected={on} onClick={()=>setTool(tb.id)}
                style={{ position:"relative", padding:"9px 0", flexShrink:0, whiteSpace:"nowrap", background:"none", border:"none", cursor:"pointer",
                  fontSize:13, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
                {t(`lab.tools.${tb.key}`)}
                {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ flex:1, overflowY:"auto", padding:"24px 28px" }}>
        <ToolHelp key={tool} tool={tool} t={t} />
        {tool === "title"    && <TitlePredictor series={series} t={t} />}
        {tool === "pitstop"  && <PitStopCalc t={t} />}
        {tool === "duel"     && <DriverDuel series={series} t={t} />}
        {tool === "circuits" && <CircuitComparator t={t} />}
        {tool === "laptimes" && <LapPredictor t={t} />}
        {tool === "predictions" && <PredictionsPanel t={t} />}
        {tool === "stats" && <CrossSeriesStats t={t} lang={lang} />}
      </div>
    </section>
  );
}

// ── Predictor de campeonato ───────────────────────────────────────────────────
function TitlePredictor({ series, t }) {
  const key = KEY[series] || "f1";
  const d = STANDINGS_DATA[key];

  const calc = useMemo(() => {
    if (!d?.drivers?.length) return null;
    const remaining = Math.max(0, d.rounds - d.done);
    const maxPerRound = d.scoring?.rows?.[0]?.pts || 25;
    const maxAvail = remaining * maxPerRound;
    // Orden por puntos (los datos ya vienen ordenados, pero por si acaso)
    const drivers = [...d.drivers].sort((a,b)=>b.pts-a.pts);
    // En resistencia, los pilotos del coche líder comparten puesto: el rival es
    // el siguiente coche.
    const suyos = drivers.filter(x => x === drivers[0] || (x.pos != null && x.pos === drivers[0].pos));
    const leader = suyos.length > 1 ? { ...drivers[0], name: suyos.map(x => x.name).join(" / ") } : drivers[0];
    const second = drivers[suyos.length];
    // Nº mágico del líder: pts extra para ser inalcanzable aunque el 2º gane todo
    const secondMax = (second?.pts || 0) + maxAvail;
    const magic = secondMax - leader.pts + 1;          // pts que aún debe sumar el líder
    const secured = magic <= 0 || remaining === 0;
    // Pilotos matemáticamente vivos: pueden alcanzar (o superar) los pts del líder
    const rows = drivers.map(dr => {
      const maxPossible = dr.pts + maxAvail;
      const esLider = suyos.includes(dr);
      const alive = esLider || maxPossible >= leader.pts;
      return { ...dr, esLider, gap: leader.pts - dr.pts, maxPossible, alive };
    });
    return { remaining, maxPerRound, maxAvail, leader, magic, secured, rows };
  }, [d, series]);

  if (!calc) return (
    <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
      {t("lab.title.noData", { series })}
    </div>
  );

  const aliveCount = calc.rows.filter(r=>r.alive).length;
  return (
    <div style={{ maxWidth:680 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.title.header", { name:d.name, season:d.season })}</div>

      {/* Resumen */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:1, background:"var(--c-line)",
        border:"1px solid var(--c-line)", marginBottom:18 }}>
        <StatBox label={t("lab.title.roundsLeft")} value={calc.remaining} />
        <StatBox label={t("lab.title.ptsAtStake")} value={calc.maxAvail} />
        <StatBox label={t("lab.title.driversAlive")} value={aliveCount} color={aliveCount===1?"var(--c-gold)":"var(--c-text)"} />
        <StatBox label={t("lab.title.ptsPerWin")} value={calc.maxPerRound} />
      </div>

      {/* Estado del líder */}
      <div style={{ border:`1px solid ${calc.secured?"var(--c-gold)":"var(--c-line)"}`, padding:"16px 20px",
        background:calc.secured?"rgba(242,202,80,.08)":"var(--c-surface2)", marginBottom:18,
        display:"flex", alignItems:"center", gap:14 }}>
        <Flag emoji={calc.leader.flag} size={26} />
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:15, fontWeight:700 }}>{calc.leader.name}</div>
          <div style={{ fontSize:12, color:"var(--c-textDim)" }}>{t("lab.title.leaderPts", { pts:calc.leader.pts })}</div>
        </div>
        <div style={{ textAlign:"right" }}>
          {calc.secured ? (
            <div className="ms-display" style={{ fontSize:18, fontWeight:700, color:"var(--c-gold)", fontStyle:"italic" }}>
              {t("lab.title.secured")}
            </div>
          ) : (
            <>
              <div className="ms-mono" style={{ fontSize:22, fontWeight:700, color:"var(--c-gold)" }}>+{calc.magic}</div>
              <div className="ms-label" style={{ fontSize:8, marginTop:2 }}>{t("lab.title.ptsForTitle")}</div>
            </>
          )}
        </div>
      </div>

      {/* Tabla de aspirantes */}
      <div style={{ border:"1px solid var(--c-line)" }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 70px 70px 90px", gap:"0 10px", padding:"8px 16px",
          borderBottom:"1px solid var(--c-line)", background:"var(--c-surface3)" }}>
          {[t("lab.title.colDriver"),t("lab.title.colPts"),t("lab.title.colDiff"),t("lab.title.colMaxPossible")].map((h,i)=>(
            <span key={i} className="ms-label" style={{ fontSize:8, textAlign:i>=1?"right":"left" }}>{h}</span>
          ))}
        </div>
        {calc.rows.slice(0,10).map((r,i)=>(
          <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 70px 70px 90px", gap:"0 10px", alignItems:"center",
            padding:"10px 16px", borderBottom:"1px solid var(--c-lineSoft)",
            background:i%2?"transparent":"var(--c-surface2)", opacity:r.alive?1:0.5 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
              <span style={{ width:6, height:6, flexShrink:0, background:r.alive?"var(--c-green)":"var(--c-textMuted)" }} />
              <Flag emoji={r.flag} size={14} />
              <span className="ms-truncate" style={{ fontSize:13, fontWeight:r.esLider?700:500 }}>{r.name}</span>
              {!r.alive && <span className="ms-label" style={{ fontSize:8, color:"var(--c-textMuted)" }}>{t("lab.title.eliminated")}</span>}
            </div>
            <span className="ms-mono" style={{ fontSize:13, fontWeight:700, textAlign:"right",
              color:r.esLider?"var(--c-gold)":"var(--c-text)" }}>{r.pts}</span>
            <span className="ms-mono" style={{ fontSize:12, textAlign:"right", color:"var(--c-textDim)" }}>
              {r.esLider?"—":`-${r.gap}`}</span>
            <span className="ms-mono" style={{ fontSize:12, textAlign:"right",
              color:r.alive?"var(--c-text)":"var(--c-textMuted)" }}>{r.maxPossible}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop:14, padding:"12px 14px", border:"1px solid var(--c-line)", background:"var(--c-surface2)",
        fontSize:11, color:"var(--c-textDim)", lineHeight:1.6 }}>
        {t("lab.title.note", { pts:calc.maxPerRound })}
      </div>
    </div>
  );
}

// ── Comparador de circuitos ───────────────────────────────────────────────────
function CircuitComparator({ t }) {
  const [a, setA] = useState(ALL_CIRCUITS[0]?.name || "");
  const [b, setB] = useState(ALL_CIRCUITS[3]?.name || "");

  const ca = ALL_CIRCUITS.find(c => c.name === a);
  const cb = ALL_CIRCUITS.find(c => c.name === b);

  const parseRecordTime = (rec) => {
    if (!rec) return null;
    const t = rec.split("—")[0].trim();
    const m = t.match(/^(\d+):(\d+\.\d+)$/);
    if (!m) return null;
    return parseFloat(m[1]) * 60 + parseFloat(m[2]);
  };

  const rows = [
    {
      label: t("lab.circuits.rowCountry"),
      va: ca ? <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><Flag emoji={ca.flag} size={14} />{ca.country}</span> : "—",
      vb: cb ? <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><Flag emoji={cb.flag} size={14} />{cb.country}</span> : "—",
      numeric: false,
    },
    {
      label: t("lab.circuits.rowSeries"),
      va: ca?.cat || "—",
      vb: cb?.cat || "—",
      numeric: false,
    },
    {
      label: t("lab.circuits.rowLength"),
      va: ca?.length || "—",
      vb: cb?.length || "—",
      numeric: true,
      better: (() => {
        const la = parseFloat((ca?.length||"").replace(" km",""));
        const lb = parseFloat((cb?.length||"").replace(" km",""));
        if (isNaN(la)||isNaN(lb)) return null;
        return la > lb ? "a" : lb > la ? "b" : "tie";
      })(),
    },
    {
      label: t("lab.circuits.rowLapRecord"),
      va: ca?.record?.split("—")[0]?.trim() || "—",
      vb: cb?.record?.split("—")[0]?.trim() || "—",
      numeric: true,
      better: (() => {
        const ra = parseRecordTime(ca?.record);
        const rb = parseRecordTime(cb?.record);
        if (!ra||!rb) return null;
        return ra < rb ? "a" : rb < ra ? "b" : "tie";
      })(),
      sub: true,
    },
    {
      label: t("lab.circuits.rowRecordBy"),
      va: ca?.record?.split("—")[1]?.trim() || "—",
      vb: cb?.record?.split("—")[1]?.trim() || "—",
      numeric: false,
    },
  ];

  return (
    <div style={{ maxWidth:680 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.circuits.title")}</div>

      {/* Selectores */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:12, alignItems:"center", marginBottom:24 }}>
        <CircuitSelect value={a} onChange={setA} circuits={ALL_CIRCUITS} exclude={b} />
        <span className="ms-display" style={{ fontSize:18, fontWeight:700, color:"var(--c-textDim)" }}>{t("lab.circuits.vs")}</span>
        <CircuitSelect value={b} onChange={setB} circuits={ALL_CIRCUITS} exclude={a} />
      </div>

      {/* Tabla comparativa */}
      {ca && cb && (
        <div style={{ border:"1px solid var(--c-line)" }}>
          {/* Headers */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 100px 1fr", gap:1, background:"var(--c-line)" }}>
            <div style={{ background:"var(--c-surface3)", padding:"12px 16px" }}>
              <div className="ms-truncate" style={{ fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6 }}>
                <Flag emoji={ca.flag} size={15} /><span className="ms-truncate">{ca.name}</span></div>
              <div style={{ fontSize:11, color:"var(--c-textDim)", marginTop:2 }}>{ca.cat}</div>
            </div>
            <div style={{ background:"var(--c-surface2)", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <span className="ms-label" style={{ fontSize:8 }}>{t("lab.circuits.dataCol")}</span>
            </div>
            <div style={{ background:"var(--c-surface3)", padding:"12px 16px", textAlign:"right" }}>
              <div className="ms-truncate" style={{ fontSize:13, fontWeight:700, display:"flex", alignItems:"center",
                justifyContent:"flex-end", gap:6 }}><span className="ms-truncate">{cb.name}</span><Flag emoji={cb.flag} size={15} /></div>
              <div style={{ fontSize:11, color:"var(--c-textDim)", marginTop:2 }}>{cb.cat}</div>
            </div>
          </div>

          {/* Filas */}
          {rows.map((r, i) => {
            const aWins = r.better === "a";
            const bWins = r.better === "b";
            return (
              <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 100px 1fr", gap:1, background:"var(--c-line)" }}>
                <div style={{ padding:"11px 16px", display:"flex", alignItems:"center",
                  gap:6, background: aWins ? "rgba(242,202,80,.06)" : "var(--c-surface2)" }}>
                  {aWins && <span style={{ width:4, height:4, background:"var(--c-gold)", flexShrink:0 }} />}
                  <span className="ms-mono" style={{ fontSize:13, fontWeight: aWins ? 700 : 400,
                    color: aWins ? "var(--c-gold)" : "var(--c-text)" }}>{r.va}</span>
                </div>
                <div style={{ background:"var(--c-surface3)", display:"flex", alignItems:"center", justifyContent:"center", padding:"8px" }}>
                  <span className="ms-label" style={{ fontSize:8, textAlign:"center" }}>{r.label}</span>
                </div>
                <div style={{ background: bWins ? "rgba(242,202,80,.06)" : "var(--c-surface2)",
                  padding:"11px 16px", display:"flex", alignItems:"center", justifyContent:"flex-end", gap:6 }}>
                  <span className="ms-mono" style={{ fontSize:13, fontWeight: bWins ? 700 : 400,
                    color: bWins ? "var(--c-gold)" : "var(--c-text)" }}>{r.vb}</span>
                  {bWins && <span style={{ width:4, height:4, background:"var(--c-gold)", flexShrink:0 }} />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CircuitSelect({ value, onChange, circuits, exclude }) {
  return (
    <div style={{ border:"1px solid var(--c-line)", background:"var(--c-surface3)" }}>
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ width:"100%", padding:"9px 12px", background:"transparent", border:"none",
          outline:"none", color:"var(--c-text)", fontSize:12, cursor:"pointer" }}>
        {circuits.filter(c => c.name !== exclude).map(c => (
          <option key={c.name} value={c.name} style={{ background:"var(--c-surface)", color:"var(--c-text)" }}>
            {c.flag} {c.name} ({c.cat})
          </option>
        ))}
      </select>
    </div>
  );
}

// ── Calculadora de pit stop ───────────────────────────────────────────────────
function PitStopCalc({ t }) {
  const [lapTime,  setLapTime]  = useState("90.0");
  const [pitLoss,  setPitLoss]  = useState("22");
  const [tyreDelta, setTyreDelta] = useState("0.5");
  const [lapsLeft, setLapsLeft] = useState("20");

  const result = useMemo(() => {
    const lap    = parseFloat(lapTime)   || 0;
    const loss   = parseFloat(pitLoss)   || 0;
    const delta  = parseFloat(tyreDelta) || 0;
    const laps   = parseInt(lapsLeft)    || 0;
    if (!lap || !laps) return null;
    const gainPerLap = delta;          // tiempo ganado por vuelta con neumáticos nuevos
    const totalGain  = gainPerLap * laps;
    const net        = totalGain - loss;
    return { net, worthIt: net > 0, lapsToBreakEven: loss / Math.max(gainPerLap, 0.001) };
  }, [lapTime, pitLoss, tyreDelta, lapsLeft]);

  return (
    <div style={{ maxWidth:520 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.pitstop.title")}</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:20 }}>
        <Field label={t("lab.pitstop.lapTime")} value={lapTime} onChange={setLapTime} unit={t("lab.pitstop.lapTimeUnit")} />
        <Field label={t("lab.pitstop.pitLoss")} value={pitLoss} onChange={setPitLoss} unit={t("lab.pitstop.pitLossUnit")} />
        <Field label={t("lab.pitstop.tyreGain")} value={tyreDelta} onChange={setTyreDelta} unit={t("lab.pitstop.tyreGainUnit")} />
        <Field label={t("lab.pitstop.lapsLeft")} value={lapsLeft} onChange={setLapsLeft} unit={t("lab.pitstop.lapsLeftUnit")} />
      </div>
      {result && (
        <div style={{ border:"1px solid var(--c-line)", padding:20, background:"var(--c-surface2)" }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:1, background:"var(--c-line)",
            marginBottom:14 }}>
            <StatBox label={t("lab.pitstop.netTime")} value={result.net >= 0 ? `+${result.net.toFixed(1)}s` : `${result.net.toFixed(1)}s`}
              color={result.worthIt ? "var(--c-green)" : "var(--c-red)"} />
            <StatBox label={t("lab.pitstop.lapsToBreakEven")} value={result.lapsToBreakEven.toFixed(1)} />
            <StatBox label={t("lab.pitstop.decision")}
              value={result.worthIt ? t("lab.pitstop.stop") : t("lab.pitstop.continue")}
              color={result.worthIt ? "var(--c-green)" : "var(--c-textDim)"} />
          </div>
          <div style={{ fontSize:12, color:"var(--c-textDim)", lineHeight:1.6 }}>
            {result.worthIt
              ? t("lab.pitstop.worthIt", { laps:lapsLeft, delta:tyreDelta, breakEven:result.lapsToBreakEven.toFixed(1) })
              : t("lab.pitstop.notWorthIt", { loss:pitLoss, laps:lapsLeft, delta:tyreDelta })}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, unit }) {
  return (
    <div>
      <div className="ms-label" style={{ marginBottom:6, fontSize:9 }}>{label}</div>
      <div style={{ display:"flex", alignItems:"center", border:"1px solid var(--c-line)", background:"var(--c-surface3)" }}>
        <input value={value} onChange={e=>onChange(e.target.value)} type="number" step="0.1"
          style={{ flex:1, background:"transparent", border:"none", outline:"none", padding:"9px 11px",
            color:"var(--c-text)", fontSize:14, fontFamily:"var(--font-mono)" }} />
        <span className="ms-label" style={{ padding:"0 10px", color:"var(--c-textMuted)", fontSize:9 }}>{unit}</span>
      </div>
    </div>
  );
}

function StatBox({ label, value, color }) {
  return (
    <div style={{ background:"var(--c-surface)", padding:"14px 12px", textAlign:"center" }}>
      <div className="ms-mono" style={{ fontSize:20, fontWeight:700, lineHeight:1, color: color || "var(--c-text)" }}>{value}</div>
      <div className="ms-label" style={{ fontSize:8, marginTop:6 }}>{label}</div>
    </div>
  );
}

// ── Duelo de pilotos ──────────────────────────────────────────────────────────
// Respeta la serie activa en el TopBar (antes estaba fijado siempre a F1).
function DriverDuel({ series, t }) {
  const drivers = useMemo(() =>
    SEARCH_DATA.filter(d => d.type === "piloto" && d.cat === series && biografiaDe(d.code, d) && cifrasDeCabecera(d.code, series)),
  [series]);

  const [a, setA] = useState(drivers[0]?.code || "");
  const [b, setB] = useState(drivers[2]?.code || drivers[1]?.code || "");

  // Las selecciones pertenecen a la serie anterior — se reinician al cambiar de serie
  useEffect(() => {
    setA(drivers[0]?.code || "");
    setB(drivers[2]?.code || drivers[1]?.code || "");
  }, [series]);

  const ia = SEARCH_DATA.find(d=>d.code===a);
  const ib = SEARCH_DATA.find(d=>d.code===b);
  const pa = biografiaDe(a, ia);
  const pb = biografiaDe(b, ib);

  // Las mismas cifras que la ficha: de la clasificación y con su año.
  const ca = cifrasDeCabecera(a, series);
  const cb = cifrasDeCabecera(b, series);
  const titulos = (p, i) => titulosDe([i?.name, p.full]).reduce((n, x) => n + x.anios.length, 0);
  const year = ca?.anio;
  const stats = pa && pb && ca && cb ? [
    { label:t("explore.stat.posYear", { year }),      va:ca.pos,     vb:cb.pos, menorGana:true },
    { label:t("explore.team.winsYear", { year }),     va:ca.wins,    vb:cb.wins },
    { label:t("explore.team.podiumsYear", { year }),  va:ca.podiums, vb:cb.podiums },
    { label:t("lab.duel.pts", { year }),              va:ca.pts,     vb:cb.pts },
    { label:t("lab.duel.championships"),              va:titulos(pa, ia), vb:titulos(pb, ib) },
  ].filter((s) => s.va != null && s.vb != null) : [];

  if (drivers.length < 2) return (
    <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
      {t("lab.duel.empty", { series })}
    </div>
  );

  return (
    <div style={{ maxWidth:640 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.duel.header", { series })}</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:12, alignItems:"center", marginBottom:24 }}>
        <DriverSelect value={a} onChange={setA} drivers={drivers} />
        <span className="ms-display" style={{ fontSize:18, fontWeight:700, color:"var(--c-textDim)" }}>{t("lab.circuits.vs")}</span>
        <DriverSelect value={b} onChange={setB} drivers={drivers} />
      </div>
      {stats.length > 0 && (
        <div style={{ border:"1px solid var(--c-line)" }}>
          {/* Headers */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 90px 1fr", gap:1, background:"var(--c-line)" }}>
            <div style={{ background:"var(--c-surface3)", padding:"10px 14px", display:"flex", alignItems:"center", gap:8 }}>
              <Flag emoji={ia?.flag} size={15} />
              <span style={{ fontSize:13, fontWeight:700 }}>{pa.full.split(" ").pop()}</span>
            </div>
            <div style={{ background:"var(--c-surface2)", padding:"10px", textAlign:"center" }} />
            <div style={{ background:"var(--c-surface3)", padding:"10px 14px", display:"flex", alignItems:"center", gap:8, justifyContent:"flex-end" }}>
              <span style={{ fontSize:13, fontWeight:700 }}>{pb.full.split(" ").pop()}</span>
              <Flag emoji={ib?.flag} size={15} />
            </div>
          </div>
          {/* Rows */}
          {stats.map(s => {
            const aWins = s.menorGana ? s.va < s.vb : s.va > s.vb;
            const bWins = s.menorGana ? s.vb < s.va : s.vb > s.va;
            return (
              <div key={s.label} style={{ display:"grid", gridTemplateColumns:"1fr 90px 1fr", gap:1, background:"var(--c-line)" }}>
                <div style={{ background:"var(--c-surface2)", padding:"12px 14px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  <span className="ms-mono" style={{ fontSize:16, fontWeight:700, color:aWins?"var(--c-gold)":"var(--c-text)" }}>{s.va}</span>
                  {aWins && <span style={{ width:4, height:4, background:"var(--c-gold)" }} />}
                </div>
                <div style={{ background:"var(--c-surface3)", padding:"12px 8px", textAlign:"center" }}>
                  <span className="ms-label" style={{ fontSize:8 }}>{s.label}</span>
                </div>
                <div style={{ background:"var(--c-surface2)", padding:"12px 14px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  {bWins && <span style={{ width:4, height:4, background:"var(--c-gold)" }} />}
                  <span className="ms-mono" style={{ fontSize:16, fontWeight:700, color:bWins?"var(--c-gold)":"var(--c-text)", marginLeft:"auto" }}>{s.vb}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DriverSelect({ value, onChange, drivers }) {
  return (
    <div style={{ border:"1px solid var(--c-line)", background:"var(--c-surface3)" }}>
      <select value={value} onChange={e=>onChange(e.target.value)}
        style={{ width:"100%", padding:"10px 12px", background:"transparent", border:"none", outline:"none",
          color:"var(--c-text)", fontSize:13, cursor:"pointer" }}>
        {drivers.map(d=>(
          <option key={d.code} value={d.code} style={{ background:"var(--c-surface)", color:"var(--c-text)" }}>
            {d.flag} {d.name}
          </option>
        ))}
      </select>
    </div>
  );
}

// ── Predicción de vuelta rápida ───────────────────────────────────────────────
function LapPredictor({ t }) {
  const [s1, setS1] = useState("28.5");
  const [s2, setS2] = useState("35.2");
  const [s3, setS3] = useState("26.1");

  const ideal = useMemo(() => {
    const v1 = parseFloat(s1)||0, v2 = parseFloat(s2)||0, v3 = parseFloat(s3)||0;
    if (!v1||!v2||!v3) return null;
    const total = v1 + v2 + v3;
    const m = Math.floor(total/60);
    const s = (total%60).toFixed(3).padStart(6,"0");
    return `${m}:${s}`;
  }, [s1,s2,s3]);

  return (
    <div style={{ maxWidth:440 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.lap.title")}</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12, marginBottom:20 }}>
        {[[t("lab.lap.sector", {n:1}), s1, setS1], [t("lab.lap.sector", {n:2}), s2, setS2], [t("lab.lap.sector", {n:3}), s3, setS3]].map(([lbl,val,set])=>(
          <div key={lbl}>
            <div className="ms-label" style={{ marginBottom:6, fontSize:9, color:"var(--c-purple)" }}>{lbl}</div>
            <div style={{ border:"1px solid var(--c-purple)", background:"var(--c-surface3)" }}>
              <input value={val} onChange={e=>set(e.target.value)} type="number" step="0.001"
                style={{ width:"100%", background:"transparent", border:"none", outline:"none",
                  padding:"10px 12px", color:"var(--c-text)", fontSize:15,
                  fontFamily:"var(--font-mono)" }} />
            </div>
          </div>
        ))}
      </div>
      {ideal && (
        <div style={{ border:"1px solid var(--c-purple)", padding:"20px 24px", background:"rgba(168,85,247,.06)",
          display:"flex", alignItems:"center", gap:16 }}>
          <Icon name="live" size={20} style={{ color:"var(--c-purple)" }} />
          <div>
            <div className="ms-label" style={{ fontSize:8, color:"var(--c-purple)", marginBottom:4 }}>{t("lab.lap.idealLap")}</div>
            <div className="ms-mono" style={{ fontSize:28, fontWeight:700, color:"var(--c-purple)" }}>{ideal}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Predicciones y Picks (migrado de App.jsx legacy) ──────────────────────────
// Elige podio (1º/2º/3º) para próximas carreras, guardado en localStorage.
const PRED_RACES = UPCOMING_RACES.filter(r => KEY[normRaceSeries(r.series)]).slice(0, 10);

function PredictionsPanel({ t }) {
  const [raceIdx, setRaceIdx] = useState(0);
  const [picks, setPicks]     = useState({ p1:"", p2:"", p3:"" });
  const [saved, setSaved]     = useState({});
  const [status, setStatus]   = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("motorsphere_predictions");
      if (raw) setSaved(JSON.parse(raw));
    } catch { /* localStorage no disponible — se ignora */ }
  }, []);

  const race = PRED_RACES[raceIdx];
  const sd = race ? STANDINGS_DATA[KEY[normRaceSeries(race.series)]] : null;
  const drivers = sd?.drivers?.map(d => d.name) || [];
  const storageKey = race ? `pred_${race.key}_${race.ts}` : null;
  const thisPick = storageKey ? saved[storageKey] : null;
  const isLocked = !!thisPick;

  const handleSave = () => {
    if (!picks.p1 || !picks.p2 || !picks.p3) { setStatus(t("lab.pred.errChoose3")); return; }
    if (picks.p1===picks.p2 || picks.p1===picks.p3 || picks.p2===picks.p3) {
      setStatus(t("lab.pred.errDistinct")); return;
    }
    const newEntry = { ...picks, race: race.name, series: race.series, ts: race.ts, savedAt: Date.now() };
    const newSaved = { ...saved, [storageKey]: newEntry };
    try {
      localStorage.setItem("motorsphere_predictions", JSON.stringify(newSaved));
      setSaved(newSaved); setStatus(t("lab.pred.savedMsg")); setPicks({ p1:"", p2:"", p3:"" });
    } catch { setStatus(t("lab.pred.errSaving")); }
  };

  const pastPicks = Object.values(saved).sort((a,b) => b.savedAt - a.savedAt);

  if (!PRED_RACES.length) return (
    <div style={{ padding:"40px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>
      {t("lab.pred.noRaces")}
    </div>
  );

  return (
    <div style={{ maxWidth:680 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.pred.chooseHeader")}</div>

      {/* Selector de carrera */}
      <div style={{ display:"flex", gap:6, marginBottom:16, overflowX:"auto", paddingBottom:4 }}>
        {PRED_RACES.map((r, i) => {
          const ac = STANDINGS_DATA[KEY[normRaceSeries(r.series)]]?.accent || "var(--c-textDim)";
          const active = raceIdx === i;
          const hasPick = !!saved[`pred_${r.key}_${r.ts}`];
          return (
            <button key={r.key+i} onClick={() => { setRaceIdx(i); setStatus(""); }}
              style={{ padding:"5px 12px", flexShrink:0, cursor:"pointer", whiteSpace:"nowrap", fontSize:11,
                fontWeight: active?700:500, border:`1px solid ${active?ac:"var(--c-line)"}`,
                background: active?"var(--c-surface3)":"var(--c-surface2)",
                color: active?"var(--c-text)":"var(--c-textDim)", position:"relative" }}>
              {r.emoji} {r.series}
              {hasPick && <span style={{ position:"absolute", top:-4, right:-4, width:8, height:8, background:"var(--c-green)" }} />}
            </button>
          );
        })}
      </div>

      {race && sd && (
        <div style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)", padding:"12px 14px", marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:700 }}>{race.emoji} {race.name}</div>
          <div style={{ fontSize:11, color:"var(--c-textDim)" }}>{race.circuit}</div>
        </div>
      )}

      {isLocked ? (
        <div style={{ border:"1px solid var(--c-green)", background:"rgba(52,211,153,.08)", padding:16 }}>
          <div className="ms-label" style={{ fontSize:9, color:"var(--c-green)", marginBottom:10 }}>
            {t("lab.pred.savedFor", { race:thisPick.race })}
          </div>
          {["p1","p2","p3"].map((p,i) => (
            <div key={p} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
              <span className="ms-mono" style={{ fontSize:13, fontWeight:700, color: podium[i+1] || "var(--c-gold)" }}>{t(`lab.pred.pos${i+1}`)}</span>
              <span style={{ fontSize:13, fontWeight:700 }}>{thisPick[p]}</span>
            </div>
          ))}
        </div>
      ) : (
        sd && drivers.length > 0 && (
          <div>
            {["p1","p2","p3"].map((p,i) => (
              <div key={p} style={{ marginBottom:10 }}>
                <div className="ms-label" style={{ fontSize:9, marginBottom:5 }}>{t(`lab.pred.place${i+1}`)}</div>
                <select value={picks[p]} onChange={e => setPicks(prev => ({ ...prev, [p]: e.target.value }))}
                  style={{ width:"100%", padding:"9px 12px", background:"var(--c-surface2)",
                    border:`1px solid ${picks[p] ? sd.accent : "var(--c-line)"}`,
                    color: picks[p] ? "var(--c-text)" : "var(--c-textMuted)", fontSize:12, cursor:"pointer" }}>
                  <option value="">{t("lab.pred.choosePilot")}</option>
                  {drivers.map(d => (
                    <option key={d} value={d} disabled={Object.values(picks).filter((_,j)=>["p1","p2","p3"][j]!==p).includes(d)}>{d}</option>
                  ))}
                </select>
              </div>
            ))}
            <button onClick={handleSave} style={{ width:"100%", padding:"11px", border:"none", cursor:"pointer",
              fontSize:13, fontWeight:700, marginTop:6, background:"var(--c-goldSurface)", color:"var(--c-onGold)" }}>
              {t("lab.pred.saveBtn")}
            </button>
            {status && <div style={{ textAlign:"center", fontSize:11, color:"var(--c-textDim)", marginTop:8 }}>{status}</div>}
          </div>
        )
      )}

      {pastPicks.length > 0 && (
        <div style={{ marginTop:24 }}>
          <div className="ms-label" style={{ marginBottom:10 }}>{t("lab.pred.history")}</div>
          {/* Era de pago y pasa a ser abierto (decisión del 24/10/2026):
              nadie paga por ver sus propias predicciones guardadas, y
              cerrarlo solo quitaba una razón para volver a la app. */}
          {pastPicks.map((pk,i) => (
            <div key={i} style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)", padding:"10px 14px", marginBottom:6 }}>
              <div style={{ fontSize:11, fontWeight:700, marginBottom:4 }}>{pk.series} · {pk.race}</div>
              <div style={{ display:"flex", gap:14 }}>
                {["p1","p2","p3"].map((p,j) => (
                  <div key={p} style={{ display:"flex", alignItems:"center", gap:5 }}>
                    <span className="ms-mono" style={{ fontSize:10, color:"var(--c-textMuted)" }}>{t(`lab.pred.pos${j+1}`)}</span>
                    <span style={{ fontSize:11, color:"var(--c-textDim)" }}>{pk[p]}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Estadísticas cruzadas entre series (migrado de App.jsx legacy) ────────────
// Solo se portan los bloques computados a partir de datos reales (STANDINGS_DATA):
// naciones, victorias por marca y pilotos multi-disciplina. Se descarta la lista
// de "récords destacados" del original por ser texto editorial no verificable.
function CrossSeriesStats({ t, lang }) {
  const allDrivers = useMemo(() => Object.values(STANDINGS_DATA).flatMap(s =>
    (s.drivers||[]).map(d => ({ flag:d.flag, name:d.name }))
  ), []);

  const topNations = useMemo(() => {
    const byFlag = {};
    allDrivers.forEach(d => { byFlag[d.flag] = (byFlag[d.flag]||0)+1; });
    return Object.entries(byFlag).sort((a,b)=>b[1]-a[1]).slice(0,12);
  }, [allDrivers]);

  const { topMfg, maxMfgW } = useMemo(() => {
    const mfgWins = {};
    Object.values(STANDINGS_DATA).forEach(s => {
      (s.teams||[]).forEach(t => { if (t.wins>0) mfgWins[t.name] = (mfgWins[t.name]||0)+t.wins; });
    });
    const topMfg = Object.entries(mfgWins).sort((a,b)=>b[1]-a[1]).slice(0,8);
    return { topMfg, maxMfgW: topMfg[0]?.[1]||1 };
  }, []);

  const multiDiscipline = useMemo(() => {
    const driverSeries = {};
    Object.entries(STANDINGS_DATA).forEach(([,s]) => {
      (s.drivers||[]).forEach(d => {
        if (!driverSeries[d.name]) driverSeries[d.name] = [];
        driverSeries[d.name].push(s.name);
      });
    });
    return Object.entries(driverSeries).filter(([,arr])=>arr.length>1).sort((a,b)=>b[1].length-a[1].length).slice(0,8);
  }, []);

  const maxNat = topNations[0]?.[1] || 1;
  const totalSeries = Object.keys(STANDINGS_DATA).length;

  return (
    <div style={{ maxWidth:680 }}>
      <div className="ms-label" style={{ marginBottom:18 }}>{t("lab.stats.header", { n:totalSeries, year:2026 })}</div>

      <div style={{ marginBottom:24 }}>
        <div className="ms-label" style={{ marginBottom:10 }}>{t("lab.stats.byCountry")}</div>
        {topNations.map(([flag,count]) => (
          <div key={flag} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
            <span style={{ minWidth:24, display:"inline-flex" }}><Flag emoji={flag} size={16} /></span>
            <span className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)", minWidth:100 }}>{countryNameFromFlag(flag, lang)}</span>
            <div style={{ flex:1, background:"var(--c-line)", height:6, overflow:"hidden" }}>
              <div style={{ width:`${(count/maxNat)*100}%`, height:"100%", background:"var(--c-red)" }} />
            </div>
            <span className="ms-mono" style={{ fontSize:12, fontWeight:700, minWidth:24, textAlign:"right" }}>{count}</span>
          </div>
        ))}
      </div>

      <div style={{ marginBottom:24 }}>
        <div className="ms-label" style={{ marginBottom:10 }}>{t("lab.stats.byManufacturer", { year:2026 })}</div>
        {topMfg.map(([name,wins]) => (
          <div key={name} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
            <span className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)", minWidth:100 }}>{name}</span>
            <div style={{ flex:1, background:"var(--c-line)", height:8, overflow:"hidden" }}>
              <div style={{ width:`${(wins/maxMfgW)*100}%`, height:"100%", background:"var(--c-gold)" }} />
            </div>
            <span className="ms-mono" style={{ fontSize:12, fontWeight:800, color:"var(--c-gold)", minWidth:24, textAlign:"right" }}>{wins}</span>
          </div>
        ))}
      </div>

      {multiDiscipline.length > 0 && (
        <div>
          <div className="ms-label" style={{ marginBottom:10 }}>{t("lab.stats.multiDiscipline", { year:2026 })}</div>
          {multiDiscipline.map(([name,seriesArr]) => (
            <div key={name} style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)",
              padding:"9px 14px", marginBottom:6, display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div className="ms-truncate" style={{ fontSize:12, fontWeight:700 }}>{name}</div>
                <div className="ms-truncate" style={{ fontSize:10, color:"var(--c-textMuted)" }}>{seriesArr.join(" · ")}</div>
              </div>
              <div className="ms-mono" style={{ fontSize:18, fontWeight:900, color:"var(--c-purple)" }}>{seriesArr.length}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
