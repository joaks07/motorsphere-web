// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Liga con mercado
//
//  Cada miembro tiene su plantilla (5 pilotos y 2 escuderías) y su saldo.
//  Empieza con 100 cr, ficha y vende al precio del día, y si un piloto se
//  revaloriza y lo vende, gana la diferencia: puede pasar de 100 cr.
//
//  Ley del mercado: un piloto lo puede tener cualquiera, pero cuantos más lo
//  llevan por encima de lo normal, más cuesta y menos puntúa. El precio lo
//  calcula el servidor con los equipos de la última jornada cerrada; los
//  puntos, data/ligas.js con los de cada jornada.
//
//  TODO lo decide el servidor (supabase/migrations/20261122_mercado.sql): esta
//  pantalla pide y enseña. El equipo de cada jornada tampoco lo manda la app:
//  lo escribe el servidor a partir de la plantilla en cuanto hay cinco
//  pilotos, dos escuderías y capitán.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../../services/supabase.js";
import { useAuth } from "../useAuth.js";
import { useI18n } from "../../i18n/contexto.js";
import { catalogoDeCategorias, findesDeCategorias, buildWeekends } from "../../data/weekendFantasy.js";
import { PLAZAS } from "../../data/ligas.js";
import { Pestanas, usePestanasDeLiga, boton, textoError } from "./FantasyLeagues.jsx";
import { motivo } from "../useLeagues.js";

const redondea = (n) => Math.round(n * 10) / 10;

/**
 * Estado del mercado de una liga y sus operaciones.
 * @param {object} liga  de useLeagues().ligas, con formato "mercado"
 */
export function useMercadoLiga(liga) {
  const { user } = useAuth();
  const [filas, setFilas] = useState([]);
  const [saldo, setSaldo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const fichas = useMemo(() => catalogoDeCategorias(liga.categorias), [liga.categorias]);

  const cargar = useCallback(async () => {
    if (!supabase || !user) return;
    const [m, c] = await Promise.all([
      supabase.rpc("mercado_liga", { p_liga: liga.codigo }),
      supabase.from("cartera").select("saldo").eq("codigo_liga", liga.codigo).eq("id_usuario", user.id).maybeSingle(),
    ]);
    if (m.error) { setError(motivo(m.error)); setCargando(false); return; }
    setFilas((m.data || []).map(r => ({
      ...r,
      precio: Number(r.precio), base: Number(r.base), normal: Number(r.normal),
      precio_compra: r.precio_compra == null ? null : Number(r.precio_compra),
      ficha: fichas.get(r.codigo) || { codigo: r.codigo, tipo: r.tipo === "piloto" ? "driver" : "constructor",
        nombre: r.codigo, categoria: "", color: "var(--c-textMuted)" },
    })));
    setSaldo(c.data ? Number(c.data.saldo) : null);
    setError(null);
    setCargando(false);
  }, [liga.codigo, user?.id, fichas]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar(); }, [cargar]);

  /** Llama a una operación del servidor y vuelve a cargar. Devuelve el error, si lo hay. */
  const operar = useCallback(async (fn, args) => {
    setOcupado(true);
    const { error: e } = await supabase.rpc(fn, { p_liga: liga.codigo, ...args });
    await cargar();
    setOcupado(false);
    return e ? motivo(e) : null;
  }, [liga.codigo, cargar]);

  const mias = filas.filter(r => r.mio);
  return {
    filas, mias, saldo, cargando, error, ocupado, recargar: cargar,
    valor: redondea(mias.reduce((s, r) => s + r.precio, 0)),
    fichar: (codigo) => operar("fichar", { p_codigo: codigo }),
    vender: (codigo) => operar("vender", { p_codigo: codigo }),
    elegirCapitan: (codigo) => operar("elegir_capitan", { p_codigo: codigo }),
  };
}

function useFmt() {
  const { t } = useI18n();
  const locale = t("common.locale");
  return useMemo(() => ({
    cr: (n) => n == null ? "—" : new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n),
    fecha: (ts) => new Date(ts).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
  }), [locale]);
}

