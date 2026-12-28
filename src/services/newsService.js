// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · newsService — capa de datos para la sección Noticias
//  Actualmente usa el proveedor mock (noticias curadas estáticas).
//  Para conectar tu API real, ver la sección "Integrar proveedor externo" abajo.
// ════════════════════════════════════════════════════════════════════════════

// ─── Tipo normalizado de artículo ─────────────────────────────────────────────
// Todos los proveedores deben devolver artículos con esta forma:
//
//   {
//     id:      string | number,  // identificador único
//     cat:     string,           // categoría: "F1" | "MotoGP" | "NASCAR" | …
//     title:   string,           // titular
//     sub:     string,           // resumen / bajada
//     time:    string,           // timestamp formateado: "Hace 3 horas"
//     badge:   string,           // RESULTADO | CAMPEONATO | DECLARACIONES | TÉCNICA | PREVIO | REGLAMENTO
//     flag:    string,           // emoji de bandera del país principal de la noticia
//     url?:    string,           // enlace al artículo original (opcional)
//     image?:  string,           // URL de imagen destacada (opcional)
//   }

// ─── Interfaz del proveedor ───────────────────────────────────────────────────
// Implementa este contrato para registrar un proveedor real:
//
//   export const myProvider = {
//     name: "mi-api",
//     async fetchArticles({ category, query, page = 1, pageSize = 20 }) {
//       // 1. Llamar a tu API con VITE_NEWS_API_KEY y VITE_NEWS_API_URL
//       // 2. Normalizar la respuesta al tipo de artículo de arriba
//       // 3. Devolver:
//       return {
//         articles:   NormalizedArticle[],
//         hasMore:    boolean,
//         source:     "mi-api",
//         totalCount: number,
//       };
//     },
//   };
//
// Variables de entorno requeridas:
//   VITE_NEWS_API=true
//   VITE_NEWS_API_KEY=tu_clave_aqui
//   VITE_NEWS_API_URL=https://tu-api.com/v1
//
// Luego en este archivo, reemplaza `activeProvider = mockProvider` por:
//   import { myProvider } from "./newsProviders/myProvider.js";
//   const activeProvider = FLAGS.NEWS_API ? myProvider : mockProvider;

import { FLAGS } from "../config/flags.js";
import { NEWS } from "../data/news.js";
import { MEZCLA } from "../data/idiomas.js";
import { getJSON as pideJSON } from "./fetchConTimeout.js";

// ─── Proveedor mock (datos curados estáticos) ─────────────────────────────────
const mockProvider = {
  name: "curada",
  async fetchArticles({ category = "Todo", query = "" } = {}) {
    const t = query.trim().toLowerCase();
    const articles = NEWS.filter(n =>
      (category === "Todo" || n.cat === category) &&
      (!t || n.title.toLowerCase().includes(t) || n.sub.toLowerCase().includes(t))
    );
    return { articles, hasMore: false, source: "curada", totalCount: articles.length };
  },
};

// ─── Proveedor real: GNews (gnews.io) ─────────────────────────────────────────
// Plan gratuito: 100 peticiones/día → caché agresiva en localStorage (15 min)
// y fallback a la caché aunque haya expirado si la petición falla.
const GNEWS_BASE = "https://gnews.io/api/v4/search";
// ── La version va en el prefijo, y no es decorativa ──────────────────────────
//  Cuando cambia la FORMA de lo que se guarda, las entradas anteriores no son
//  "antiguas": son incompatibles. Paso de verdad. Al separar la hora del medio,
//  los articulos dejaron de llevar `time` ya escrito y pasaron a llevar la fecha
//  en crudo. El codigo nuevo se desplego bien, pero cualquier navegador con
//  cache siguio pintando "Hace 7 dias" en espanol debajo de una interfaz en
//  ingles, porque lo que se servia era el payload viejo.
//
//  No bastaba con esperar al TTL: ante un fallo de la API se sirve la cache
//  aunque haya caducado, asi que una entrada incompatible podia sobrevivir
//  indefinidamente. Subir la version las descarta de golpe.
//
//  SI VUELVES A CAMBIAR LOS CAMPOS DE UN ARTICULO, sube la version y añade la
//  anterior a la lista de purga.
const NEWS_CACHE_PREFIX = "ms_news_v2_";
const NEWS_CACHE_PREFIJOS_VIEJOS = ["ms_news_"];
const NEWS_TTL_MS = 15 * 60 * 1000;

