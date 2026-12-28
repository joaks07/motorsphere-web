// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · /api/news — proxy de noticias
//  La clave de GNews vive AQUÍ, en el servidor. Cualquier variable VITE_* acaba
//  incrustada en el bundle y es visible desde las DevTools de cualquier
//  visitante, así que la clave nunca puede viajar al cliente.
//
//  Variable de entorno requerida en el panel del hosting (SIN prefijo VITE_):
//    GNEWS_API_KEY=...
//
//  Formato Web estándar (Request → Response): funciona igual en Vercel Edge
//  Functions y en Netlify Functions v2 sin tocar el código.
// ════════════════════════════════════════════════════════════════════════════
export const config = { runtime: "edge" };

// Consultas por categoría e idioma. El cliente manda una clave de esta tabla,
// no la consulta en crudo: así este endpoint no se puede usar como proxy
// abierto para gastar la cuota con búsquedas ajenas.
//
// Cada idioma necesita sus propios términos: buscar "Fórmula 1" en prensa
// alemana no devuelve casi nada, hay que buscar "Formel 1".
const TERMINOS = {
  es: { Todo:'"Fórmula 1" OR MotoGP OR motociclismo OR automovilismo', F1:'"Fórmula 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Fórmula E" OR "Formula E"',
        WEC:'"WEC" OR "resistencia Le Mans"', FREC:'"Formula Regional" OR FREC' },
  en: { Todo:'"Formula 1" OR MotoGP OR motorsport OR racing', F1:'"Formula 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Formula E"',
        WEC:'"WEC" OR "Le Mans endurance"', FREC:'"Formula Regional"' },
  it: { Todo:'"Formula 1" OR MotoGP OR motociclismo OR automobilismo', F1:'"Formula 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Formula E"',
        WEC:'"WEC" OR "Le Mans endurance"', FREC:'"Formula Regional"' },
  fr: { Todo:'"Formule 1" OR MotoGP OR sport automobile', F1:'"Formule 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Formule E"',
        WEC:'"WEC" OR "endurance Le Mans"', FREC:'"Formule Regional"' },
  de: { Todo:'"Formel 1" OR MotoGP OR Motorsport', F1:'"Formel 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Formel E"',
        WEC:'"WEC" OR "Langstrecken Le Mans"', FREC:'"Formula Regional"' },
  pt: { Todo:'"Fórmula 1" OR MotoGP OR automobilismo', F1:'"Fórmula 1" OR F1',
        MotoGP:"MotoGP", IndyCar:"IndyCar", NASCAR:"NASCAR",
        WorldSBK:"WorldSBK OR Superbike", FormulaE:'"Fórmula E"',
        WEC:'"WEC" OR "resistência Le Mans"', FREC:'"Formula Regional"' },
};

// Idiomas que entran en la mezcla global. Cada uno es una petición extra por
// refresco, por eso son pocos — ver el cálculo de cuota en LANZAMIENTO.md.
const IDIOMAS_MEZCLA = ["es", "en", "it", "de"];

// Caché del CDN. La cuota gratuita son 100 peticiones/día, así que estos valores
// no son cosmética: con 15 min una sola categoría podía consumir 96 al día.
const CACHE_IDIOMA = 1800;  // 30 min — una categoría en un idioma
const CACHE_MEZCLA = 10800; // 3 h  — la mezcla cuesta 4 peticiones cada vez

const limpiarBusqueda = (s) =>
  (s || "").replace(/["()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

const json = (data, { status = 200, cache = 0 } = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cache
        ? `public, s-maxage=${cache}, stale-while-revalidate=${cache * 4}`
        : "no-store",
    },
  });

async function consultar(apiKey, lang, cat, libre) {
  const tabla = TERMINOS[lang];
  const base = tabla?.[cat];
  if (!base) return null;
  const q = libre ? `${libre} AND (${tabla.Todo})` : base;

  const url = new URL("https://gnews.io/api/v4/search");
  url.searchParams.set("q", q);
  url.searchParams.set("lang", lang);
  url.searchParams.set("max", "10");
  url.searchParams.set("sortby", "publishedAt");
  url.searchParams.set("apikey", apiKey);

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return { error: res.status };
  const data = await res.json();
  return { articles: (data.articles || []).map(a => ({ ...a, lang })) };
}