function Etiqueta({ ficha }) {
  return <span className="ms-label" style={{ fontSize: 8.5, color: ficha.color }}>{ficha.categoria}</span>;
}

/** «+25 % · lo llevaban 3»: lo que la popularidad sube su precio. */
function Popular({ r, t }) {
  if (!(r.precio > r.base)) return null;
  return (
    <span className="ms-mono" title={t("fantasy.mercado.popularAyuda")} style={{ fontSize: 10, color: "var(--c-red)" }}>
      {t("fantasy.mercado.popular", { pct: Math.round((r.precio / r.base - 1) * 100), n: r.duenos })}
    </span>
  );
}

// ── Mi equipo ───────────────────────────────────────────────────────────────
function MiEquipo({ mk, t, fmt, irAlMercado, aviso, setAviso }) {
  const pilotos = mk.mias.filter(r => r.ficha.tipo === "driver");
  const equipos = mk.mias.filter(r => r.ficha.tipo !== "driver");
  const capitan = mk.mias.find(r => r.mi_capitan);
  const faltan = [];
  if (pilotos.length < PLAZAS.driver) faltan.push(t("fantasy.mercado.faltanPilotos", { n: PLAZAS.driver - pilotos.length }));
  if (equipos.length < PLAZAS.constructor) faltan.push(t("fantasy.mercado.faltanEquipos", { n: PLAZAS.constructor - equipos.length }));
  if (!capitan && pilotos.length) faltan.push(t("fantasy.mercado.faltaCapitan"));
  const hacer = async (p) => { setAviso(null); const e = await p; if (e) setAviso(textoError(e, t)); };

  const fila = (r) => {
    const gana = r.precio_compra == null ? 0 : redondea(r.precio - r.precio_compra);
    return (
      <div key={r.codigo} style={{ border: "1px solid var(--c-line)", borderLeft: `3px solid ${r.ficha.color}`, padding: "9px 12px",
        display: "flex", flexDirection: "column", gap: 7 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 14 }}>{r.ficha.bandera}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ms-truncate" style={{ fontSize: 13, fontWeight: 700 }}>
              {r.ficha.nombre}
              {r.mi_capitan && <span className="ms-label" style={{ marginLeft: 6, fontSize: 8, padding: "1px 5px",
                color: "var(--c-onGold)", background: "var(--c-goldSurface)" }}>C ×2</span>}
            </div>
            <div className="ms-truncate" style={{ fontSize: 10.5, color: "var(--c-textDim)" }}>
              <Etiqueta ficha={r.ficha} />{r.ficha.tipo === "driver" && r.ficha.equipo ? ` · ${r.ficha.equipo}` : ""}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="ms-mono" style={{ fontSize: 13, fontWeight: 700 }}>{fmt.cr(r.precio)}</div>
            <div className="ms-mono" style={{ fontSize: 10, color: gana > 0 ? "var(--c-green)" : gana < 0 ? "var(--c-red)" : "var(--c-textDim)" }}>
              {t("fantasy.mercado.pagaste", { cr: fmt.cr(r.precio_compra) })}{gana ? ` · ${gana > 0 ? "+" : ""}${fmt.cr(gana)}` : ""}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <Popular r={r} t={t} />
          {r.ficha.tipo === "driver" && !r.mi_capitan && (
            <button style={{ ...boton, padding: "4px 9px", fontSize: 11 }} disabled={mk.ocupado}
              onClick={() => hacer(mk.elegirCapitan(r.codigo))}>{t("fantasy.mercado.hacerCapitan")}</button>
          )}
          <button style={{ ...boton, padding: "4px 9px", fontSize: 11, marginLeft: "auto", color: "var(--c-red)" }} disabled={mk.ocupado}
            onClick={() => hacer(mk.vender(r.codigo))}>{t("fantasy.mercado.vender", { cr: fmt.cr(r.precio) })}</button>
        </div>
      </div>
    );
  };

  const hueco = (tipo, i) => (
    <button key={`${tipo}${i}`} onClick={irAlMercado}
      style={{ border: "1px dashed var(--c-line)", padding: "16px 12px", background: "transparent", color: "var(--c-textDim)",
        cursor: "pointer", fontSize: 12.5 }}>+ {t(tipo === "driver" ? "fantasy.mercado.ficharPiloto" : "fantasy.mercado.ficharEquipo")}</button>
  );

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 12.5, color: faltan.length ? "var(--c-textDim)" : "var(--c-green)" }}>
        {faltan.length ? `${t("fantasy.mercado.incompleto")}: ${faltan.join(" · ")}` : t("fantasy.mercado.completo")}
      </div>
      {aviso && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{aviso}</div>}
      <div className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("fantasy.drivers")}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
        {pilotos.map(fila)}
        {Array.from({ length: Math.max(0, PLAZAS.driver - pilotos.length) }, (_, i) => hueco("driver", i))}
      </div>
      <div className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("fantasy.constructors")}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
        {equipos.map(fila)}
        {Array.from({ length: Math.max(0, PLAZAS.constructor - equipos.length) }, (_, i) => hueco("constructor", i))}
      </div>
    </div>
  );
}