// Las entradas descartadas se borran en vez de ignorarse: localStorage tiene
// cuota y una noticia con imagenes y descripciones no es pequeña.
export function purgarCacheVieja() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(NEWS_CACHE_PREFIX)) continue;   // el prefijo nuevo empieza por el viejo
      if (NEWS_CACHE_PREFIJOS_VIEJOS.some(p => k.startsWith(p))) localStorage.removeItem(k);
    }
  } catch { /* sin localStorage (SSR, modo privado) — no critico */ }
}
purgarCacheVieja();

// Consulta de búsqueda por categoría del Feed (GNews admite OR entre comillas)
const CAT_QUERY = {
  Todo:    '"Fórmula 1" OR MotoGP OR motociclismo OR automovilismo',
  F1:      '"Fórmula 1" OR F1',
  MotoGP:  'MotoGP',
  IndyCar: 'IndyCar',
  NASCAR:  'NASCAR',
  WEC:     '"WEC" OR "resistencia Le Mans"',
};

// Devuelve el desfase como {valor, unidad}, no como texto. Antes esto
// construia "Hace 3 dias" en espanol fijo y acababa impreso tal cual bajo una
// interfaz en ingles, aleman o portugues: el servicio no tiene por que saber
// en que idioma se esta mirando. Quien pinta lo pasa por Intl.RelativeTimeFormat
// con el idioma activo, que ademas resuelve plurales y el caso de "ayer".
//
// El valor va en NEGATIVO porque Intl espera el desplazamiento respecto a ahora
// y estas fechas son siempre pasado.
export const desfase = (iso) => {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return { valor: -Math.max(1, min), unidad: "minute" };
  const h = Math.floor(min / 60);
  if (h < 24) return { valor: -h, unidad: "hour" };
  return { valor: -Math.floor(h / 24), unidad: "day" };
};

function newsCacheRead(key) {
  try { return JSON.parse(localStorage.getItem(NEWS_CACHE_PREFIX + key) || "null"); }
  catch { return null; }
}
function newsCacheWrite(key, payload) {
  try { localStorage.setItem(NEWS_CACHE_PREFIX + key, JSON.stringify({ ts: Date.now(), payload })); }
  catch { /* sin espacio — no crítico */ }
}

// Deduplicación de peticiones en vuelo: dos llamadas simultáneas con la misma
// consulta comparten un único fetch. Sin esto, el doble montaje de efectos de
// React StrictMode (dev) lanzaba 2 peticiones a la vez y la segunda chocaba
// con el límite de 1 req/s del plan gratuito de GNews (HTTP 429).
const inflight = new Map();

// En producción SIEMPRE se pasa por /api/news: la clave vive en el servidor.
// Llamar a gnews.io desde el navegador obliga a incrustar la clave en el bundle,
// donde cualquiera puede leerla. En desarrollo se admite la llamada directa por
// comodidad (evita levantar las funciones serverless para tocar la interfaz).
const usaProxy = import.meta.env.PROD || import.meta.env.VITE_NEWS_PROXY === "true";

