// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Ligas del Fantasy
//
//  La liga manda en la pantalla del Fantasy: arriba se elige la partida (una
//  liga o el juego individual) y las pestañas de debajo son las de esa
//  partida. Aquí viven las piezas de liga:
//   · BarraPartida: elegir partida, crear liga, entrar con código.
//   · BarraLiga: código, miembros y límite, salir o eliminar.
//   · TablaLiga: clasificación con los puntos de cada miembro.
//   · EquiposRivales: el equipo de cada compañero en las jornadas cerradas.
//   · Pestanas y usePestanasDeLiga: lo que comparten las dos formas de juego.
//
//  La clasificación se calcula en el dispositivo (data/ligas.js); el porqué
//  está en useLeagues.js.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo } from "react";
import { categoriasJugables, findesDeCategorias, buildWeekends, temporadaActiva } from "../../data/weekendFantasy.js";
import { useLigaMiembros, ERRORES_LIGA } from "../useLeagues.js";

const campo = {
  padding: "7px 10px", background: "var(--c-surface2)", border: "1px solid var(--c-line)",
  color: "var(--c-text)", fontSize: 13, outline: "none", minWidth: 170,
};
export const boton = {
  padding: "7px 13px", fontSize: 12, fontWeight: 600, background: "var(--c-surface2)",
  border: "1px solid var(--c-line)", color: "var(--c-text)", cursor: "pointer",
};
const celda = { padding: "8px 12px", fontSize: 12, borderBottom: "1px solid var(--c-lineSoft)" };
const etiqueta = { fontSize: 8.5, color: "var(--c-textDim)" };

/** Partidas sin liga: siempre están, con cuenta o sin ella. */
export const PARTIDAS_SOLO = [
  { id: "solo:f1", modalidad: "f1", formato: "f1", categorias: null },
  { id: "solo:global", modalidad: "global", formato: "finde", categorias: null },
];

/** Subtítulo de una liga: qué se juega en ella. */
function queSeJuega(liga, t) {
  const extra = liga.mercado ? ` · ${t("fantasy.mercado.conMercado")}` : "";
  if (!liga.categorias) return t(`fantasy.leagues.mode.${liga.modalidad === "f1" ? "f1" : "global"}`) + extra;
  const nombres = Object.fromEntries(categoriasJugables().map(c => [c.clave, c.corto]));
  const lista = liga.categorias.map(c => nombres[c] || c);
  return (lista.length > 3 ? `${lista.slice(0, 3).join(" · ")} +${lista.length - 3}` : lista.join(" · ")) + extra;
}

function Chip({ on, titulo, sub, onClick }) {
  return (
    <button role="tab" aria-selected={on} onClick={onClick}
      style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2,
        padding: "7px 13px", cursor: "pointer", whiteSpace: "nowrap", textAlign: "left",
        background: on ? "var(--c-surface3)" : "transparent",
        border: "1px solid", borderColor: on ? "var(--c-gold)" : "var(--c-line)",
        color: on ? "var(--c-text)" : "var(--c-textDim)" }}>
      <span style={{ fontSize: 12.5, fontWeight: on ? 700 : 500 }}>{titulo}</span>
      <span style={{ fontSize: 9.5, color: "var(--c-textMuted)" }}>{sub}</span>
    </button>
  );
}

