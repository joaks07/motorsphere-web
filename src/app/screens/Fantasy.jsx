// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla Fantasy — gestión de equipo y puntuación
//  Arriba se elige la partida: una liga o el juego individual. Las pestañas
//  de debajo son las de esa partida: F1 de temporada aquí y fin de semana en
//  FantasyWeekend.jsx; las de liga, en FantasyLeagues.jsx.
//  Motor y reglas en data/fantasy.js; persistencia en useFantasyTeam.js.
//  Esta pantalla solo pinta: no calcula puntos ni valida por su cuenta.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import Icon from "../icons.jsx";
import DrawerShell, { DrawerHeader } from "../components/DrawerShell.jsx";
import { useFantasyTeam } from "../useFantasyTeam.js";
import { BarraPartida, BarraLiga, Pestanas, usePestanasDeLiga, PARTIDAS_SOLO } from "./FantasyLeagues.jsx";
import { useLeagues } from "../useLeagues.js";
import FantasyWeekend from "./FantasyWeekend.jsx";
import FantasyMercado from "./FantasyMercado.jsx";
import {
  FANTASY_RULES, FANTASY_SCORING, FANTASY_PRECIOS, REGLAS_INACTIVAS,
  PLAZAS_PILOTO, PLAZAS_ESCUDERIA,
} from "../../data/fantasy.js";
import { useI18n } from "../../i18n/contexto.js";

const ETIQUETA_PLAZA = { libre:"free", "media parrilla":"mid", cantera:"rookie", presupuesto:"budget" };

/** Formato numérico del idioma activo: en español 4,1 y en inglés 4.1. */
function useFmt() {
  const { t } = useI18n();
  const locale = t("common.locale");
  return useMemo(() => ({
    cr:  (n) => new Intl.NumberFormat(locale, { minimumFractionDigits:1, maximumFractionDigits:1 }).format(n),
    pts: (n) => new Intl.NumberFormat(locale, { maximumFractionDigits:1 }).format(n),
    fecha: (ts) => new Date(ts).toLocaleString(locale, { weekday:"short", day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }),
  }), [locale]);
}

/** Flecha de precio respecto a la jornada anterior. */
function Tendencia({ asset }) {
  const { cr } = useFmt();
  const d = Math.round((asset.precio - asset.precioAnterior) * 10) / 10;
  if (!d) return null;
  return (
    <span className="ms-mono" style={{ fontSize:9.5, color: d > 0 ? "var(--c-green)" : "var(--c-red)" }}>
      {d > 0 ? "▲" : "▼"}{cr(Math.abs(d))}
    </span>
  );
}

/** Aviso de quien no está inscrito en la próxima carrera. */
function NoCorre({ t }) {
  return (
    <span className="ms-label" style={{ fontSize:8, padding:"1px 5px", color:"var(--c-red)",
      border:"1px solid var(--c-red)" }}>{t("fantasy.notRacing")}</span>
  );
}

// ── Barra de presupuesto ────────────────────────────────────────────────────
function Presupuesto({ validacion, t }) {
  const { cr } = useFmt();
  const pct = Math.min(100, (validacion.gastado / FANTASY_RULES.presupuesto) * 100);
  const excedido = validacion.restante < 0;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", gap:12 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.budget")}</span>
        <span className="ms-mono" style={{ fontSize:13 }}>
          <strong style={{ color: excedido ? "var(--c-red)" : "var(--c-text)" }}>{cr(validacion.gastado)}</strong>
          <span style={{ color:"var(--c-textMuted)" }}> / {cr(FANTASY_RULES.presupuesto)} {t("fantasy.credits")}</span>
        </span>
      </div>
      <div style={{ height:6, background:"var(--c-surface3)", overflow:"hidden" }}>
        <div style={{ width:`${pct}%`, height:"100%", transition:"width .2s ease",
          background: excedido ? "var(--c-red)" : "var(--c-gold)" }} />
      </div>
      <div className="ms-mono" style={{ fontSize:11, color: excedido ? "var(--c-red)" : "var(--c-textDim)" }}>
        {t("fantasy.remaining")}: {cr(validacion.restante)} {t("fantasy.credits")}
      </div>
    </div>
  );
}