function urlDeConsulta(category, libre, lang) {
  // El bloque de llamada directa va dentro de `import.meta.env.DEV`, que Vite
  // sustituye por `false` al compilar: así el empaquetador lo elimina entero y
  // la clave no llega a aparecer en el bundle ni como texto muerto.
  // Sin proxy no hay mezcla: agrupar varios idiomas es trabajo del servidor.
  if (import.meta.env.DEV && !usaProxy) {
    const q = libre || CAT_QUERY[category] || CAT_QUERY.Todo;
    const idioma = lang === MEZCLA ? "es" : lang;
    return `${GNEWS_BASE}?q=${encodeURIComponent(q)}&lang=${idioma}&max=10&sortby=publishedAt` +
           `&apikey=${import.meta.env.VITE_NEWS_API_KEY}`;
  }
  const p = new URLSearchParams({ cat: category, lang });
  if (libre) p.set("q", libre);
  return `/api/news?${p}`;
}

const gnewsProvider = {
  name: "gnews",
  async fetchArticles({ category = "Todo", query = "", lang = "es" } = {}) {
    const libre = query.trim();
    const cacheKey = `${lang}:${category}:${libre}`;

    const cached = newsCacheRead(cacheKey);
    if (cached && Date.now() - cached.ts < NEWS_TTL_MS) return cached.payload;

    if (inflight.has(cacheKey)) return inflight.get(cacheKey);
    const request = this._fetch(category, libre, lang, cacheKey, cached);
    inflight.set(cacheKey, request);
    try { return await request; }
    finally { inflight.delete(cacheKey); }
  },

  async _fetch(category, libre, lang, cacheKey, cached) {
    try {
      // 10 s: el proxy puede estar consultando varios idiomas, así que se le
      // da más margen que a las demás APIs, pero nunca indefinido.
      const json = await pideJSON(urlDeConsulta(category, libre, lang), { timeoutMs: 10000 });

      // El proxy nunca devuelve error HTTP: informa del motivo en `source` para
      // que la interfaz pueda distinguir "sin configurar" de "cuota agotada".
      if (json.source === "sin-configurar" || json.source === "cuota-agotada" || json.source === "error") {
        if (cached) return { ...cached.payload, source: "gnews (caché)" };
        return { articles: [], hasMore: false, source: json.source, totalCount: 0 };
      }

      const articles = (json.articles || []).map((a, i) => ({
        id: a.url || i,
        cat: category === "Todo" ? "Motor" : category,
        title: a.title,
        sub: a.description || "",
        // La hora y el medio van separados: NewsCard atribuye la fuente
        // aparte, con su propio peso visual. Pegarlos en una cadena los
        // igualaba y dejaba la atribución perdida en el pie.
        ts: a.publishedAt,
        fuente: a.source?.name || null,
        // En la mezcla se indica en cuántos idiomas se ha cubierto la historia:
        // es la señal que la ha colocado arriba, así que conviene enseñarla.
        badgeKey: a.coberturas > 1 ? "feed.badgeLangs" : "feed.badgeLive",
        badgeN: a.coberturas,
        flag: "📰",
        url: a.url,
        image: a.image || null,
        lang: a.lang || null,
      }));
      const payload = { articles, hasMore: false, source: json.source || "gnews",
                        totalCount: json.totalArticles || articles.length };
      newsCacheWrite(cacheKey, payload);
      return payload;
    } catch {
      // API caída o cuota agotada → servir caché aunque esté caducada antes que nada
      if (cached) return { ...cached.payload, source: "gnews (caché)" };
      return { articles: [], hasMore: false, source: "error", totalCount: 0 };
    }
  },
};

// ─── Proveedor activo ──────────────────────────────────────────────────────────
// Con proxy basta con que esté desplegado (la clave la tiene el servidor); sin
// proxy hace falta VITE_NEWS_API=true + VITE_NEWS_API_KEY. En cualquier otro
// caso se sirven las noticias curadas estáticas.
const activeProvider = (usaProxy || FLAGS.NEWS_API) ? gnewsProvider : mockProvider;

// ─── API pública ───────────────────────────────────────────────────────────────
export async function fetchNews({ category = "Todo", query = "", lang = "es", page = 1, pageSize = 20 } = {}) {
  return activeProvider.fetchArticles({ category, query, lang, page, pageSize });
}

export function isLiveNewsEnabled() {
  return usaProxy || FLAGS.NEWS_API;
}
