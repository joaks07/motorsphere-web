// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Pantalla Feed — Noticias motorsport
//  Datos servidos por newsService.js (mock curado por defecto).
//  Para conectar una API real: ver src/services/newsService.js + .env.example
// ════════════════════════════════════════════════════════════════════════════
import { TEMPORADA } from "../../config/temporada.js";
import { useState, useEffect, useMemo } from "react";
import Icon from "../icons.jsx";
import Flag from "../components/Flag.jsx";
import NewsCard from "../components/NewsCard.jsx";
import { SkeletonFeed } from "../components/Skeleton.jsx";
import EstadoVacio from "../components/EstadoVacio.jsx";
import { CATS, NEWS } from "../../data/news.js";
import { IDIOMAS, IDIOMAS_MEZCLA, MEZCLA, idiomaPorDefecto, esIdiomaValido } from "../../data/idiomas.js";
import { fetchNews, isLiveNewsEnabled } from "../../services/newsService.js";
import { series as seriesColor } from "../../design/tokens.js";
import { useT } from "../../i18n/contexto.js";

const IDIOMA_GUARDADO = "ms_news_lang";

const chipIdioma = (on) => ({
  display:"inline-flex", alignItems:"center", padding:"4px 10px", fontSize:11,
  fontWeight:on?700:500, whiteSpace:"nowrap", flexShrink:0,
  background:on?"var(--c-surface3)":"transparent", border:"1px solid",
  borderColor:on?"var(--c-gold)":"var(--c-line)",
  color:on?"var(--c-text)":"var(--c-textDim)", cursor:"pointer",
});

function leerIdioma() {
  try {
    const v = localStorage.getItem(IDIOMA_GUARDADO);
    if (v === MEZCLA || esIdiomaValido(v)) return v;
  } catch { /* sin localStorage */ }
  return idiomaPorDefecto();
}

function useNews(cat, query, lang) {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [source, setSource]     = useState("curada");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchNews({ category: cat, query, lang })
      .then(res => {
        if (!cancelled) { setArticles(res.articles); setSource(res.source); setLoading(false); }
      })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [cat, query, lang]);

  return { articles, loading, source };
}