// ── Barra de partida ────────────────────────────────────────────────────────
export function BarraPartida({ lg, sel, onSel, t }) {
  const [panel, setPanel] = useState(null);   // null | "crear" | "entrar"
  const alterna = (p) => setPanel(x => (x === p ? null : p));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "stretch", overflowX: "auto", paddingBottom: 2 }}
        role="tablist" aria-label={t("fantasy.partida.label")}>
        {lg.ligas.map(l => (
          <Chip key={l.codigo} on={sel === l.codigo} titulo={l.nombre} sub={queSeJuega(l, t)} onClick={() => onSel(l.codigo)} />
        ))}
        <Chip on={sel === "solo:f1"} titulo={t("fantasy.partida.soloF1")} sub={t("fantasy.partida.soloSub")} onClick={() => onSel("solo:f1")} />
        <Chip on={sel === "solo:global"} titulo={t("fantasy.partida.soloGlobal")} sub={t("fantasy.partida.soloSub")} onClick={() => onSel("solo:global")} />
        {lg.disponible && (
          <>
            <button onClick={() => alterna("crear")} aria-expanded={panel === "crear"}
              style={{ ...boton, whiteSpace: "nowrap", borderColor: panel === "crear" ? "var(--c-gold)" : "var(--c-line)",
                color: "var(--c-gold)" }}>+ {t("fantasy.partida.crear")}</button>
            <button onClick={() => alterna("entrar")} aria-expanded={panel === "entrar"}
              style={{ ...boton, whiteSpace: "nowrap", borderColor: panel === "entrar" ? "var(--c-gold)" : "var(--c-line)" }}>
              {t("fantasy.partida.entrar")}</button>
          </>
        )}
      </div>
      {!lg.disponible && (
        <div style={{ fontSize: 11.5, color: "var(--c-textDim)" }}>{t("fantasy.partida.sinCuenta")}</div>
      )}
      {panel === "crear" && <PanelCrear lg={lg} t={t} onCerrar={() => setPanel(null)} onHecho={(c) => { setPanel(null); onSel(c); }} />}
      {panel === "entrar" && <PanelEntrar lg={lg} t={t} onCerrar={() => setPanel(null)} onHecho={(c) => { setPanel(null); onSel(c); }} />}
    </div>
  );
}

export const textoError = (error, t) => (ERRORES_LIGA.includes(error) ? t(`fantasy.leagues.error.${error}`) : error);

/** La X de los paneles. */
function Cerrar({ onClick, t }) {
  return (
    <button onClick={onClick} aria-label={t("fantasy.partida.cerrar")} title={t("fantasy.partida.cerrar")}
      style={{ position: "absolute", top: 8, right: 8, width: 28, height: 28, display: "grid", placeItems: "center",
        background: "transparent", border: "1px solid var(--c-line)", color: "var(--c-textDim)", cursor: "pointer", fontSize: 15 }}>
      ×
    </button>
  );
}

