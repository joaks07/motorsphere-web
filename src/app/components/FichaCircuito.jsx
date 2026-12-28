// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · FichaCircuito — la ficha técnica de un circuito
//
//  La misma desde el mapa, ⌘K y Explorar. Los datos pesan, así que se piden al
//  abrirla. Lo que no conste no se pinta: mejor un hueco que un dato inventado.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from "react";
import DrawerShell, { DrawerHeader } from "./DrawerShell.jsx";
import CreditoFoto from "./CreditoFoto.jsx";
import Flag from "./Flag.jsx";
import Icon from "../icons.jsx";
import { useI18n } from "../../i18n/contexto.js";
import { CATEGORIES, countryName } from "../../data/circuits.js";
import {
  anioDeCalendario, aniosDe, banderaDeIso, citasDe, diaLegible, fechaLegible, varianteActual,
} from "../../data/fichaCircuito.js";

function Dato({ valor, etiqueta }) {
  return (
    <div style={{ background:"var(--c-surface)", padding:"12px 8px", textAlign:"center", minWidth:0 }}>
      <div className="ms-mono" style={{ fontSize:15, fontWeight:700, lineHeight:1.2 }}>{valor}</div>
      <div className="ms-label" style={{ fontSize:8, marginTop:5 }}>{etiqueta}</div>
    </div>
  );
}

function Apartado({ titulo, children }) {
  return (
    <section style={{ marginBottom:20 }}>
      <div className="ms-label" style={{ marginBottom:10 }}>{titulo}</div>
      {children}
    </section>
  );
}

const LISTA = { display:"flex", flexDirection:"column", gap:1, background:"var(--c-line)", border:"1px solid var(--c-line)" };
const FILA = { display:"flex", alignItems:"center", gap:10, padding:"8px 10px", background:"var(--c-surface)", fontSize:13 };

/**
 * @param {{circuito: object, onClose: Function}} props  entrada de CIRCUITS
 */