export default function Feed() {
  const t = useT();
  const [cat, setCat] = useState("Todo");
  const [q, setQ]     = useState("");
  const [lang, setLangState] = useState(leerIdioma);

  const setLang = (v) => {
    setLangState(v);
    try { localStorage.setItem(IDIOMA_GUARDADO, v); } catch { /* sin localStorage */ }
  };

  const { articles: filtered, loading, source } = useNews(cat, q, lang);

  // Con noticias en vivo, el archivo curado de la temporada se muestra debajo:
  // la API gratuita devuelve pocos artículos y el feed quedaba muy corto.
  const archive = useMemo(() => {
    if (!isLiveNewsEnabled()) return [];
    const t = q.trim().toLowerCase();
    return NEWS.filter(n =>
      (cat === "Todo" || n.cat === cat) &&
      (!t || n.title.toLowerCase().includes(t) || n.sub.toLowerCase().includes(t))
    );
  }, [cat, q]);

  return (
    <section className="ms-fade" style={{ height:"100%", display:"flex", flexDirection:"column", overflow:"hidden" }}>
      {/* Header */}
      <div style={{ padding:"18px 28px 0", borderBottom:"1px solid var(--c-line)", background:"var(--c-surface)" }}>
        {/* Envuelve en pantallas estrechas: con el buscador a 240px fijos, en un
            movil de 375 el titulo se quedaba con 70px y el kicker caia en tres
            lineas. Al envolver, el buscador baja a su propia fila completa. */}
        <div style={{ display:"flex", alignItems:"flex-start", gap:16, flexWrap:"wrap", rowGap:10 }}>
          <div style={{ flex:"1 1 200px", minWidth:0 }}>
            <div className="ms-label" style={{ color:"var(--c-textDim)" }}>{t("feed.kicker", { year:TEMPORADA })}</div>
            <h1 className="ms-display" style={{ margin:"4px 0 0", fontSize:30, fontWeight:700 }}>{t("nav.feed")}</h1>
          </div>
          {/* Buscador */}
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"7px 11px", background:"var(--c-surface2)",
            border:"1px solid var(--c-line)", flex:"1 1 240px", maxWidth:360, marginTop:4 }}>
            <Icon name="search" size={14} style={{ color:"var(--c-textDim)" }} />
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder={t("feed.searchPlaceholder")} aria-label={t("feed.searchAria")}
              style={{ flex:1, background:"none", border:"none", outline:"none", color:"var(--c-text)", fontSize:13 }} />
            {q && <button onClick={()=>setQ("")} aria-label={t("common.clear")} style={{ background:"none", border:"none",
              cursor:"pointer", color:"var(--c-textDim)", display:"flex" }}><Icon name="close" size={13} /></button>}
          </div>
        </div>
        {/* Filtro por categoría */}
        <div role="tablist" style={{ display:"flex", gap:4, marginTop:14, paddingBottom:12, overflowX:"auto" }}>
          {CATS.map(c => {
            const on  = c === cat;
            const col = c === "Todo" ? "var(--c-gold)" : (seriesColor[c] || "var(--c-textMuted)");
            return (
              <button key={c} role="tab" aria-selected={on} onClick={()=>setCat(c)}
                style={{ padding:"5px 12px", fontSize:12, fontWeight:on?700:500, whiteSpace:"nowrap",
                  background:on?"var(--c-surface3)":"transparent", border:"1px solid",
                  borderColor:on?col:"transparent", color:on?"var(--c-text)":"var(--c-textDim)",
                  cursor:"pointer" }}>{c === "Todo" ? t("common.all") : c}</button>
            );
          })}
        </div>

        {/* Idioma. Va en su propia fila y no como pestañas: las pestañas ya son
            las categorías, y cruzar dos ejes en la misma barra se lee fatal. */}
        {isLiveNewsEnabled() && (
          <div style={{ display:"flex", alignItems:"center", gap:6, paddingBottom:12,
            overflowX:"auto", scrollbarWidth:"none" }}>
            <span className="ms-label" style={{ fontSize:9, flexShrink:0, marginRight:2 }}>{t("feed.langLabel")}</span>
            <button onClick={()=>setLang(MEZCLA)} aria-pressed={lang===MEZCLA}
              title={t("feed.globalTooltip", { n:IDIOMAS_MEZCLA.length })}
              style={{ ...chipIdioma(lang===MEZCLA), gap:5 }}>
              {t("feed.global")}
            </button>
            <span style={{ width:1, height:16, background:"var(--c-line)", flexShrink:0, margin:"0 3px" }} />
            {IDIOMAS.map(i => (
              <button key={i.code} onClick={()=>setLang(i.code)} aria-pressed={lang===i.code}
                title={i.label} style={{ ...chipIdioma(lang===i.code), gap:6 }}>
                <Flag emoji={i.flag} size={14} />
                {i.code.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lista */}
      <div style={{ flex:1, overflowY:"auto", padding:"18px 24px" }}>
        {loading ? (
          // Esqueleto con la forma exacta de la lista, no un «Cargando…»
          // centrado: con el texto, al llegar los datos la página pegaba un
          // salto de varios cientos de píxeles.
          <SkeletonFeed filas={6} />
        ) : filtered.length === 0 ? (
          // Tres situaciones distintas que antes se veían igual: un fallo de
          // red, una búsqueda sin resultados y una categoría sin noticias. La
          // primera tiene arreglo —reintentar—, las otras dos no, así que solo
          // esa lleva botón.
          source === "error" ? (
            <EstadoVacio
              icono="alert"
              titulo={t("feed.loadErrorTitulo")}
              detalle={t("feed.loadError")}
              accion={t("common.retry")}
              onAccion={() => window.location.reload()} />
          ) : q ? (
            <EstadoVacio
              icono="search"
              titulo={t("feed.noResultsQuery", { q })}
              detalle={t("feed.noResultsDetalle")} />
          ) : (
            <EstadoVacio
              icono="feed"
              titulo={t("feed.noNewsCategory")}
              detalle={t("feed.noNewsDetalle")} />
          )
        ) : (
          <>
            {lang === MEZCLA && source === "mezcla" && (
              <div style={{ marginBottom:12, padding:"9px 12px", border:"1px solid var(--c-line)",
                background:"var(--c-surface2)", fontSize:11.5, color:"var(--c-textDim)", lineHeight:1.6 }}>
                {t("feed.coverageBanner", { n:IDIOMAS_MEZCLA.length })}
              </div>
            )}
            <div style={{ display:"flex", flexDirection:"column", gap:1, border:"1px solid var(--c-line)" }}>
              {filtered.map((n, i) => <NewsCard key={n.id} n={n} first={i===0} />)}
            </div>
          </>
        )}
        {!loading && archive.length > 0 && (
          <>
            <div className="ms-label" style={{ margin:"24px 0 10px", fontSize:10 }}>
              {t("feed.archiveLabel")}
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:1, border:"1px solid var(--c-line)" }}>
              {archive.map(n => <NewsCard key={`a-${n.id}`} n={n} />)}
            </div>
          </>
        )}
        <div style={{ marginTop:20, padding:"14px 16px", border:"1px solid var(--c-line)", background:"var(--c-surface2)",
          fontSize:12, color:"var(--c-textDim)", lineHeight:1.6, textAlign:"center" }}>
          {source === "cuota-agotada"
            ? t("feed.quotaExhausted")
            : source === "sin-configurar"
              ? <>{t("feed.notConfiguredPre")} <code>GNEWS_API_KEY</code> {t("feed.notConfiguredMid")} <code>LANZAMIENTO.md</code>.</>
              : isLiveNewsEnabled()
                ? t("feed.liveNews", { source })
                : <>{t("feed.curatedPre", { year:TEMPORADA })} <code>.env.example</code>.</>
          }
        </div>
      </div>
    </section>
  );
}