function PanelCrear({ lg, t, onHecho, onCerrar }) {
  const [nombre, setNombre] = useState("");
  const [formato, setFormato] = useState("f1");   // f1 | global | elegir
  const [mercado, setMercado] = useState(true);
  const [limite, setLimite] = useState("");
  const [marcadas, setMarcadas] = useState([]);
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const cats = useMemo(() => categoriasJugables(), []);

  const marca = (clave) => setMarcadas(m => (m.includes(clave) ? m.filter(x => x !== clave) : [...m, clave]));
  const sinAuto = formato === "elegir" ? cats.filter(c => marcadas.includes(c.clave) && !c.auto) : [];
  const sinFindes = formato === "elegir" && marcadas.length > 0 &&
    !findesDeCategorias(buildWeekends(), marcadas).some(w => w.cierre > Date.now());
  const max = limite.trim() ? Number(limite) : null;
  const limiteMal = max != null && !(Number.isInteger(max) && max >= 2 && max <= 500);
  const listo = nombre.trim().length >= 2 && (formato !== "elegir" || marcadas.length > 0) && !limiteMal && !enviando;

  const crear = async () => {
    setAviso(null);
    setEnviando(true);
    const r = formato === "elegir"
      ? await lg.crear(nombre, null, marcadas, mercado, max)
      : await lg.crear(nombre, formato, null, mercado, max);
    setEnviando(false);
    if (r?.error) setAviso(textoError(r.error, t));
    else onHecho(r.codigo);
  };

  const formatos = [
    ["f1", t("fantasy.formato.f1"), t("fantasy.formato.f1Sub")],
    ["global", t("fantasy.formato.global"), t("fantasy.formato.globalSub")],
    ["elegir", t("fantasy.formato.elegir"), t("fantasy.formato.elegirSub")],
  ];

  return (
    <div style={{ position: "relative", border: "1px solid var(--c-line)", background: "var(--c-surface2)", padding: 14,
      display: "flex", flexDirection: "column", gap: 12 }}>
      <Cerrar onClick={onCerrar} t={t} />
      <label style={{ display: "flex", flexDirection: "column", gap: 5, maxWidth: 320 }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.leagues.newName")}</span>
        <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40}
          style={campo} placeholder={t("fantasy.leagues.newPlaceholder")} />
      </label>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.leagues.mode")}</span>
        <div role="radiogroup" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {formatos.map(([id, titulo, sub]) => (
            <Chip key={id} on={formato === id} titulo={titulo} sub={sub} onClick={() => setFormato(id)} />
          ))}
        </div>
      </div>

      {formato === "elegir" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          <span className="ms-label" style={etiqueta}>{t("fantasy.crear.categorias")}</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 6 }}>
            {cats.map(c => (
              <label key={c.clave} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 9px",
                border: "1px solid", borderColor: marcadas.includes(c.clave) ? "var(--c-gold)" : "var(--c-line)",
                cursor: "pointer", fontSize: 12.5 }}>
                <input type="checkbox" checked={marcadas.includes(c.clave)} onChange={() => marca(c.clave)} />
                <span style={{ flex: 1, minWidth: 0 }} className="ms-truncate">{c.nombre}</span>
                {c.auto && <span title={t("fantasy.crear.auto")} style={{ fontSize: 9.5, color: "var(--c-green)" }}>●</span>}
              </label>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--c-textMuted)" }}>
            <span style={{ color: "var(--c-green)" }}>●</span> {t("fantasy.crear.auto")}
          </div>
          {!!sinAuto.length && (
            <div style={{ fontSize: 12, color: "var(--c-textDim)", lineHeight: 1.6, maxWidth: "70ch" }}>
              {t("fantasy.crear.avisoSinAuto", { lista: sinAuto.map(c => c.corto).join(", ") })}
            </div>
          )}
          {sinFindes && (
            <div style={{ fontSize: 12, color: "var(--c-textDim)", lineHeight: 1.6, maxWidth: "70ch" }}>
              {t("fantasy.crear.avisoSinFindes")}
            </div>
          )}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.mercado.titulo")}</span>
        <div role="radiogroup" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Chip on={mercado} titulo={t("fantasy.mercado.conMercado")} sub={t("fantasy.mercado.conMercadoSub")} onClick={() => setMercado(true)} />
          <Chip on={!mercado} titulo={t("fantasy.mercado.clasica")} sub={t("fantasy.mercado.clasicaSub")} onClick={() => setMercado(false)} />
        </div>
        {mercado && (
          <div style={{ fontSize: 12, color: "var(--c-textDim)", lineHeight: 1.6, maxWidth: "70ch" }}>
            {t("fantasy.mercado.explica")}
          </div>
        )}
      </div>

      <label style={{ display: "flex", flexDirection: "column", gap: 5, maxWidth: 220 }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.leagues.limite")}</span>
        <input type="number" min={2} max={500} value={limite} onChange={e => setLimite(e.target.value)}
          placeholder={t("fantasy.leagues.sinLimite")} style={{ ...campo, minWidth: 0 }} />
        {limiteMal && <span style={{ fontSize: 11, color: "var(--c-red)" }}>{t("fantasy.leagues.error.limite_no_valido")}</span>}
      </label>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button style={{ ...boton, opacity: listo ? 1 : .5 }} disabled={!listo} onClick={crear}>
          {t("fantasy.leagues.create")}
        </button>
        {formato === "elegir" && !marcadas.length && (
          <span style={{ fontSize: 11.5, color: "var(--c-textMuted)" }}>{t("fantasy.crear.minimo")}</span>
        )}
      </div>
      {aviso && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{aviso}</div>}
    </div>
  );
}