export default function FichaCircuito({ circuito: c, onClose }) {
  const { t, lang } = useI18n();
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    let vivo = true;
    import("../../data/fichasCircuitos.js")
      .then(m => { if (vivo) setDatos({ ficha: m.FICHAS_CIRCUITOS[c.id] || {}, nombres: m.NOMBRES_SERIE }); })
      .catch(() => { if (vivo) setDatos({ ficha: {}, nombres: {} }); });
    return () => { vivo = false; };
  }, [c.id]);

  const ficha = datos?.ficha;
  const citas = useMemo(() => citasDe(ficha), [ficha]);
  const variante = varianteActual(ficha, c);
  const nombreSerie = (s) => datos?.nombres[s] || s;
  const categorias = citas.length
    ? [...new Set(citas.map(x => nombreSerie(x.serie)))]
    : (c.categories || []).map(k => CATEGORIES[k]?.label || k);
  const longitud = variante ? `${variante.km} km` : c.length;

  return (
    <DrawerShell ariaLabel={c.name} onClose={onClose} width="min(540px,94vw)">
      <DrawerHeader onClose={onClose} icon={<Flag emoji={banderaDeIso(c.countryIso)} size={26} />}>
        <div className="ms-truncate" style={{ fontSize:18, fontWeight:700 }}>{c.name}</div>
        <div className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", marginTop:2 }}>
          {[c.city, c.countryIso ? countryName(c, lang) : c.country].filter(Boolean).join(", ")}
        </div>
      </DrawerHeader>

      <div style={{ flex:1, overflowY:"auto" }}>
        {/* Fondo blanco en los dos temas: los diagramas son líneas oscuras sobre
            transparente y en oscuro no se verían. */}
        <div style={{ padding:"14px 20px", borderBottom:"1px solid var(--c-line)" }}>
          {ficha?.trazado ? (
            <>
              <div style={{ background:"#fff", padding:10, display:"flex", justifyContent:"center" }}>
                <img src={ficha.trazado.src} alt={t("circuito.trazadoDe", { nombre: c.name })}
                  loading="lazy" decoding="async"
                  style={{ width:"100%", height:"min(240px, 34vh)", objectFit:"contain" }} />
              </div>
              <CreditoFoto wiki={ficha.trazado} />
            </>
          ) : (
            <div style={{ padding:"28px 0", textAlign:"center", fontSize:13, color:"var(--c-textDim)" }}>
              {datos ? t("circuito.sinTrazado") : t("circuito.cargando")}
            </div>
          )}
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(96px, 1fr))", gap:1, background:"var(--c-line)",
          borderBottom:"1px solid var(--c-line)" }}>
          {longitud && <Dato valor={longitud} etiqueta={t("map.length")} />}
          {variante?.curvas && <Dato valor={variante.curvas} etiqueta={t("circuito.curvas")} />}
          {ficha?.apertura && <Dato valor={fechaLegible(ficha.apertura, lang)} etiqueta={t("circuito.inauguracion")} />}
          {ficha?.variantes?.length > 1 && <Dato valor={ficha.variantes.length} etiqueta={t("circuito.variantes")} />}
        </div>

        <div style={{ padding:"16px 20px" }}>
          {ficha?.web && (
            <a href={ficha.web} target="_blank" rel="noopener noreferrer"
              style={{ display:"inline-flex", alignItems:"center", gap:7, marginBottom:18, padding:"8px 12px",
                border:"1px solid var(--c-line)", color:"var(--c-text)", fontSize:13, fontWeight:600, textDecoration:"none" }}>
              <Icon name="arrowRight" size={13} /> {t("circuito.webOficial")}
            </a>
          )}

          {(ficha?.record || c.record) && (
            <Apartado titulo={t("circuito.recordCarrera")}>
              <div className="ms-mono" style={{ fontSize:13 }}>{ficha?.record || c.record}</div>
            </Apartado>
          )}

          {categorias.length > 0 && (
            <Apartado titulo={t("circuito.categorias")}>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {categorias.map(n => (
                  <span key={n} style={{ padding:"4px 8px", fontSize:12, background:"var(--c-surface2)", border:"1px solid var(--c-line)" }}>{n}</span>
                ))}
              </div>
            </Apartado>
          )}

          {datos && (
            <Apartado titulo={t("circuito.calendario", { anio: anioDeCalendario(citas) || "2026" })}>
              {citas.length ? (
                <div style={LISTA}>
                  {citas.map(x => (
                    <div key={`${x.serie}${x.fecha}`} style={FILA}>
                      <span className="ms-mono" style={{ flexShrink:0, width:62, fontSize:12 }}>{diaLegible(x.fecha, lang)}</span>
                      <span className="ms-truncate" style={{ flex:1, minWidth:0 }}>{nombreSerie(x.serie)}</span>
                      <span className="ms-label" style={{ flexShrink:0, fontSize:8, color: x.disputada ? "var(--c-textMuted)" : "var(--c-gold)" }}>
                        {t(x.disputada ? "circuito.disputada" : "circuito.proxima")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize:13, color:"var(--c-textDim)" }}>{t("circuito.sinCarreras")}</div>
              )}
            </Apartado>
          )}

          {ficha?.variantes?.length > 0 && (
            <Apartado titulo={t("circuito.variantes")}>
              <div style={LISTA}>
                {ficha.variantes.map((v, i) => (
                  <div key={`${v.nombre}${i}`} style={FILA}>
                    <span style={{ flex:1, minWidth:0 }}>
                      {v.nombre}
                      {aniosDe(v) && <span style={{ marginLeft:6, fontSize:11, color:"var(--c-textDim)" }}>{aniosDe(v)}</span>}
                    </span>
                    {v.curvas && <span style={{ flexShrink:0, fontSize:11, color:"var(--c-textDim)" }}>{t("circuito.nCurvas", { n: v.curvas })}</span>}
                    <span className="ms-mono" style={{ flexShrink:0, fontSize:12 }}>{v.km} km</span>
                  </div>
                ))}
              </div>
            </Apartado>
          )}

          {ficha?.articulo && (
            <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(ficha.articulo.replace(/ /g, "_"))}`}
              target="_blank" rel="noopener noreferrer nofollow"
              style={{ fontSize:11, color:"var(--c-textMuted)" }}>
              {t("circuito.fuente")}
            </a>
          )}
        </div>
      </div>
    </DrawerShell>
  );
}