// ── Hueco de la parrilla ────────────────────────────────────────────────────
function Slot({ plaza, asset, esCapitan, onPick, onRemove, onCaptain, bloqueado, t }) {
  const { cr } = useFmt();
  const etiqueta = t(`fantasy.slot.${ETIQUETA_PLAZA[plaza.etiqueta]}`);
  return (
    <div style={{ border:"1px solid var(--c-line)", background:"var(--c-surface2)",
      borderLeft:`3px solid ${asset ? asset.color : "var(--c-line)"}`, display:"flex",
      flexDirection:"column", minHeight:96 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8,
        padding:"6px 10px", borderBottom:"1px solid var(--c-lineSoft)" }}>
        <span className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{etiqueta}</span>
        {plaza.max != null && (
          <span className="ms-mono" style={{ fontSize:9.5, color:"var(--c-textMuted)" }}>
            {t("fantasy.slot.maxPrice", { max: cr(plaza.max) })}
          </span>
        )}
      </div>

      {asset ? (
        <div style={{ flex:1, display:"flex", flexDirection:"column", padding:"9px 10px", gap:6 }}>
          <div style={{ display:"flex", alignItems:"center", gap:7 }}>
            <span style={{ fontSize:14 }}>{asset.bandera}</span>
            <span className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{asset.nombre}</span>
            {esCapitan && (
              <span className="ms-label" title={t("fantasy.captain")}
                style={{ marginLeft:"auto", fontSize:8, color:"var(--c-onGold)", background:"var(--c-goldSurface)", padding:"1px 5px" }}>
                ×2
              </span>
            )}
          </div>
          <div className="ms-truncate" style={{ fontSize:11, color:"var(--c-textDim)" }}>{asset.equipo}</div>
          {!asset.corre && <div><NoCorre t={t} /></div>}
          <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:"auto" }}>
            <span className="ms-mono" style={{ fontSize:12, fontWeight:700 }}>{cr(asset.precio)}</span>
            <Tendencia asset={asset} />
            {!bloqueado && <div style={{ marginLeft:"auto", display:"flex", gap:4 }}>
              {plaza.tipo === "driver" && !esCapitan && (
                <button onClick={onCaptain} title={t("fantasy.setCaptain")} aria-label={t("fantasy.setCaptain")}
                  style={btnMini}>C</button>
              )}
              <button onClick={onPick} aria-label={t("fantasy.pick")} style={btnMini}>
                <Icon name="chevronD" size={11} />
              </button>
              <button onClick={onRemove} aria-label={t("fantasy.remove")} style={btnMini}>
                <Icon name="close" size={11} />
              </button>
            </div>}
          </div>
        </div>
      ) : (
        <button onClick={onPick} disabled={bloqueado} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center",
          justifyContent:"center", gap:6, background:"transparent", border:"none", cursor:"pointer",
          color:"var(--c-textDim)", padding:12 }}>
          <Icon name="user" size={17} />
          <span style={{ fontSize:11.5 }}>{t("fantasy.pick")}</span>
        </button>
      )}
    </div>
  );
}
const btnMini = {
  display:"flex", alignItems:"center", justifyContent:"center", width:22, height:22,
  background:"var(--c-surface3)", border:"1px solid var(--c-line)", cursor:"pointer",
  color:"var(--c-textDim)", fontSize:10, fontWeight:700, fontFamily:"var(--font-mono)",
};

