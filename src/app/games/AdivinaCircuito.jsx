// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · Adivina el circuito por su trazado
//  Motor en data/juegosExtra.js. El dibujo es propio, con datos de
//  OpenStreetMap y sin rótulos: los de Commons casi siempre llevan el nombre.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo, useRef } from "react";
import { countryName } from "../../data/circuits.js";
import { banderaDeIso } from "../../data/fichaCircuito.js";
import { hoyISO } from "../../data/minigames.js";
import {
  INTENTOS_CIRCUITO, poolCircuitos, circuitoDelDia, circuitoAleatorio, sugerenciasCircuito,
  distanciaYRumbo, flechaDe, pistasVisibles, categoriasCircuito, filtrarCircuitos,
} from "../../data/juegosExtra.js";
import { nombreCategoria } from "../../data/categoriasJuego.js";
import { useI18n } from "../../i18n/contexto.js";
import SelectorCategorias from "./SelectorCategorias.jsx";
import { useCategoriasJuego } from "./useCategoriasJuego.js";

const TODOS = poolCircuitos();
const DISPONIBLES = categoriasCircuito(TODOS);

const KEY = "ms_circuito_v1";
const leer = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && typeof v === "object" ? v : {}; }
  catch { return {}; }
};
const escribir = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* modo privado */ } };

const btn = {
  padding:"7px 13px", fontSize:12, fontWeight:600, background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};

