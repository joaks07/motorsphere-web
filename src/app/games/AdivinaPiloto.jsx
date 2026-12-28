// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Juegos · Adivina el piloto por deducción
//  Motor y datos en data/minigames.js; partida y estadísticas en useMinigame.js
// ════════════════════════════════════════════════════════════════════════════
import { useState, useMemo, useRef } from "react";
import Icon from "../icons.jsx";
import { useMinigame } from "../useMinigame.js";
import {
  INTENTOS, sugerencias, resumenEmoji, categoriasPiloto,
} from "../../data/minigames.js";
import { SERIES_KEY } from "../../data/seriesKeys.js";
import { nombreCategoria } from "../../data/categoriasJuego.js";
import { useI18n } from "../../i18n/contexto.js";
import SelectorCategorias from "./SelectorCategorias.jsx";
import { useCategoriasJuego } from "./useCategoriasJuego.js";

const DISPONIBLES = categoriasPiloto();

const COLOR_ESTADO = {
  ok:    { bg:"var(--c-green)",   fg:"#08130f" },
  cerca: { bg:"var(--c-gold)",    fg:"var(--c-onGold)" },
  no:    { bg:"var(--c-surface3)",fg:"var(--c-textDim)" },
};

function Celda({ estado, children, titulo }) {
  const flecha = estado === "mayor" ? "▲" : estado === "menor" ? "▼" : null;
  const c = COLOR_ESTADO[estado] || COLOR_ESTADO.no;
  return (
    <td title={titulo} style={{ padding:"6px 7px", borderBottom:"1px solid var(--c-lineSoft)" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:3,
        minHeight:30, padding:"3px 6px", borderRadius:2, fontSize:11.5, fontWeight:600,
        background:c.bg, color:c.fg, textAlign:"center", lineHeight:1.2 }}>
        <span className="ms-truncate">{children}</span>
        {flecha && <span style={{ fontSize:9, opacity:.85 }}>{flecha}</span>}
      </div>
    </td>
  );
}

