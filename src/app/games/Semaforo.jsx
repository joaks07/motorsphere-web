// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · Semáforo
//  Se encienden los cinco rojos de uno en uno y se apagan a la vez tras una
//  espera al azar. Se mide cuánto se tarda en pulsar desde que se apagan.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useRef, useEffect, useCallback } from "react";
import { LUZ_MS, esperaAleatoria, valorarReaccion, anadirMarca, topInicial, MARCAS_PERSONALES } from "../../data/juegosExtra.js";
import { useI18n } from "../../i18n/contexto.js";
import { useAuth } from "../useAuth.js";
import { useRankingSemaforo } from "../useRankingSemaforo.js";

const KEY = "ms_semaforo_v1";
const leer = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    const mejor = Number(v.mejor) || null;
    const ultimos = Array.isArray(v.ultimos) ? v.ultimos.slice(0, 5) : [];
    // `top` llegó después que `mejor` y `ultimos`: quien ya jugaba estrena la
    // tabla con esas marcas, sin fecha.
    const top = Array.isArray(v.top) ? v.top.filter(m => Number.isFinite(m?.ms)).slice(0, MARCAS_PERSONALES)
      : topInicial(mejor, ultimos);
    return { mejor, ultimos, top, alias: typeof v.alias === "string" ? v.alias : "" };
  }
  catch { return { mejor: null, ultimos: [], top: [], alias: "" }; }
};
const guardar = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* modo privado */ } };