export default function AdivinaCircuito() {
  const { t, lang } = useI18n();
  const cats = useCategoriasJuego("circuito", DISPONIBLES);
  const pool = useMemo(() => filtrarCircuitos(TODOS, cats.sel), [cats.sel]);
  const porId = useMemo(() => new Map(TODOS.map(c => [c.id, c])), []);
  const hoy = hoyISO();
  const [guardado, setGuardado] = useState(leer);
  const [modo, setModo] = useState("diario");
  const [libre, setLibre] = useState(() => ({ solucion: circuitoAleatorio([], pool), intentos: [] }));
  // Cambiar de categorías empieza otra partida libre con el nuevo pool.
  const [clavePrevia, setClavePrevia] = useState(cats.clave);
  if (clavePrevia !== cats.clave) {
    setClavePrevia(cats.clave);
    setLibre({ solucion: circuitoAleatorio([], pool), intentos: [] });
  }
  const [texto, setTexto] = useState("");
  const [copiado, setCopiado] = useState(false);
  const inputRef = useRef(null);

  // Una partida diaria por selección. La global sigue en `partida`, donde
  // estaba antes de que hubiera selector.
  const global = !cats.sel;
  const guardada = global ? guardado.partida : guardado.partidas?.[cats.clave];
  const diaria = guardada?.fecha === hoy ? guardada : { fecha: hoy, intentos: [] };
  const solucion = modo === "diario" ? circuitoDelDia(hoy, pool, global ? "" : cats.clave) : libre.solucion;
  const intentos = (modo === "diario" ? diaria.intentos : libre.intentos).map(id => porId.get(id)).filter(Boolean);
  const ganado = intentos.some(c => c.id === solucion?.id);
  const terminado = ganado || intentos.length >= INTENTOS_CIRCUITO;
  const fallos = intentos.filter(c => c.id !== solucion?.id).length;
  const opciones = terminado ? [] : sugerenciasCircuito(texto, intentos.map(c => c.id), pool);
  const stats = guardado.stats || { jugadas: 0, ganadas: 0, racha: 0, mejorRacha: 0 };

  const probar = (c) => {
    setTexto("");
    inputRef.current?.focus();
    if (terminado || intentos.some(x => x.id === c.id)) return;
    const nuevos = [...intentos.map(x => x.id), c.id];
    if (modo === "libre") { setLibre(p => ({ ...p, intentos: nuevos })); return; }
    const acaba = c.id === solucion.id || nuevos.length >= INTENTOS_CIRCUITO;
    const partida = { fecha: hoy, intentos: nuevos };
    const next = global ? { ...guardado, partida } : { ...guardado, partidas: { ...guardado.partidas, [cats.clave]: partida } };
    if (acaba) {
      const gana = c.id === solucion.id;
      const ayer = hoyISO(new Date(Date.now() - 86400000));
      const racha = gana ? (stats.ultimaFecha === ayer ? stats.racha + 1 : 1) : 0;
      next.stats = { jugadas: stats.jugadas + 1, ganadas: stats.ganadas + (gana ? 1 : 0),
        racha, mejorRacha: Math.max(stats.mejorRacha, racha), ultimaFecha: hoy };
    }
    setGuardado(next);
    escribir(next);
  };

  const compartir = async () => {
    const lineas = intentos.map(c => c.id === solucion.id ? "🟩" : `🟥 ${flechaDe(distanciaYRumbo(c, solucion).rumbo)}`);
    const ambito = cats.sel ? cats.sel.map(nombreCategoria).join(" + ") : t("games.cats.global");
    const txt = `Motorsphere · ${t("games.circuito.name")} · ${ambito} · ${modo === "diario" ? hoy : t("games.freeMode")}\n` +
      `${ganado ? intentos.length : "X"}/${INTENTOS_CIRCUITO}\n${lineas.join("\n")}`;
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }
    catch { /* sin permiso de portapapeles */ }
  };

  const pista = (k) => {
    if (k === "pais") return `${banderaDeIso(solucion.countryIso)} ${countryName(solucion, lang)}`;
    if (k === "longitud") return solucion.length;
    if (k === "categorias") return solucion.categories.join(" · ");
    return solucion.city;
  };

  if (!solucion) return <p style={{ padding:24, color:"var(--c-textDim)" }}>{t("games.circuito.empty")}</p>;

  return (
    <div style={{ height:"100%", overflowY:"auto", padding:"14px 24px 22px", display:"flex", flexDirection:"column", gap:14,
      borderTop:"1px solid var(--c-line)" }}>
      <SelectorCategorias disponibles={DISPONIBLES} sel={cats.sel} onCambio={cats.cambiar} />
      <div style={{ display:"flex", gap:16, alignItems:"center", flexWrap:"wrap" }}>
        <div role="tablist" style={{ display:"flex", gap:16 }}>
          {[["diario", t("games.daily")], ["libre", t("games.freeMode")]].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={modo === id} onClick={() => setModo(id)}
              style={{ padding:"6px 0", background:"none", border:"none", cursor:"pointer", fontSize:12.5,
                fontWeight: modo === id ? 700 : 500, color: modo === id ? "var(--c-text)" : "var(--c-textDim)",
                borderBottom: modo === id ? "2px solid var(--c-gold)" : "2px solid transparent" }}>{label}</button>
          ))}
        </div>
        <span className="ms-mono" style={{ marginLeft:"auto", fontSize:11.5, color:"var(--c-textDim)" }}>
          {t("games.remaining", { n: INTENTOS_CIRCUITO - intentos.length })}
        </span>
      </div>

      <div style={{ display:"grid", gap:16, gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))", alignItems:"start" }}>
        <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
          <div style={{ background:"#fff", padding:12, display:"flex", justifyContent:"center" }}>
            <img src={solucion.dibujo} alt={t("games.circuito.alt")} draggable={false}
              style={{ width:"100%", height:"min(280px, 38vh)", objectFit:"contain" }} />
          </div>
          {/* El crédito no puede llevar el nombre del fichero: casi siempre es el
              del circuito. El enlace al original aparece al terminar. */}
          <span style={{ fontSize:9.5, color:"var(--c-textMuted)" }}>
            {solucion.credito ? (
              <>
                📷 {terminado
                  ? <a href={solucion.credito.page} target="_blank" rel="noopener noreferrer nofollow" style={{ color:"inherit" }}>{solucion.credito.autor}</a>
                  : solucion.credito.autor}
                {" · "}
                <a href={solucion.credito.licenciaUrl} target="_blank" rel="noopener noreferrer nofollow"
                  style={{ color:"inherit" }}>{solucion.credito.licencia}</a>
              </>
            ) : (
              <>
                {t("games.circuito.credit")}{" "}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer nofollow"
                  style={{ color:"inherit" }}>© OpenStreetMap contributors · ODbL</a>
              </>
            )}
          </span>
        </div>

        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {!intentos.length && (
            <p style={{ margin:0, fontSize:13, color:"var(--c-textDim)", lineHeight:1.65 }}>{t("games.circuito.help")}</p>
          )}
          {!!fallos && !ganado && (
            <dl style={{ margin:0, display:"grid", gridTemplateColumns:"auto 1fr", gap:"4px 12px", fontSize:12.5 }}>
              {pistasVisibles(fallos).map(k => (
                <div key={k} style={{ display:"contents" }}>
                  <dt className="ms-label" style={{ fontSize:9, color:"var(--c-textDim)", alignSelf:"center" }}>
                    {t(`games.circuito.pista.${k}`)}
                  </dt>
                  <dd style={{ margin:0 }}>{pista(k)}</dd>
                </div>
              ))}
            </dl>
          )}

          {!terminado && (
            <div style={{ position:"relative" }}>
              <input ref={inputRef} value={texto} onChange={e => setTexto(e.target.value)}
                placeholder={t("games.circuito.placeholder")} aria-label={t("games.circuito.placeholder")}
                onKeyDown={e => { if (e.key === "Enter" && opciones[0]) probar(opciones[0]); }}
                style={{ width:"100%", padding:"10px 12px", background:"var(--c-surface2)",
                  border:"1px solid var(--c-line)", color:"var(--c-text)", fontSize:14, outline:"none" }} />
              {!!opciones.length && (
                <div style={{ position:"absolute", top:"100%", left:0, right:0, zIndex:20, background:"var(--c-surface2)",
                  border:"1px solid var(--c-line)", borderTop:"none", maxHeight:240, overflowY:"auto" }}>
                  {opciones.map(c => (
                    <button key={c.id} onClick={() => probar(c)}
                      style={{ display:"flex", alignItems:"center", gap:9, width:"100%", padding:"8px 12px",
                        background:"transparent", border:"none", cursor:"pointer", color:"var(--c-text)", textAlign:"left" }}>
                      <span style={{ fontSize:14 }}>{banderaDeIso(c.countryIso)}</span>
                      <span className="ms-truncate" style={{ flex:1, fontSize:13 }}>{c.name}</span>
                      <span className="ms-truncate" style={{ fontSize:10.5, color:"var(--c-textDim)", maxWidth:130 }}>{c.city}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!!intentos.length && (
            <ol style={{ margin:0, padding:0, listStyle:"none", display:"flex", flexDirection:"column", gap:5 }}>
              {intentos.map(c => {
                const ok = c.id === solucion.id;
                const { km, rumbo } = distanciaYRumbo(c, solucion);
                return (
                  <li key={c.id} style={{ display:"flex", alignItems:"center", gap:9, padding:"7px 10px",
                    border:"1px solid", borderColor: ok ? "var(--c-green)" : "var(--c-line)", background:"var(--c-surface2)" }}>
                    <span style={{ fontSize:14 }}>{banderaDeIso(c.countryIso)}</span>
                    <span className="ms-truncate" style={{ flex:1, fontSize:13, fontWeight:600 }}>{c.name}</span>
                    {ok ? <span style={{ color:"var(--c-green)", fontWeight:700 }}>✓</span> : (
                      <span className="ms-mono" style={{ fontSize:12 }}>
                        {t("games.circuito.km", { km: new Intl.NumberFormat(t("common.locale")).format(km) })} {flechaDe(rumbo)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {terminado && (
            <div style={{ border:"1px solid", borderColor: ganado ? "var(--c-green)" : "var(--c-red)",
              background:"var(--c-surface2)", padding:"12px 14px", display:"flex", flexDirection:"column", gap:8 }}>
              <div style={{ fontSize:15, fontWeight:700, color: ganado ? "var(--c-green)" : "var(--c-red)" }}>
                {ganado ? t("games.won", { n: intentos.length }) : t("games.lost")}
              </div>
              <div style={{ fontSize:13 }}>
                {t("games.answer")}: <strong>{banderaDeIso(solucion.countryIso)} {solucion.name}</strong>
                <span style={{ color:"var(--c-textDim)" }}> · {solucion.city}</span>
              </div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                <button onClick={compartir} style={btn}>{copiado ? t("games.copied") : t("games.share")}</button>
                <button onClick={() => { setModo("libre"); setLibre({ solucion: circuitoAleatorio([solucion.id], pool), intentos: [] }); }}
                  style={btn}>{t("games.playAgain")}</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={{ display:"flex", gap:18, flexWrap:"wrap", marginTop:"auto", paddingTop:8, borderTop:"1px solid var(--c-lineSoft)" }}>
        {[[t("games.stats.played"), stats.jugadas], [t("games.stats.won"), stats.ganadas],
          [t("games.stats.streak"), stats.racha], [t("games.stats.best"), stats.mejorRacha]].map(([l, v]) => (
          <div key={l}>
            <div className="ms-label" style={{ fontSize:8.5, color:"var(--c-textDim)" }}>{l}</div>
            <div className="ms-mono" style={{ fontSize:17, fontWeight:700 }}>{v}</div>
          </div>
        ))}
        <p style={{ margin:0, flex:"1 1 260px", fontSize:10.5, color:"var(--c-textMuted)", lineHeight:1.6, alignSelf:"center" }}>
          {t("games.statsNote")}
        </p>
      </div>
    </div>
  );
}