export default function AdivinaPiloto() {
  const { t } = useI18n();
  const cats = useCategoriasJuego("piloto", DISPONIBLES);
  // Claves de STANDINGS_DATA. Con una sola categoría la clave de guardado es
  // la de siempre («f1»): las partidas y rachas de antes siguen valiendo.
  const claves = useMemo(() => cats.activas.map(k => SERIES_KEY[k]), [cats.activas]);
  const serie = cats.sel ? claves.join("+") : "global";
  const varias = claves.length > 1;
  const juego = useMinigame(claves, serie);
  const [texto, setTexto] = useState("");
  const [copiado, setCopiado] = useState(false);
  const inputRef = useRef(null);

  const opciones = useMemo(
    () => sugerencias(claves, texto, juego.intentosIds),
    [claves, texto, juego.intentosIds]
  );

  const elegir = (p) => { juego.probar(p); setTexto(""); inputRef.current?.focus(); };

  const compartir = async () => {
    const cab = `Motorsphere · ${cats.sel ? cats.sel.map(nombreCategoria).join(" + ") : t("games.cats.global")} · ` +
      (juego.modo === "diario" ? juego.fecha : t("games.freeMode")) + "\n" +
      (juego.ganado ? `${juego.filas.length}/${INTENTOS}` : `X/${INTENTOS}`);
    const txt = `${cab}\n${resumenEmoji(juego.filas)}`;
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }
    catch { /* sin permiso de portapapeles */ }
  };

  const cab = [t("games.col.driver"), ...(varias ? [t("games.col.series")] : []), t("games.col.team"), t("games.col.nat"),
    t("games.col.pos"), t("games.col.pts"), t("games.col.wins"), t("games.col.podiums")];

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      <div style={{ padding:"12px 24px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        <SelectorCategorias disponibles={DISPONIBLES} sel={cats.sel} onCambio={cats.cambiar} />

        <div style={{ display:"flex", gap:16, marginTop:12, alignItems:"center", flexWrap:"wrap" }}>
          <div role="tablist" style={{ display:"flex", gap:16 }}>
            {[["diario", t("games.daily")], ["libre", t("games.freeMode")]].map(([id, label]) => {
              const on = juego.modo === id;
              return (
                <button key={id} role="tab" aria-selected={on} onClick={() => juego.cambiarModo(id)}
                  style={{ position:"relative", padding:"8px 0", background:"none", border:"none",
                    cursor:"pointer", fontSize:12.5, fontWeight:on?700:500,
                    color:on?"var(--c-text)":"var(--c-textDim)" }}>
                  {label}
                  {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
                </button>
              );
            })}
          </div>
          <span className="ms-mono" style={{ marginLeft:"auto", fontSize:11.5, color:"var(--c-textDim)" }}>
            {t("games.remaining", { n: juego.restantes })}
          </span>
        </div>
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"18px 24px", display:"flex", flexDirection:"column", gap:16 }}>
        {!juego.terminado && (
          <div style={{ position:"relative", maxWidth:420 }}>
            <input ref={inputRef} value={texto} onChange={e => setTexto(e.target.value)}
              placeholder={t("games.placeholder")} aria-label={t("games.placeholder")}
              onKeyDown={e => { if (e.key === "Enter" && opciones[0]) elegir(opciones[0]); }}
              style={{ width:"100%", padding:"10px 12px", background:"var(--c-surface2)",
                border:"1px solid var(--c-line)", color:"var(--c-text)", fontSize:14, outline:"none" }} />
            {!!opciones.length && (
              <div style={{ position:"absolute", top:"100%", left:0, right:0, zIndex:20,
                background:"var(--c-surface2)", border:"1px solid var(--c-line)", borderTop:"none",
                maxHeight:240, overflowY:"auto" }}>
                {opciones.map(p => (
                  <button key={p.id} onClick={() => elegir(p)} aria-label={`${p.nombre} · ${p.equipo}`}
                    style={{ display:"flex", alignItems:"center", gap:9, width:"100%", padding:"8px 12px",
                      background:"transparent", border:"none", cursor:"pointer",
                      color:"var(--c-text)", textAlign:"left" }}>
                    <span style={{ fontSize:14 }}>{p.bandera}</span>
                    <span className="ms-truncate" style={{ flex:1, fontSize:13 }}>{p.nombre}</span>
                    <span className="ms-truncate" style={{ fontSize:10.5, color:"var(--c-textDim)", maxWidth:170 }}>
                      {varias ? `${p.serieNombre} · ${p.equipo}` : p.equipo}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!juego.filas.length && (
          <p style={{ margin:0, fontSize:13, color:"var(--c-textDim)", lineHeight:1.7, maxWidth:"62ch" }}>
            {varias ? t("games.helpMulti") : t("games.help")}
          </p>
        )}

        {!!juego.filas.length && (
          <div style={{ border:"1px solid var(--c-line)", overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse", minWidth:560 }}>
              <thead>
                <tr>{cab.map((h, i) => (
                  <th key={h} className="ms-label" style={{ padding:"7px 7px", fontSize:8.5,
                    textAlign: i === 0 ? "left" : "center", color:"var(--c-textDim)",
                    background:"var(--c-surface2)", borderBottom:"1px solid var(--c-line)", whiteSpace:"nowrap" }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {juego.filas.map((f, i) => (
                  <tr key={i}>
                    <td style={{ padding:"6px 9px", borderBottom:"1px solid var(--c-lineSoft)", whiteSpace:"nowrap" }}>
                      <span style={{ fontSize:13, marginRight:6 }}>{f.piloto.bandera}</span>
                      <span style={{ fontSize:12.5, fontWeight:600 }}>{f.piloto.nombre}</span>
                    </td>
                    {varias && <Celda estado={f.pistas.serie}>{f.piloto.serieNombre}</Celda>}
                    <Celda estado={f.pistas.equipo} titulo={f.piloto.equipo}>{f.piloto.equipo}</Celda>
                    <Celda estado={f.pistas.nacionalidad}
                      titulo={f.pistas.nacionalidad === "cerca" ? t("games.sameContinent") : undefined}>
                      {f.piloto.bandera}
                    </Celda>
                    <Celda estado={f.pistas.pos}>{f.piloto.pos}º</Celda>
                    <Celda estado={f.pistas.pts}>{f.piloto.pts}</Celda>
                    <Celda estado={f.pistas.wins}>{f.piloto.wins}</Celda>
                    <Celda estado={f.pistas.podiums}>{f.piloto.podiums}</Celda>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {juego.terminado && (
          <div style={{ borderStyle:"solid", borderWidth:1,
            borderColor: juego.ganado ? "var(--c-green)" : "var(--c-red)",
            background:"var(--c-surface2)", padding:"14px 16px", display:"flex", flexDirection:"column", gap:9 }}>
            <div style={{ fontSize:15, fontWeight:700, color: juego.ganado ? "var(--c-green)" : "var(--c-red)" }}>
              {juego.ganado ? t("games.won", { n: juego.filas.length }) : t("games.lost")}
            </div>
            {juego.solucion && (
              <div style={{ fontSize:13 }}>
                {t("games.answer")}: <strong>{juego.solucion.bandera} {juego.solucion.nombre}</strong>
                <span style={{ color:"var(--c-textDim)" }}> · {juego.solucion.equipo} · {juego.solucion.serieNombre}</span>
              </div>
            )}
            <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:2 }}>
              <button onClick={compartir} style={btn}>{copiado ? t("games.copied") : t("games.share")}</button>
              <button onClick={juego.nuevaLibre} style={btn}>{t("games.playAgain")}</button>
            </div>
          </div>
        )}

        <div style={{ display:"flex", gap:18, flexWrap:"wrap", marginTop:"auto", paddingTop:8,
          borderTop:"1px solid var(--c-lineSoft)" }}>
          {[[t("games.stats.played"), juego.stats.jugadas],
            [t("games.stats.won"), juego.stats.ganadas],
            [t("games.stats.streak"), juego.stats.racha],
            [t("games.stats.best"), juego.stats.mejorRacha]].map(([l, v]) => (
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
    </div>
  );
}

const btn = {
  padding:"7px 13px", fontSize:12, fontWeight:600, background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", cursor:"pointer",
};