function PanelEntrar({ lg, t, onHecho, onCerrar }) {
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState(null);
  const entrar = async () => {
    setAviso(null);
    const r = await lg.entrar(codigo);
    if (r?.error) setAviso(textoError(r.error, t));
    else onHecho(r.codigo);
  };
  return (
    <div style={{ position: "relative", border: "1px solid var(--c-line)", background: "var(--c-surface2)", padding: "14px 46px 14px 14px",
      display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
      <Cerrar onClick={onCerrar} t={t} />
      <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.leagues.joinCode")}</span>
        <input value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase())}
          maxLength={6} className="ms-mono" placeholder="ABC123"
          style={{ ...campo, width: 120, minWidth: 0, letterSpacing: "2px" }} />
      </label>
      <button style={boton} disabled={codigo.trim().length !== 6} onClick={entrar}>{t("fantasy.leagues.join")}</button>
      {aviso && <div style={{ fontSize: 12, color: "var(--c-red)", width: "100%" }}>{aviso}</div>}
    </div>
  );
}

// ── Barra de la liga elegida ────────────────────────────────────────────────
// Código para invitar, miembros y límite, y salir o eliminar. Va arriba,
// debajo de las ligas, para que se vea desde cualquier pestaña. El creador no
// puede salir (la liga se quedaría sin nadie que la gestione): la elimina.
export function BarraLiga({ liga, lg, onSalir, t }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(liga.codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch { /* sin permiso de portapapeles */ }
  };
  const [aviso, setAviso] = useState(null);
  const [confirmar, setConfirmar] = useState(false);
  const [limite, setLimite] = useState(null);   // null = sin editar; "" = sin límite
  const soyCreador = !!lg.yo && liga.creador === lg.yo;
  const guardarLimite = async () => {
    const r = await lg.cambiarLimite(liga.codigo, limite.trim() ? Number(limite) : null);
    if (r?.error) setAviso(textoError(r.error, t));
    else { setAviso(null); setLimite(null); }
  };
  const salir = async () => {
    const r = await lg.salir(liga.codigo);
    if (!r?.error) onSalir();
  };
  const borrar = async () => {
    if (!confirmar) { setConfirmar(true); return; }
    const r = await lg.borrar(liga.codigo);
    if (r?.error) { setAviso(textoError(r.error, t)); setConfirmar(false); }
    else onSalir();
  };

  const n = liga.miembros ?? "—";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid var(--c-lineSoft)", paddingTop: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span className="ms-label" style={etiqueta}>{t("fantasy.leagues.code")}</span>
        <span className="ms-mono" style={{ fontSize: 15, fontWeight: 700, letterSpacing: "3px" }}>{liga.codigo}</span>
        <button onClick={copiar} style={boton}>{copiado ? t("share.copied") : t("fantasy.leagues.copy")}</button>
        <span style={{ fontSize: 11.5, color: "var(--c-textDim)" }}>{queSeJuega(liga, t)}</span>
        <span className="ms-mono" style={{ fontSize: 11.5, color: "var(--c-textDim)" }}>
          {liga.max_miembros
            ? t("fantasy.leagues.miembros", { n: n, max: liga.max_miembros })
            : t("fantasy.leagues.miembrosSin", { n: n })}
        </span>
        {soyCreador && limite == null && (
          <button onClick={() => setLimite(liga.max_miembros ? String(liga.max_miembros) : "")}
            style={{ ...boton, padding: "4px 9px", fontSize: 11 }}>{t("fantasy.leagues.cambiarLimite")}</button>
        )}
        {soyCreador && limite != null && (
          <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="number" min={2} max={500} value={limite} onChange={e => setLimite(e.target.value)}
              aria-label={t("fantasy.leagues.limite")} placeholder={t("fantasy.leagues.sinLimite")}
              style={{ ...campo, minWidth: 0, width: 110, padding: "4px 8px" }} />
            <button onClick={guardarLimite} style={{ ...boton, padding: "4px 9px", fontSize: 11 }}>{t("fantasy.mercado.guardar")}</button>
            <button onClick={() => setLimite(null)} style={{ ...boton, padding: "4px 9px", fontSize: 11 }}>{t("fantasy.leagues.cancelar")}</button>
          </span>
        )}
        <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          {soyCreador ? (
            <button onClick={borrar} style={{ ...boton, color: "var(--c-red)", borderColor: confirmar ? "var(--c-red)" : "var(--c-line)" }}>
              {t(confirmar ? "fantasy.leagues.borrarSeguro" : "fantasy.leagues.borrar")}
            </button>
          ) : (
            <button onClick={salir} style={{ ...boton, color: "var(--c-textDim)" }}>{t("fantasy.leagues.leave")}</button>
          )}
          {confirmar && <button onClick={() => setConfirmar(false)} style={boton}>{t("fantasy.leagues.cancelar")}</button>}
        </span>
      </div>
      {confirmar && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{t("fantasy.leagues.borrarAviso")}</div>}
      {aviso && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{aviso}</div>}
    </div>
  );
}