// ── Mercado ─────────────────────────────────────────────────────────────────
function Mercado({ mk, t, fmt, aviso, setAviso }) {
  const [tipo, setTipo] = useState("driver");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const delTipo = mk.filas.filter(r => r.ficha.tipo === tipo);
  const cats = [...new Set(delTipo.map(r => r.ficha.categoria))].filter(Boolean).sort();
  const lleno = mk.mias.filter(r => r.ficha.tipo === tipo).length >= PLAZAS[tipo];
  const busca = norm(q.trim());
  const lista = delTipo
    .filter(r => !cat || r.ficha.categoria === cat)
    .filter(r => !busca || norm(r.ficha.nombre).includes(busca) || norm(r.ficha.equipo).includes(busca))
    .sort((a, b) => b.precio - a.precio);
  const hacer = async (p) => { setAviso(null); const e = await p; if (e) setAviso(textoError(e, t)); };
  const chip = (on) => ({ ...boton, padding: "4px 9px", fontSize: 11, whiteSpace: "nowrap", borderColor: on ? "var(--c-gold)" : "var(--c-line)" });

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["driver", t("fantasy.drivers")], ["constructor", t("standings.label.teams")]].map(([id, label]) => (
          <button key={id} onClick={() => { setTipo(id); setCat(""); }} style={chip(tipo === id)}>{label}</button>
        ))}
      </div>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder={t("wk.search")} aria-label={t("wk.search")}
        style={{ padding: "7px 10px", background: "var(--c-surface2)", border: "1px solid var(--c-line)", color: "var(--c-text)", fontSize: 13, maxWidth: 320 }} />
      {cats.length > 1 && (
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
          <button onClick={() => setCat("")} style={chip(cat === "")}>{t("wk.allCats")}</button>
          {cats.map(c => <button key={c} onClick={() => setCat(c)} style={chip(cat === c)}>{c}</button>)}
        </div>
      )}
      <div style={{ fontSize: 11, color: "var(--c-textMuted)", lineHeight: 1.6, maxWidth: "70ch" }}>{t("fantasy.mercado.popularAyuda")}</div>
      {aviso && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{aviso}</div>}
      <div style={{ border: "1px solid var(--c-line)" }}>
        {!lista.length && <div style={{ padding: 18, fontSize: 13, color: "var(--c-textDim)" }}>{t("wk.noMatches")}</div>}
        {lista.map(r => {
          const noLlega = mk.saldo != null && r.precio > mk.saldo;
          return (
            <div key={r.codigo} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px",
              borderBottom: "1px solid var(--c-lineSoft)", borderLeft: `3px solid ${r.ficha.color}`,
              background: r.mio ? "var(--c-surface3)" : "transparent" }}>
              <span style={{ fontSize: 14 }}>{r.ficha.bandera}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ms-truncate" style={{ fontSize: 13, fontWeight: 600 }}>{r.ficha.nombre}</div>
                <div className="ms-truncate" style={{ fontSize: 10.5, color: "var(--c-textDim)" }}>
                  <Etiqueta ficha={r.ficha} />
                  {r.ficha.tipo === "driver" && r.ficha.equipo ? ` · ${r.ficha.equipo}` : ""}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="ms-mono" style={{ fontSize: 12.5, fontWeight: 700 }}>{fmt.cr(r.precio)}</div>
                <Popular r={r} t={t} />
              </div>
              {r.mio ? (
                <span style={{ minWidth: 92, textAlign: "center", fontSize: 11, color: "var(--c-gold)" }}>{t("fantasy.mercado.enTuEquipo")}</span>
              ) : (
                <button disabled={mk.ocupado || lleno || noLlega}
                  title={lleno ? t("fantasy.leagues.error.plantilla_llena") : noLlega ? t("fantasy.leagues.error.saldo_insuficiente") : ""}
                  onClick={() => hacer(mk.fichar(r.codigo))}
                  style={{ ...boton, padding: "5px 10px", fontSize: 11, minWidth: 92, opacity: lleno || noLlega ? .45 : 1, color: "var(--c-gold)" }}>
                  {t("fantasy.mercado.fichar")}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Reglas({ t }) {
  return (
    <div style={{ padding: 24, maxWidth: "70ch" }}>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--c-textDim)", lineHeight: 1.75 }}>
        {["saldo", "vender", "equipo", "ley", "normal", "cierre", "puntos"].map(k => (
          <li key={k}>{t(`fantasy.mercado.regla.${k}`)}</li>
        ))}
      </ul>
    </div>
  );
}

// ── Pantalla ────────────────────────────────────────────────────────────────
export default function FantasyMercado({ liga, lg, onSalir }) {
  const { t } = useI18n();
  const fmt = useFmt();
  const mk = useMercadoLiga(liga);
  const [tab, setTab] = useState("team");
  const [aviso, setAviso] = useState(null);
  const deLiga = usePestanasDeLiga({ liga, lg, onSalir, t, tab, setTab });
  const proximo = useMemo(
    () => findesDeCategorias(buildWeekends(), liga.categorias).find(w => w.cierre > Date.now()) || null,
    [liga.categorias]);

  const tabs = [
    ["team", t("fantasy.tabs.team")],
    ["market", t("fantasy.tabs.market")],
    ...deLiga.tabs,
    ["rules", t("fantasy.tabs.rules")],
  ];
  const cambia = (id) => { setAviso(null); setTab(id); };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "10px 24px 0", borderBottom: "1px solid var(--c-line)", background: "var(--c-surface)" }}>
        <div style={{ display: "flex", gap: 22, flexWrap: "wrap", alignItems: "baseline" }}>
          <div>
            <div className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("fantasy.mercado.saldo")}</div>
            <div className="ms-mono" style={{ fontSize: 18, fontWeight: 700, color: "var(--c-gold)" }}>{fmt.cr(mk.saldo)} cr</div>
          </div>
          <div>
            <div className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("fantasy.mercado.valor")}</div>
            <div className="ms-mono" style={{ fontSize: 18, fontWeight: 700 }}>{fmt.cr(mk.valor)} cr</div>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--c-textDim)" }}>
            {proximo ? t("fantasy.mercado.proximo", { fecha: fmt.fecha(proximo.cierre) }) : t("fantasy.mercado.sinFindes")}
          </div>
        </div>
        <div style={{ marginTop: 8 }}><Pestanas tabs={tabs} tab={tab} setTab={cambia} /></div>
      </div>
      <div style={{ flex: 1, overflowY: "auto" }}>
        {mk.error && <div style={{ padding: "14px 24px 0", fontSize: 12, color: "var(--c-red)" }}>{textoError(mk.error, t)}</div>}
        {tab === "team" && <MiEquipo mk={mk} t={t} fmt={fmt} irAlMercado={() => cambia("market")} aviso={aviso} setAviso={setAviso} />}
        {tab === "market" && <Mercado mk={mk} t={t} fmt={fmt} aviso={aviso} setAviso={setAviso} />}
        {deLiga.pinta(null)}
        {tab === "rules" && <Reglas t={t} />}
      </div>
    </div>
  );
}