// ── Selector de activo ──────────────────────────────────────────────────────
function PickerSheet({ plaza, assets, lineup, validacion, onSelect, onClose, t }) {
  const { cr, pts } = useFmt();
  const [soloAsequibles, setSoloAsequibles] = useState(true);
  const pool = plaza.tipo === "driver" ? assets.drivers : assets.constructors;
  const ocupados = new Set(FANTASY_RULES.plazas.map(p => lineup[p.id]).filter(Boolean));
  const actual = lineup[plaza.id];

  // Presupuesto que quedaría si se libera la plaza que se está editando.
  const liberado = actual ? (assets.porId.get(actual)?.precio ?? 0) : 0;
  const disponible = validacion.restante + liberado;

  const pilotosPorEquipo = {};
  for (const id of PLAZAS_PILOTO.map(p => lineup[p]).filter(Boolean)) {
    if (id === actual) continue;
    const a = assets.porId.get(id);
    if (a) pilotosPorEquipo[a.equipo] = (pilotosPorEquipo[a.equipo] || 0) + 1;
  }

  const opciones = useMemo(() => pool
    .filter(a => plaza.max == null || a.precio <= plaza.max)
    .map(a => {
      const yaEsta = ocupados.has(a.id) && a.id !== actual;
      const cupoLleno = a.tipo === "driver" &&
        (pilotosPorEquipo[a.equipo] || 0) >= FANTASY_RULES.maxPorEscuderia;
      const caro = a.precio > disponible;
      return { ...a, yaEsta, cupoLleno, caro, noCorre: !a.corre };
    })
    // Quien no corre la próxima carrera no se puede fichar: ni se ofrece.
    .filter(o => !o.noCorre)
    .filter(o => !soloAsequibles || (!o.caro && !o.yaEsta && !o.cupoLleno))
    .sort((a, b) => b.forma / b.precio - a.forma / a.precio || b.forma - a.forma),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pool, plaza.max, soloAsequibles, disponible, actual]);

  return (
    <DrawerShell ariaLabel={t("fantasy.picker.title", { slot: plaza.id })} onClose={onClose}>
      <DrawerHeader icon={plaza.tipo === "driver" ? "👤" : "🏭"} iconBg="var(--c-surface3)" onClose={onClose}>
        <div className="ms-label" style={{ color:"var(--c-gold)" }}>
          {t(`fantasy.slot.${ETIQUETA_PLAZA[plaza.etiqueta]}`)}
        </div>
        <div style={{ fontSize:15, fontWeight:700 }}>
          {plaza.tipo === "driver" ? t("fantasy.drivers") : t("fantasy.constructors")}
        </div>
      </DrawerHeader>

      <div style={{ padding:"12px 20px", borderBottom:"1px solid var(--c-line)",
        display:"flex", alignItems:"center", justifyContent:"space-between", gap:10 }}>
        <span className="ms-mono" style={{ fontSize:11.5, color:"var(--c-textDim)" }}>
          {cr(disponible)} {t("fantasy.credits")}
        </span>
        <label style={{ display:"flex", alignItems:"center", gap:7, fontSize:12, cursor:"pointer" }}>
          <input type="checkbox" checked={soloAsequibles} onChange={e => setSoloAsequibles(e.target.checked)} />
          {t("fantasy.picker.affordable")}
        </label>
      </div>

      <div style={{ overflowY:"auto", padding:"8px 0" }}>
        {!opciones.length && (
          <p style={{ padding:"22px 20px", fontSize:13, color:"var(--c-textDim)", textAlign:"center" }}>
            {t("fantasy.picker.noOptions")}
          </p>
        )}
        {opciones.map(o => {
          const bloqueado = o.yaEsta || o.cupoLleno || o.caro;
          return (
            <button key={o.id} disabled={bloqueado} onClick={() => onSelect(o.id)}
              style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"10px 20px",
                background: o.id === actual ? "var(--c-surface3)" : "transparent",
                border:"none", borderLeft:`3px solid ${bloqueado ? "transparent" : o.color}`,
                cursor: bloqueado ? "not-allowed" : "pointer", opacity: bloqueado ? .4 : 1,
                color:"var(--c-text)", textAlign:"left" }}>
              <span style={{ fontSize:15 }}>{o.bandera}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <div className="ms-truncate" style={{ fontSize:13, fontWeight:600 }}>{o.nombre}</div>
                <div className="ms-truncate" style={{ fontSize:10.5, color:"var(--c-textDim)" }}>
                  {o.tipo === "driver" ? o.equipo : t("fantasy.constructors")}
                  {o.cupoLleno && ` · ${t("fantasy.picker.teamFull")}`}
                  {o.yaEsta && ` · ${t("fantasy.picker.alreadyIn")}`}
                </div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div className="ms-mono" style={{ fontSize:12.5, fontWeight:700,
                  color: o.caro ? "var(--c-red)" : "var(--c-text)" }}>{cr(o.precio)}</div>
                <div className="ms-mono" style={{ fontSize:10, color:"var(--c-gold)" }}>
                  {t("fantasy.market.form")} {pts(o.forma)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </DrawerShell>
  );
}

// ── Pestaña: mi equipo ──────────────────────────────────────────────────────
function TeamTab({ fantasy, t }) {
  const { assets, lineup, validacion, asignar, quitar, setCapitan, vaciar, rellenar, sync, errorSync,
          jornada, cerrada, cambios } = fantasy;
  const [editando, setEditando] = useState(null);
  const { fecha } = useFmt();

  const fila = (ids) => (
    <div style={{ display:"grid", gap:10,
      gridTemplateColumns:`repeat(auto-fit,minmax(168px,1fr))` }}>
      {ids.map(id => {
        const plaza = FANTASY_RULES.plazas.find(p => p.id === id);
        const asset = lineup[id] ? assets.porId.get(lineup[id]) : null;
        return (
          <Slot key={id} plaza={plaza} asset={asset} t={t} bloqueado={cerrada}
            esCapitan={!!asset && lineup.capitan === asset.id}
            onPick={() => setEditando(plaza)}
            onRemove={() => quitar(id)}
            onCaptain={() => asset && setCapitan(asset.id)} />
        );
      })}
    </div>
  );

  return (
    <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:20 }}>
      <div style={{ borderLeft:"3px solid var(--c-gold)", padding:"8px 12px", background:"var(--c-surface2)",
        display:"flex", flexWrap:"wrap", gap:"4px 18px", alignItems:"baseline" }}>
        {cerrada ? (
          <span style={{ fontSize:13 }}>{t("fantasy.round.over")}</span>
        ) : (
          <>
            <strong style={{ fontSize:13.5 }}>{t("fantasy.round.open", { n: jornada.ronda, gp: jornada.gp })}</strong>
            <span className="ms-mono" style={{ fontSize:11.5, color:"var(--c-textDim)" }}>
              {t("fantasy.round.closes", { fecha: fecha(jornada.cierre) })}
            </span>
            <span style={{ fontSize:11.5, color: cambios.coste ? "var(--c-red)" : "var(--c-textDim)" }}>
              {cambios.primera
                ? t("fantasy.transfers.first")
                : t("fantasy.transfers.count", { n: cambios.cambios, gratis: cambios.gratis })
                  + (cambios.coste ? " · " + t("fantasy.transfers.cost", { pts: cambios.coste }) : "")}
            </span>
          </>
        )}
      </div>
      <div style={{ display:"grid", gap:16, gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",
        alignItems:"start" }}>
        <Presupuesto validacion={validacion} t={t} />
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.status")}</span>
          <div style={{ fontSize:13, fontWeight:600, color: validacion.ok ? "var(--c-green)" : "var(--c-textDim)" }}>
            {validacion.ok ? t("fantasy.valid") : t("fantasy.invalid")}
          </div>
          {!!validacion.errores.length && (
            <ul style={{ margin:0, paddingLeft:16, fontSize:11.5, color:"var(--c-textDim)" }}>
              {validacion.errores.slice(0, 4).map((e, i) => (
                <li key={i}>{e.plaza ? `${e.plaza}: ` : ""}{e.msg}</li>
              ))}
            </ul>
          )}
        </div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
          <button onClick={rellenar} disabled={cerrada} title={t("fantasy.autofillHelp")} style={btnAccion}>{t("fantasy.autofill")}</button>
          <button onClick={vaciar} disabled={cerrada} style={btnAccion}>{t("fantasy.reset")}</button>
          {/* Solo se dice algo cuando hay cuenta: sin ella el aviso sobra,
              porque guardar en el propio navegador es el funcionamiento normal. */}
          {sync !== "local" && (
            <span className="ms-mono" title={t("fantasy.sync.help")}
              style={{ fontSize:10.5, marginLeft:"auto",
                color: sync === "error" ? "var(--c-red)" : "var(--c-textDim)" }}>
              {t(`fantasy.sync.${sync}`)}{sync === "error" && errorSync ? ` · ${t(`fantasy.syncError.${errorSync}`)}` : ""}
            </span>
          )}
        </div>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.drivers")}</span>
        {fila(PLAZAS_PILOTO)}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.constructors")}</span>
        {fila(PLAZAS_ESCUDERIA)}
      </div>

      <p style={{ margin:0, fontSize:11, color:"var(--c-textMuted)", lineHeight:1.6 }}>
        {t("fantasy.round.note")}{sync === "local" ? " · " + t("fantasy.saved") : ""} · {t("fantasy.disclaimer")}
      </p>

      {editando && (
        <PickerSheet plaza={editando} assets={assets} lineup={lineup} validacion={validacion} t={t}
          onSelect={(id) => { asignar(editando.id, id); setEditando(null); }}
          onClose={() => setEditando(null)} />
      )}
    </div>
  );
}
const btnAccion = {
  padding:"7px 13px", fontSize:12, fontWeight:600, background:"var(--c-surface2)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

// ── Pestaña: mercado ────────────────────────────────────────────────────────
function MarketTab({ assets, t }) {
  const { cr, pts } = useFmt();
  const [orden, setOrden] = useState("valor");
  const filas = (pool) => [...pool]
    .map(a => ({ ...a, valor: a.precio ? Math.round((a.forma / a.precio) * 10) / 10 : 0 }))
    .sort((a, b) => orden === "valor" ? b.valor - a.valor : b.precio - a.precio);

  const tabla = (titulo, pool) => (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{titulo}</span>
      <div style={{ border:"1px solid var(--c-line)", overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", minWidth:440 }}>
          <thead>
            <tr>
              {[t("fantasy.market.asset"), t("fantasy.market.price"), t("fantasy.market.form"), t("fantasy.market.season"), t("fantasy.market.value")]
                .map((h, i) => (
                <th key={h} className="ms-label" style={{ textAlign: i ? "right" : "left", padding:"7px 11px",
                  fontSize:8.5, color:"var(--c-textDim)", background:"var(--c-surface2)",
                  borderBottom:"1px solid var(--c-line)", whiteSpace:"nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas(pool).map(a => (
              <tr key={a.id} style={{ borderBottom:"1px solid var(--c-lineSoft)", opacity: a.corre ? 1 : .55 }}>
                <td style={{ padding:"7px 11px" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                    <span style={{ width:3, height:16, background:a.color, flexShrink:0 }} />
                    <span style={{ fontSize:13 }}>{a.bandera}</span>
                    <span className="ms-truncate" style={{ fontSize:12.5 }}>{a.nombre}</span>
                    {!a.corre && <NoCorre t={t} />}
                  </div>
                </td>
                <td className="ms-mono" style={tdNum}>
                  <span style={{ display:"inline-flex", gap:5, alignItems:"baseline" }}>
                    <Tendencia asset={a} />{cr(a.precio)}
                  </span>
                </td>
                <td className="ms-mono" style={{ ...tdNum, color:"var(--c-gold)" }}>{pts(a.forma)}</td>
                <td className="ms-mono" style={tdNum}>{pts(a.puntosTemporada)}</td>
                <td className="ms-mono" style={tdNum}>{pts(a.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:20 }}>
      <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.market.sort")}</span>
        {[["valor", t("fantasy.market.value")], ["precio", t("fantasy.market.price")]].map(([k, lbl]) => (
          <button key={k} onClick={() => setOrden(k)} aria-pressed={orden === k}
            style={{ ...btnAccion, fontSize:11.5,
              background: orden === k ? "var(--c-surface3)" : "var(--c-surface2)",
              borderColor: orden === k ? "var(--c-gold)" : "var(--c-line)" }}>{lbl}</button>
        ))}
      </div>
      <p style={{ margin:0, fontSize:11, color:"var(--c-textMuted)", lineHeight:1.6, maxWidth:"70ch" }}>
        {t("fantasy.market.note", { n: FANTASY_PRECIOS.ventanaForma })}
      </p>
      {tabla(t("fantasy.drivers"), assets.drivers)}
      {tabla(t("fantasy.constructors"), assets.constructors)}
    </div>
  );
}
const tdNum = { padding:"7px 11px", textAlign:"right", fontSize:12, whiteSpace:"nowrap" };

// ── Pestaña: puntos ─────────────────────────────────────────────────────────
function PointsTab({ fantasy, t }) {
  const { pts: fp } = useFmt();
  const { assets, puntuacion } = fantasy;

  if (!puntuacion.porJornada.length) {
    return (
      <div style={{ padding:"48px 24px", textAlign:"center", color:"var(--c-textDim)", fontSize:14,
        maxWidth:"52ch", margin:"0 auto", lineHeight:1.6 }}>
        {t("fantasy.points.noRounds")}
      </div>
    );
  }

  const maxRonda = Math.max(...puntuacion.porJornada.map(r => Math.abs(r.total)), 1);
  const ultima = puntuacion.porJornada.at(-1).lineup;

  return (
    <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:22 }}>
      <div>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.points.total")}</span>
        <div className="ms-mono" style={{ fontSize:38, fontWeight:700, color:"var(--c-gold)", lineHeight:1.1 }}>
          {fp(puntuacion.total)}
        </div>
        <div style={{ fontSize:11.5, color:"var(--c-textDim)" }}>
          {t("fantasy.points.played", { n: puntuacion.jugadas })}
        </div>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.points.byRound")}</span>
        {puntuacion.porJornada.map(r => (
          <div key={r.jornada.key} style={{ display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ width:150, flexShrink:0, fontSize:12, color:"var(--c-textDim)" }} className="ms-truncate">
              {r.jornada.flag} {r.jornada.gp}
            </span>
            {r.pendiente ? (
              <span style={{ flex:1, fontSize:11.5, color:"var(--c-textMuted)" }}>{t("fantasy.points.pending")}</span>
            ) : (
              <div style={{ flex:1, height:14, background:"var(--c-surface3)", minWidth:60 }}>
                <div style={{ width:`${(Math.max(0, r.total) / maxRonda) * 100}%`, height:"100%", background:"var(--c-gold)" }} />
              </div>
            )}
            {!!r.coste && (
              <span className="ms-mono" title={t("fantasy.points.transferCost")}
                style={{ fontSize:10.5, color:"var(--c-red)" }}>{fp(r.coste)}</span>
            )}
            <span className="ms-mono" style={{ width:62, textAlign:"right", fontSize:12.5 }}>
              {r.pendiente ? "—" : fp(r.total)}
            </span>
          </div>
        ))}
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.points.byAsset")}</span>
        {Object.entries(puntuacion.porActivo).sort((a, b) => b[1] - a[1]).map(([id, pts]) => {
          const a = assets.porId.get(id);
          if (!a) return null;
          return (
            <div key={id} style={{ display:"flex", alignItems:"center", gap:10, fontSize:12.5 }}>
              <span style={{ width:3, height:16, background:a.color, flexShrink:0 }} />
              <span className="ms-truncate" style={{ flex:1 }}>
                {a.bandera} {a.nombre}
                {ultima?.capitan === a.id && (
                  <span className="ms-label" style={{ marginLeft:7, fontSize:8,
                    color:"var(--c-onGold)", background:"var(--c-goldSurface)", padding:"1px 5px" }}>×2</span>
                )}
              </span>
              <span className="ms-mono" style={{ fontWeight:700 }}>{fp(pts)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Pestaña: reglas ─────────────────────────────────────────────────────────
function RulesTab({ t }) {
  const { cr } = useFmt();
  const activas = [
    [t("fantasy.rules.position"), "25·18·15·12·10·8·6·4·2·1"],
    [t("fantasy.rules.finish"),   `+${FANTASY_SCORING.clasificado}`],
    [t("fantasy.rules.sprint"),   FANTASY_SCORING.sprint.join("·")],
    [t("fantasy.rules.pole"),     `+${FANTASY_SCORING.pole}`],
    [t("fantasy.rules.fastestLap"), `+${FANTASY_SCORING.vueltaRapida}`],
    [t("fantasy.rules.dnf"),      `${FANTASY_SCORING.abandono}`],
    [t("fantasy.rules.captainX"), `×${FANTASY_SCORING.capitan}`],
    [t("fantasy.rules.consBase"), `×${FANTASY_SCORING.factorEscuderia}`],
    [t("fantasy.rules.bothPts"),  `+${FANTASY_SCORING.ambosPuntuan}`],
    [t("fantasy.rules.dblPodium"),`+${FANTASY_SCORING.doblePodio}`],
    [t("fantasy.rules.consDnf"),  `${FANTASY_SCORING.abandonoEscuderia}`],
  ];

  return (
    <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:22 }}>
      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.rules.roster")}</span>
        <p style={{ margin:0, fontSize:13, color:"var(--c-textDim)", lineHeight:1.65, maxWidth:"62ch" }}>
          {t("fantasy.rules.rosterNote", {
            budget: cr(FANTASY_RULES.presupuesto),
            max: FANTASY_RULES.maxPorEscuderia,
          })}
        </p>
        <div style={{ border:"1px solid var(--c-line)" }}>
          {FANTASY_RULES.plazas.map(p => (
            <div key={p.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px",
              borderBottom:"1px solid var(--c-lineSoft)", fontSize:12.5 }}>
              <span className="ms-mono" style={{ width:30, color:"var(--c-gold)", fontWeight:700 }}>{p.id}</span>
              <span style={{ flex:1 }}>{t(`fantasy.slot.${ETIQUETA_PLAZA[p.etiqueta]}`)}</span>
              <span className="ms-mono" style={{ color:"var(--c-textDim)" }}>
                {p.max == null ? "—" : t("fantasy.slot.maxPrice", { max: cr(p.max) })}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.rules.rounds")}</span>
        <ul style={{ margin:0, paddingLeft:18, fontSize:13, color:"var(--c-textDim)", lineHeight:1.65, maxWidth:"62ch" }}>
          <li>{t("fantasy.rules.roundsNote")}</li>
          <li>{t("fantasy.rules.transfers", { gratis: FANTASY_RULES.cambiosGratis, pen: FANTASY_RULES.penalizacionCambio })}</li>
          <li>{t("fantasy.rules.prices", { n: FANTASY_PRECIOS.ventanaForma, paso: cr(FANTASY_PRECIOS.pasoMax) })}</li>
          <li>{t("fantasy.rules.entries")}</li>
        </ul>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.rules.active")}</span>
        <div style={{ border:"1px solid var(--c-line)" }}>
          {activas.map(([concepto, pts]) => (
            <div key={concepto} style={{ display:"flex", justifyContent:"space-between", gap:10,
              padding:"8px 12px", borderBottom:"1px solid var(--c-lineSoft)", fontSize:12.5 }}>
              <span>{concepto}</span>
              <span className="ms-mono" style={{ fontWeight:700, color:"var(--c-gold)" }}>{pts}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
        <span className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.rules.inactive")}</span>
        <p style={{ margin:0, fontSize:12.5, color:"var(--c-textDim)", lineHeight:1.65, maxWidth:"62ch" }}>
          {t("fantasy.rules.inactiveNote")}
        </p>
        <div style={{ border:"1px dashed var(--c-line)" }}>
          {REGLAS_INACTIVAS.map(r => (
            <div key={r.regla} style={{ display:"flex", justifyContent:"space-between", gap:10,
              padding:"8px 12px", borderBottom:"1px solid var(--c-lineSoft)",
              fontSize:12.5, color:"var(--c-textMuted)" }}>
              <span>{r.regla}</span>
              <span className="ms-mono" style={{ fontSize:11 }}>{t("fantasy.rules.needs", { falta: r.falta })}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Pantalla ────────────────────────────────────────────────────────────────
// Temporada de F1: una sola categoría a lo largo del año.
function FantasySeason({ t, liga, lg, onSalir }) {
  const fantasy = useFantasyTeam();
  const [tab, setTab] = useState("team");
  const deLiga = usePestanasDeLiga({ liga, lg, onSalir, t, tab, setTab });

  const tabs = [
    ["team",   t("fantasy.tabs.team")],
    ["market", t("fantasy.tabs.market")],
    ...(liga ? deLiga.tabs : [["standings", t("fantasy.tabs.points")]]),
    ["rules",  t("fantasy.tabs.rules")],
  ];

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"10px 24px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("fantasy.season", { year: fantasy.assets.anio })}</div>
        <div style={{ marginTop:6 }}><Pestanas tabs={tabs} tab={tab} setTab={setTab} /></div>
      </div>
      <div style={{ flex:1, overflowY:"auto" }}>
        {tab === "team"   && <TeamTab   fantasy={fantasy} t={t} />}
        {tab === "market" && <MarketTab assets={fantasy.assets} t={t} />}
        {deLiga.pinta(<PointsTab fantasy={fantasy} t={t} />)}
        {tab === "rules"  && <RulesTab  t={t} />}
      </div>
    </div>
  );
}

const CLAVE_PARTIDA = "ms_fantasy_partida";
const leerPartida = () => { try { return localStorage.getItem(CLAVE_PARTIDA) || "solo:f1"; } catch { return "solo:f1"; } };

export default function Fantasy() {
  const { t } = useI18n();
  const lg = useLeagues();
  const [sel, setSelEstado] = useState(leerPartida);
  const setSel = (id) => {
    setSelEstado(id);
    try { localStorage.setItem(CLAVE_PARTIDA, id); } catch { /* modo privado */ }
  };

  // La partida elegida: una liga o el juego individual. Si la liga guardada
  // ya no está (se salió, o aún no han bajado las ligas), se juega la
  // individual del mismo tipo sin olvidar la elección.
  const liga = lg.ligas.find(l => l.codigo === sel) || null;
  const partida = liga || PARTIDAS_SOLO.find(p => p.id === sel) || PARTIDAS_SOLO[0];
  const clave = liga ? liga.codigo : partida.id;

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"18px 24px 12px", background:"var(--c-surface)" }}>
        <h1 className="ms-display" style={{ margin:"0 0 12px", fontSize:30, fontWeight:700 }}>{t("nav.fantasy")}</h1>
        <BarraPartida lg={lg} sel={liga || PARTIDAS_SOLO.some(p => p.id === sel) ? sel : "solo:f1"} onSel={setSel} t={t} />
        {liga && <div style={{ marginTop: 10 }}><BarraLiga key={liga.codigo} liga={liga} lg={lg} onSalir={() => setSel("solo:f1")} t={t} /></div>}
      </div>

      <div style={{ flex:1, minHeight:0 }}>
        {partida.formato === "mercado"
          ? <FantasyMercado key={clave} liga={liga} lg={lg} onSalir={() => setSel("solo:f1")} />
          : partida.formato === "f1"
          ? <FantasySeason key={clave} t={t} liga={liga} lg={lg} onSalir={() => setSel("solo:f1")} />
          : <FantasyWeekend key={clave} liga={liga} lg={lg} modalidad={partida.modalidad}
              categorias={partida.categorias} onSalir={() => setSel("solo:f1")} />}
      </div>
    </section>
  );
}