// ── Mezcla global ─────────────────────────────────────────────────────────────
// GNews no da ninguna señal de importancia: solo ordena por fecha o relevancia.
// En vez de inventar un ranking editorial se usa una señal medible y honesta:
// cuántos idiomas distintos cubren la misma historia. Una noticia que sale en
// cuatro países importa objetivamente más que una que sale en uno.
//
// Las historias se agrupan por sus nombres propios y cifras, que es lo único
// que sobrevive a la traducción: "Verstappen gana en Monza" y "Verstappen wins
// at Monza" comparten {verstappen, monza}.
const VACIAS = new Set([
  "para","como","este","esta","desde","hasta","sobre","tras","the","and","for","with","from",
  "that","this","after","before","della","dello","delle","nach","auch","noch","dans","pour",
  "gran","premio","grand","prix","formula","formel","formule","motogp","nascar","indycar",
]);

function firma(titulo) {
  const limpio = (titulo || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
  const palabras = limpio.split(/\s+/).filter(Boolean);
  const clave = palabras
    .filter((p, i) => {
      const bajo = p.toLowerCase();
      if (VACIAS.has(bajo) || bajo.length < 4) return false;
      // Nombre propio (mayúscula y no es la primera palabra) o cifra.
      return /^\d+$/.test(p) || (i > 0 && /^[A-ZÁÉÍÓÚÑ]/.test(p));
    })
    .map(p => p.toLowerCase());
  return [...new Set(clave)].sort();
}

function mezclar(porIdioma) {
  const grupos = new Map();
  for (const art of porIdioma.flat()) {
    const f = firma(art.title);
    // Sin nombres propios reconocibles no se puede agrupar: va como historia suelta.
    const clave = f.length >= 2 ? f.slice(0, 4).join("|") : `solo:${art.url}`;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(art);
  }

  const historias = [...grupos.values()].map(grupo => {
    const idiomas = new Set(grupo.map(a => a.lang));
    // Se muestra la versión más reciente del grupo.
    const principal = grupo.reduce((a, b) =>
      new Date(b.publishedAt) > new Date(a.publishedAt) ? b : a);
    return { ...principal, coberturas: idiomas.size, idiomas: [...idiomas].sort() };
  });

  // Más idiomas primero; a igualdad, la más reciente.
  historias.sort((a, b) =>
    b.coberturas - a.coberturas ||
    new Date(b.publishedAt) - new Date(a.publishedAt));
  return historias.slice(0, 20);
}

export default async function handler(request) {
  if (request.method !== "GET") {
    return json({ error: "Método no permitido" }, { status: 405 });
  }

  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) {
    return json({ articles: [], source: "sin-configurar" }, { status: 200 });
  }

  const { searchParams } = new URL(request.url);
  const cat = searchParams.get("cat") || "Todo";
  const lang = searchParams.get("lang") || "es";
  const libre = limpiarBusqueda(searchParams.get("q"));

  try {
    // ── Mezcla global ──────────────────────────────────────────────────────
    if (lang === "mix") {
      const resultados = await Promise.all(
        IDIOMAS_MEZCLA.map(l => consultar(apiKey, l, cat, libre).catch(() => null))
      );
      const ok = resultados.filter(r => r && !r.error).map(r => r.articles);
      if (!ok.length) return json({ articles: [], source: "error" }, { status: 200 });
      return json(
        { articles: mezclar(ok), source: "mezcla", idiomas: IDIOMAS_MEZCLA },
        { status: 200, cache: CACHE_MEZCLA }
      );
    }

    // ── Un solo idioma ─────────────────────────────────────────────────────
    if (!TERMINOS[lang]) return json({ error: "Idioma no válido" }, { status: 400 });
    const r = await consultar(apiKey, lang, cat, libre);
    if (!r) return json({ error: "Categoría no válida" }, { status: 400 });
    if (r.error) {
      return json(
        { articles: [], source: r.error === 429 ? "cuota-agotada" : "error" },
        { status: 200, cache: r.error === 429 ? 300 : 0 }
      );
    }
    return json(
      { articles: r.articles, source: "gnews" },
      { status: 200, cache: CACHE_IDIOMA }
    );
  } catch {
    return json({ articles: [], source: "error" }, { status: 200 });
  }
}