const celda = { padding:"5px 8px", borderBottom:"1px solid var(--c-lineSoft)", fontSize:12.5 };
const cabecera = { ...celda, fontSize:8.5, textAlign:"left", color:"var(--c-textDim)", background:"var(--c-surface2)" };
const btn = {
  padding:"6px 12px", fontSize:12, fontWeight:600, background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

function Tabla({ titulo, columnas, filas, vacio, pie }) {
  return (
    <section style={{ border:"1px solid var(--c-line)", display:"flex", flexDirection:"column", minWidth:0 }}>
      <h2 className="ms-label" style={{ margin:0, padding:"8px 10px", fontSize:9.5, color:"var(--c-textDim)",
        borderBottom:"1px solid var(--c-line)" }}>{titulo}</h2>
      {filas.length ? (
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr>{columnas.map((c, i) => <th key={i} className="ms-label" style={{ ...cabecera, textAlign: i ? "left" : "center" }}>{c}</th>)}</tr></thead>
          <tbody>{filas}</tbody>
        </table>
      ) : <p style={{ margin:0, padding:"10px", fontSize:12, color:"var(--c-textDim)" }}>{vacio}</p>}
      {pie && <div style={{ padding:"8px 10px", borderTop:"1px solid var(--c-lineSoft)", display:"flex", flexDirection:"column", gap:6 }}>{pie}</div>}
    </section>
  );
}

export default function Semaforo() {
  const { t } = useI18n();
  const fechaCorta = (iso) => new Date(iso).toLocaleDateString(t("common.locale"), { day:"numeric", month:"short", year:"2-digit" });
  // listo → encendiendo → apagado → resultado | falsa
  const [estado, setEstado] = useState("listo");
  const [luces, setLuces] = useState(0);
  const [ms, setMs] = useState(null);
  const [marcas, setMarcas] = useState(leer);
  const { user, status } = useAuth();
  const logueado = status === "authed" && !!user;
  const mundo = useRankingSemaforo(logueado);
  const [alias, setAlias] = useState(marcas.alias);
  const [aviso, setAviso] = useState(null);   // clave de traducción
  const [enviando, setEnviando] = useState(false);
  const relojes = useRef([]);
  const apagadoEn = useRef(0);

  const limpiar = () => { relojes.current.forEach(clearTimeout); relojes.current = []; };
  useEffect(() => limpiar, []);

  const empezar = useCallback(() => {
    limpiar();
    setMs(null);
    setLuces(0);
    setEstado("encendiendo");
    // Cada luz programa la siguiente, y la quinta, el apagado. Con todos los
    // relojes puestos a la vez, un navegador que los retrase (pestaña en
    // segundo plano) podía apagar antes de encender la última.
    const luz = (i) => relojes.current.push(setTimeout(() => {
      setLuces(i);
      if (i < 5) { luz(i + 1); return; }
      relojes.current.push(setTimeout(() => {
        setLuces(0);
        setEstado("apagado");
        apagadoEn.current = performance.now();
      }, esperaAleatoria()));
    }, LUZ_MS));
    luz(1);
  }, []);

  const pulsar = useCallback(() => {
    if (estado === "listo" || estado === "resultado" || estado === "falsa") { empezar(); return; }
    if (estado === "encendiendo") { limpiar(); setLuces(0); setEstado("falsa"); return; }
    if (estado === "apagado") {
      const r = Math.round(performance.now() - apagadoEn.current);
      setMs(r);
      setEstado("resultado");
      // Ni la anticipación ni una salida olvidada (pestaña en segundo plano,
      // alguien que se fue) son una marca.
      if (valorarReaccion(r) === "anticipada" || r > 5000) return;
      setMarcas(prev => {
        const next = { ...prev, mejor: prev.mejor ? Math.min(prev.mejor, r) : r, ultimos: [r, ...prev.ultimos].slice(0, 5),
          top: anadirMarca(prev.top, r, new Date().toISOString()) };
        guardar(next);
        return next;
      });
      // Quien ya está en la clasificación mundial la mantiene al día solo:
      // ya decidió aparecer y con qué alias.
      if (mundo.mia && r < mundo.mia.ms) mundo.publicar(r, mundo.mia.alias);
    }
  }, [estado, empezar, mundo]);

  useEffect(() => {
    const tecla = (e) => {
      if (e.code !== "Space" || e.target.closest?.("input, textarea")) return;
      // Sin esto, la barra espaciadora en el botón de publicar o en la tabla
      // arrancaría una salida.
      if (e.target.closest?.("button:not([data-semaforo]), a, select")) return;
      e.preventDefault();
      pulsar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [pulsar]);

  const nivel = ms != null ? valorarReaccion(ms) : null;
  const mensaje = {
    listo: t("games.semaforo.start"),
    encendiendo: t("games.semaforo.wait"),
    apagado: t("games.semaforo.go"),
    falsa: t("games.semaforo.jump"),
    resultado: t("games.semaforo.time", { ms }),
  }[estado];

  return (
    <div style={{ height:"100%", overflowY:"auto", padding:"16px 24px 22px", display:"flex", flexDirection:"column", gap:16,
      borderTop:"1px solid var(--c-line)" }}>
      <p style={{ margin:0, fontSize:13, color:"var(--c-textDim)", lineHeight:1.65, maxWidth:"62ch" }}>{t("games.semaforo.help")}</p>

      <button data-semaforo onPointerDown={(e) => { e.preventDefault(); pulsar(); }} onKeyDown={e => e.key === "Enter" && pulsar()}
        aria-label={mensaje} aria-live="polite"
        style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:18, padding:"24px 16px",
          background:"#0b0b0f", border:"1px solid var(--c-line)", cursor:"pointer", userSelect:"none", touchAction:"manipulation" }}>
        <div style={{ display:"flex", gap:"min(14px, 2.5vw)" }}>
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} style={{ display:"flex", flexDirection:"column", gap:6, padding:6, background:"#1a1a20", borderRadius:6 }}>
              {[0, 1].map(f => (
                <span key={f} style={{ width:"min(38px, 9vw)", height:"min(38px, 9vw)", borderRadius:"50%",
                  background: luces >= i ? "#e10600" : "#2b2b33",
                  boxShadow: luces >= i ? "0 0 18px #e10600" : "none", transition:"background .05s" }} />
              ))}
            </div>
          ))}
        </div>
        <span className="ms-mono" style={{ fontSize:22, fontWeight:700,
          color: estado === "falsa" || nivel === "anticipada" ? "#ff6b6b" : estado === "resultado" ? "#7dffb2" : "#f2f2f5" }}>
          {mensaje}
        </span>
        {nivel && <span style={{ fontSize:13, color:"#c9c9d1" }}>{t(`games.semaforo.nivel.${nivel}`)}</span>}
        {(estado === "resultado" || estado === "falsa") && (
          <span style={{ fontSize:11.5, color:"#9a9aa2" }}>{t("games.semaforo.again")}</span>
        )}
      </button>

      <div style={{ display:"flex", gap:18, flexWrap:"wrap", alignItems:"center" }}>
        <div>
          <div className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{t("games.semaforo.best")}</div>
          <div className="ms-mono" style={{ fontSize:17, fontWeight:700 }}>{marcas.mejor ? `${marcas.mejor} ms` : "—"}</div>
        </div>
        <div>
          <div className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{t("games.semaforo.last")}</div>
          <div className="ms-mono" style={{ fontSize:13, marginTop:3 }}>{marcas.ultimos.length ? marcas.ultimos.join(" · ") : "—"}</div>
        </div>
      </div>

      <div style={{ display:"grid", gap:14, gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))", alignItems:"start" }}>
        <Tabla titulo={t("games.semaforo.personal")}
          columnas={["#", t("games.semaforo.col.time"), t("games.semaforo.col.date")]}
          vacio={t("games.semaforo.personalEmpty")}
          filas={marcas.top.map((m, i) => (
            <tr key={`${m.ms}-${m.fecha}-${i}`}>
              <td className="ms-mono" style={{ ...celda, textAlign:"center", color:"var(--c-textDim)" }}>{i + 1}</td>
              <td className="ms-mono" style={{ ...celda, fontWeight:700 }}>{m.ms} ms</td>
              <td style={{ ...celda, color:"var(--c-textDim)" }}>{m.fecha ? fechaCorta(m.fecha) : "—"}</td>
            </tr>
          ))} />

        <Tabla titulo={t("games.semaforo.world.title")}
          columnas={["#", t("games.semaforo.col.alias"), t("games.semaforo.col.time")]}
          vacio={t(`games.semaforo.world.${mundo.estado === "ok" ? "empty" : mundo.estado === "cargando" ? "loading" : "off"}`)}
          filas={mundo.estado !== "ok" ? [] : mundo.filas.map(f => (
            <tr key={`${f.puesto}-${f.alias}`} style={f.mio ? { background:"var(--c-surface3)" } : undefined}>
              <td className="ms-mono" style={{ ...celda, textAlign:"center", color:"var(--c-textDim)" }}>
                {f.puesto <= 3 ? ["🥇", "🥈", "🥉"][f.puesto - 1] : f.puesto}
              </td>
              <td className="ms-truncate" style={{ ...celda, fontWeight: f.mio ? 700 : 500, maxWidth:160 }}>
                {f.alias}{f.mio ? ` · ${t("games.semaforo.world.you")}` : ""}
              </td>
              <td className="ms-mono" style={{ ...celda, fontWeight:700 }}>{f.ms} ms</td>
            </tr>
          ))}
          pie={mundo.estado !== "ok" ? null : !logueado ? (
            <span style={{ fontSize:11.5, color:"var(--c-textDim)" }}>{t("games.semaforo.world.login")}</span>
          ) : mundo.mia ? (
            <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
              <span style={{ fontSize:11.5, color:"var(--c-textDim)", flex:1 }}>{t("games.semaforo.world.auto")}</span>
              <button style={btn} onClick={() => mundo.borrar()}>{t("games.semaforo.world.leave")}</button>
            </div>
          ) : !marcas.mejor ? (
            <span style={{ fontSize:11.5, color:"var(--c-textDim)" }}>{t("games.semaforo.world.needMark")}</span>
          ) : (
            <form style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}
              onSubmit={async (e) => {
                e.preventDefault();
                setEnviando(true); setAviso(null);
                const r = await mundo.publicar(marcas.mejor, alias);
                setEnviando(false);
                if (r.error) { setAviso(r.error); return; }
                const next = { ...marcas, alias: alias.trim() };
                setMarcas(next); guardar(next);
              }}>
              <input value={alias} onChange={e => setAlias(e.target.value)} maxLength={20} minLength={2} required
                placeholder={t("games.semaforo.world.alias")} aria-label={t("games.semaforo.world.alias")}
                style={{ flex:"1 1 120px", padding:"6px 9px", background:"var(--c-surface2)", border:"1px solid var(--c-line)",
                  color:"var(--c-text)", fontSize:12.5 }} />
              <button type="submit" style={btn} disabled={enviando}>
                {t("games.semaforo.world.publish", { ms: marcas.mejor })}
              </button>
              <span style={{ flexBasis:"100%", fontSize:10.5, color:"var(--c-textMuted)" }}>{t("games.semaforo.world.aliasNote")}</span>
              {aviso && <span role="alert" style={{ flexBasis:"100%", fontSize:11.5, color:"var(--c-red)" }}>{t(aviso)}</span>}
            </form>
          )} />
      </div>

      <p style={{ margin:"auto 0 0", paddingTop:8, borderTop:"1px solid var(--c-lineSoft)", fontSize:10.5, color:"var(--c-textMuted)", lineHeight:1.6 }}>
        {t("games.semaforo.note")}
      </p>
    </div>
  );
}