// ── Clasificación de la liga ────────────────────────────────────────────────
export function TablaLiga({ miembros, onVerEquipo, t }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ border: "1px solid var(--c-line)", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 340 }}>
          <thead>
            <tr>
              {[t("standings.col.pos"), t("fantasy.leagues.player"), t("standings.col.points"), ""].map((h, i) => (
                <th key={i} className="ms-label" style={{
                  padding: "8px 12px", fontSize: 8.5, textAlign: i >= 2 ? "right" : "left", color: "var(--c-textDim)",
                  background: "var(--c-surface2)", borderBottom: "1px solid var(--c-line)",
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {miembros.clasificacion.map(m => (
              <tr key={m.user_id} style={{ background: m.soyYo ? "rgba(242,202,80,.07)" : "transparent" }}>
                <td className="ms-mono" style={celda}>{m.pos ?? "—"}</td>
                <td style={{ ...celda, fontSize: 13, fontWeight: m.soyYo ? 700 : 500 }}>
                  {m.nombre}
                  {m.motivo && (
                    <span style={{ marginLeft: 8, fontSize: 10.5, color: "var(--c-textMuted)" }}>
                      {t("fantasy.leagues." + m.motivo)}
                    </span>
                  )}
                </td>
                <td className="ms-mono" style={{ ...celda, fontSize: 13, fontWeight: 700, textAlign: "right" }}>
                  {m.puntos ?? "—"}
                </td>
                <td style={{ ...celda, textAlign: "right" }}>
                  <button onClick={() => onVerEquipo(m.user_id)}
                    style={{ ...boton, padding: "4px 9px", fontSize: 11 }}>{t("fantasy.rivales.ver")}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {miembros.error && <div style={{ fontSize: 12, color: "var(--c-red)" }}>{miembros.error}</div>}

      <p style={{ margin: 0, fontSize: 10.5, color: "var(--c-textMuted)", lineHeight: 1.7, maxWidth: "70ch" }}>
        {t("fantasy.leagues.note")}
      </p>
    </div>
  );
}

// ── Informe de la ley del mercado ───────────────────────────────────────────
// En las ligas con mercado: a quién llevaban más equipos en la última jornada
// cerrada y cuánto les restó. Sirve para ver si el castigo es poco o mucho.
export function InformeMercado({ miembros, t }) {
  const cerradas = miembros.clasificacion.flatMap(m => m.jornadas.filter(j => j.cierre <= Date.now()));
  if (!cerradas.length) return null;
  const ultima = cerradas.reduce((a, j) => (j.cierre > a.cierre ? j : a));
  const deEsa = cerradas.filter(j => j.id === ultima.id);
  const porNombre = new Map();
  for (const j of deEsa) {
    for (const e of j.elegidos) {
      const x = porNombre.get(e.nombre) || { nombre: e.nombre, detalle: e.detalle, equipos: 0, factor: e.factor || 1 };
      x.equipos++;
      porNombre.set(e.nombre, x);
    }
  }
  const lista = [...porNombre.values()].sort((a, b) => b.equipos - a.equipos || b.factor - a.factor).slice(0, 8);
  const castigados = lista.filter(x => x.factor > 1).length;
  return (
    <div style={{ padding: "18px 24px 0", display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="ms-label" style={{ color: "var(--c-textDim)" }}>{t("fantasy.ley.titulo", { jornada: ultima.titulo })}</div>
      <div style={{ fontSize: 11.5, color: "var(--c-textMuted)", lineHeight: 1.6, maxWidth: "70ch" }}>
        {t("fantasy.ley.resumen", { equipos: deEsa.length, castigados })}
      </div>
      <div style={{ border: "1px solid var(--c-line)", maxWidth: 560 }}>
        {lista.map(x => (
          <div key={x.nombre} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 12px",
            borderBottom: "1px solid var(--c-lineSoft)", fontSize: 12.5 }}>
            <span className="ms-truncate" style={{ flex: 1, minWidth: 0 }}>{x.nombre}
              <span style={{ marginLeft: 6, fontSize: 10.5, color: "var(--c-textDim)" }}>{x.detalle}</span></span>
            <span className="ms-mono" style={{ fontSize: 11.5, color: "var(--c-textDim)" }}>{t("fantasy.ley.equipos", { n: x.equipos })}</span>
            <span className="ms-mono" style={{ width: 70, textAlign: "right", fontWeight: 700,
              color: x.factor > 1 ? "var(--c-red)" : "var(--c-textMuted)" }}>
              {x.factor > 1 ? `−${Math.round((1 - 1 / x.factor) * 100)} %` : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Equipos de los rivales ──────────────────────────────────────────────────
export function EquiposRivales({ miembros, elegido, onElegir, t }) {
  const lista = miembros.clasificacion;
  const actual = lista.find(m => m.user_id === elegido) || lista.find(m => !m.soyYo) || lista[0];
  // Solo jornadas cerradas, también las propias: es lo que ven los demás.
  const jornadas = (actual?.jornadas || []).filter(j => j.cierre <= Date.now()).slice().reverse();

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
        {lista.map(m => {
          const on = actual?.user_id === m.user_id;
          return (
            <button key={m.user_id} onClick={() => onElegir(m.user_id)}
              style={{ ...boton, fontWeight: on ? 700 : 500, borderColor: on ? "var(--c-gold)" : "var(--c-line)",
                color: on ? "var(--c-text)" : "var(--c-textDim)" }}>
              {m.nombre}{m.puntos != null && <span className="ms-mono" style={{ marginLeft: 7, color: "var(--c-textMuted)" }}>{m.puntos}</span>}
            </button>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: 11.5, color: "var(--c-textMuted)", lineHeight: 1.6, maxWidth: "70ch" }}>
        {t("fantasy.rivales.nota")}
      </p>

      {miembros.cargando && !lista.length && <div style={{ fontSize: 12.5, color: "var(--c-textDim)" }}>…</div>}
      {actual && !jornadas.length && (
        <div style={{ fontSize: 13, color: "var(--c-textDim)" }}>{t("fantasy.rivales.ninguna")}</div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
        {jornadas.map(j => (
          <div key={j.id} style={{ border: "1px solid var(--c-line)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 12px",
              background: "var(--c-surface2)", borderBottom: "1px solid var(--c-line)" }}>
              <span className="ms-truncate" style={{ fontSize: 12.5, fontWeight: 700 }}>{j.titulo}</span>
              <span className="ms-mono" style={{ fontSize: 12.5, fontWeight: 700, color: j.total == null ? "var(--c-textMuted)" : "var(--c-gold)" }}>
                {j.total == null ? t("fantasy.rivales.pendiente") : j.total}
              </span>
            </div>
            {j.elegidos.map((e, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px",
                borderBottom: "1px solid var(--c-lineSoft)", fontSize: 12.5 }}>
                <span style={{ width: 14, fontSize: 10, color: "var(--c-textMuted)" }}>{e.escuderia ? "🏭" : "👤"}</span>
                <span className="ms-truncate" style={{ flex: 1, minWidth: 0, fontWeight: e.capitan ? 700 : 500 }}>
                  {e.nombre}
                  {e.capitan && <span className="ms-label" style={{ marginLeft: 6, fontSize: 8, padding: "1px 5px",
                    color: "var(--c-onGold)", background: "var(--c-goldSurface)" }}>C</span>}
                </span>
                <span className="ms-truncate" style={{ maxWidth: "40%", fontSize: 10.5, color: "var(--c-textDim)" }}>{e.detalle}</span>
                {e.factor && (
                  <span className="ms-mono" title={t("fantasy.mercado.popularAyuda")} style={{ fontSize: 10, color: "var(--c-red)" }}>
                    ÷{String(Math.round(e.factor * 100) / 100).replace(".", ",")}
                  </span>
                )}
                <span className="ms-mono" style={{ width: 40, textAlign: "right", fontWeight: 700 }}>{e.pts ?? "—"}</span>
              </div>
            ))}
            {!!j.coste && (
              <div style={{ padding: "6px 12px", fontSize: 11, color: "var(--c-red)" }}>
                {t("fantasy.rivales.cambios", { pts: j.coste })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Pestañas ────────────────────────────────────────────────────────────────
/** Fila de pestañas subrayadas, la misma en las dos formas de juego. */
export function Pestanas({ tabs, tab, setTab }) {
  return (
    <div role="tablist" style={{ display:"flex", gap:16, overflowX:"auto" }}>
      {tabs.map(([id, label]) => {
        const on = tab === id;
        return (
          <button key={id} role="tab" aria-selected={on} onClick={() => setTab(id)}
            style={{ position:"relative", padding:"8px 0", background:"none", border:"none",
              cursor:"pointer", whiteSpace:"nowrap",
              fontSize:12.5, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
            {label}
            {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Pestañas de liga (clasificación y equipos rivales) que comparten las dos
 * formas de juego. Devuelve las pestañas que añadir y cómo pintarlas.
 */
export function usePestanasDeLiga({ liga, lg, onSalir, t, tab, setTab }) {
  const [temporada, setTemporada] = useState(() => temporadaActiva());
  const miembros = useLigaMiembros(liga, temporada);
  // Elegir temporada, si la liga ya tiene más de una.
  const selector = (miembros.temporadas || []).length > 1 && (
    <div role="tablist" aria-label={t("fantasy.leagues.temporada")} style={{ display:"flex", gap:6, padding:"16px 24px 0" }}>
      {miembros.temporadas.map(a => (
        <button key={a} role="tab" aria-selected={a === temporada} onClick={() => setTemporada(a)}
          style={{ ...boton, padding:"4px 10px", fontSize:11, borderColor: a === temporada ? "var(--c-gold)" : "var(--c-line)" }}>
          {t("fantasy.season", { year: a })}
        </button>
      ))}
    </div>
  );
  const [rival, setRival] = useState(null);
  const tabs = liga ? [["standings", t("fantasy.tabs.standings")], ["rivals", t("fantasy.tabs.rivals")]] : [];
  const pinta = (misPuntos) => (
    <>
      {tab === "standings" && (liga ? (
        <div>
          {selector}
          {liga.formato === "mercado" && <InformeMercado miembros={miembros} t={t} />}
          <div style={{ padding:"20px 24px 4px" }}>
            <TablaLiga miembros={miembros} t={t}
              onVerEquipo={(id) => { setRival(id); setTab("rivals"); }} />
          </div>
          {misPuntos && <div className="ms-label" style={{ padding:"18px 24px 0", color:"var(--c-textDim)" }}>{t("fantasy.misPuntos")}</div>}
          {misPuntos}
        </div>
      ) : misPuntos)}
      {tab === "rivals" && liga && <>{selector}<EquiposRivales miembros={miembros} elegido={rival} onElegir={setRival} t={t} /></>}
    </>
  );
  return { tabs, pinta };
}
