// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Tests de integridad de datos
//  Automatizan las comprobaciones que hasta ahora se hacían a mano cada vez que
//  entraban clasificaciones nuevas: posiciones correlativas, puntos ordenados y
//  coherentes con el calendario, nada duplicado y searchData sincronizado.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { STANDINGS_DATA, CHAMPIONS_HISTORY, CHAMPIONSHIP_HISTORY } from "../standings.js";
import { SUB_STANDINGS_DATA, MULTI_CHAMP } from "../subChampionships.js";
import { SEARCH_DATA } from "../searchData.js";
import { SERIES_KEY, SERIES_CLASS } from "../seriesKeys.js";
import { CIRCUITS, CATEGORIES, TYPE_TAGS, circuitSummary } from "../circuits.js";
import { CATS, NEWS } from "../news.js";
import { IDIOMAS, IDIOMAS_MEZCLA, esIdiomaValido, idiomaPorDefecto } from "../idiomas.js";
import { interpolar } from "../../i18n/contexto.js";
import es from "../../i18n/locales/es.js";
import en from "../../i18n/locales/en.js";
import italiano from "../../i18n/locales/it.js";
import fr from "../../i18n/locales/fr.js";
import de from "../../i18n/locales/de.js";
import pt from "../../i18n/locales/pt.js";
import { readFileSync } from "node:fs";

const DICCIONARIOS = { es, en, it: italiano, fr, de, pt };

const TODAS = { ...STANDINGS_DATA, ...SUB_STANDINGS_DATA };
const conPilotos = Object.entries(TODAS).filter(([, d]) => d.drivers?.length);
const norm = (n) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Carreras por ronda: sin esto el techo de puntos sale mal en las series que
// disputan dos o tres mangas por fin de semana.
const CARRERAS_POR_RONDA = {
  imsa: 1, gtws: 2, worldsbk: 3, dtm: 2, supercars: 3,
  f2: 2, f3: 2, frec: 2, f1_academy: 2, rookies_cup: 2,
  motoamerica: 2, bsb: 3, mxgp: 2,
};
const carrerasDe = (k) =>
  CARRERAS_POR_RONDA[k] ?? (k.startsWith("f4_") ? 3 : k.startsWith("porsche_") ? 2 : 1);

describe("clasificaciones", () => {
  // En resistencia la tripulación comparte puesto (1, 1, 1, 2, 2…). Compartirlo
  // exige los mismos puntos, y el siguiente no puede saltarse a nadie: es el de
  // después o, si hay coches empatados, a lo sumo tantos más como compartían.
  it.each(conPilotos)("%s · los puestos van en orden desde el 1, y solo los comparte quien empata", (_k, d) => {
    expect(d.drivers[0].pos).toBe(1);
    const mal = d.drivers.slice(1).flatMap((x, i) => {
      const a = d.drivers[i];
      const comparten = d.drivers.filter((y) => y.pos === a.pos).length;
      const bien = x.pos === a.pos ? x.pts === a.pts : x.pos > a.pos && x.pos <= a.pos + comparten;
      return bien ? [] : [`${a.pos} ${a.name} (${a.pts}) → ${x.pos} ${x.name} (${x.pts})`];
    });
    expect(mal).toEqual([]);
  });

  it.each(conPilotos)("%s · sin pilotos repetidos", (_k, d) => {
    const nombres = d.drivers.map((x) => norm(x.name));
    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it.each(conPilotos)("%s · puntos en orden descendente", (_k, d) => {
    const pts = d.drivers.filter((x) => x.pts != null).map((x) => x.pts);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
  });

  // Al entrar en playoffs, NASCAR reinicia a los clasificados con una base
  // fija y su marcador deja de ser acumulativo: el líder de Trucks aparece con
  // 2100 tras 19 carreras. No es un error, así que el techo suma esa base.
  const BASE_PLAYOFF = { trucks: 2000, xfinity: 2000, nascar: 2000 };

  it.each(conPilotos)("%s · el líder no supera el máximo del calendario", (k, d) => {
    const conPts = d.drivers.filter((x) => x.pts != null);
    if (!conPts.length) return;
    const porVictoria = d.scoring?.rows?.[0]?.pts || 25;
    const techo = (BASE_PLAYOFF[k] || 0) + (d.done || 1) * (porVictoria * carrerasDe(k) + 10);
    expect(conPts[0].pts).toBeLessThanOrEqual(techo);
  });

  it.each(conPilotos)("%s · el reinicio de playoffs no baja del suelo esperado", (k, d) => {
    // La otra cara de la excepción anterior: si una serie con reinicio muestra
    // al líder por debajo de la base, es que la tabla es de antes del playoff
    // y está mezclando dos sistemas de puntos.
    const base = BASE_PLAYOFF[k];
    const conPts = d.drivers.filter((x) => x.pts != null);
    if (!base || !conPts.length) return;
    const enPlayoff = conPts.filter((x) => x.pts >= base);
    if (!enPlayoff.length) return;            // playoffs aún sin empezar
    expect(enPlayoff.length, `${k}: clasificados`).toBeLessThanOrEqual(16);
    expect(conPts[0].pts, `${k}: líder`).toBeGreaterThanOrEqual(base);
  });

  // Una victoria es también un podio: si hay más victorias que podios, una de
  // las dos columnas se quedó sin actualizar. Pasó con Antonelli en F1.
  it.each(conPilotos)("%s · nadie tiene más victorias que podios", (_k, d) => {
    const imposibles = d.drivers
      .filter((x) => (x.wins ?? 0) > (x.podiums ?? 0))
      .map((x) => `${x.name}: ${x.wins}v / ${x.podiums}p`);
    expect(imposibles).toEqual([]);
  });

  it.each(conPilotos)("%s · todos los pilotos tienen nombre y bandera", (_k, d) => {
    for (const p of d.drivers) {
      expect(p.name?.trim()).toBeTruthy();
      expect(p.flag?.trim()).toBeTruthy();
    }
  });

  it.each(conPilotos)("%s · los puntos son número o null, nunca NaN", (_k, d) => {
    for (const p of d.drivers) {
      expect(p.pts === null || Number.isFinite(p.pts)).toBe(true);
    }
  });

  it("las rondas disputadas nunca superan las del calendario", () => {
    for (const [k, d] of Object.entries(TODAS)) {
      if (d.done != null && d.rounds != null) {
        expect(d.done, k).toBeLessThanOrEqual(d.rounds);
      }
    }
  });
});

describe("equipos", () => {
  const conEquipos = Object.entries(TODAS).filter(([, d]) => d.teams?.length);

  it.each(conEquipos)("%s · posiciones correlativas y puntos ordenados", (_k, d) => {
    expect(d.teams.map((x) => x.pos)).toEqual(d.teams.map((_, i) => i + 1));
    const pts = d.teams.filter((x) => x.pts != null).map((x) => x.pts);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
  });
});

describe("mapa de series", () => {
  it("cada serie de SERIES_KEY apunta a una clasificación existente", () => {
    for (const [serie, key] of Object.entries(SERIES_KEY)) {
      expect(STANDINGS_DATA[key], `${serie} → ${key}`).toBeDefined();
    }
  });

  it("cada sub-campeonato de MULTI_CHAMP tiene datos", () => {
    for (const [serie, conf] of Object.entries(MULTI_CHAMP)) {
      for (const sub of conf.subs) {
        const key = conf.standingsKey[sub];
        expect(key, `${serie} · ${sub} sin clave`).toBeTruthy();
        expect(SUB_STANDINGS_DATA[key] || STANDINGS_DATA[key], `${serie} · ${sub}`).toBeDefined();
        expect(conf.colors[sub], `${serie} · ${sub} sin color`).toBeTruthy();
      }
    }
  });

  it("no queda ningún palmarés inalcanzable desde la interfaz", () => {
    const alcanzables = new Set(Object.values(SERIES_KEY));
    const huerfanos = Object.keys(CHAMPIONS_HISTORY).filter((k) => !alcanzables.has(k));
    expect(huerfanos).toEqual([]);
  });

  it("toda serie de SERIES_KEY declara su clase técnica", () => {
    for (const serie of Object.keys(SERIES_KEY)) {
      expect(SERIES_CLASS[serie], serie).toBeTruthy();
    }
  });

  it("la evolución de campeonato apunta a series reales", () => {
    const validas = new Set([...Object.keys(STANDINGS_DATA), ...Object.keys(SUB_STANDINGS_DATA)]);
    for (const k of Object.keys(CHAMPIONSHIP_HISTORY)) {
      expect(validas.has(k), k).toBe(true);
    }
  });
});

describe("palmarés", () => {
  it("los años van de más reciente a más antiguo y no se repiten", () => {
    for (const [k, lista] of Object.entries(CHAMPIONS_HISTORY)) {
      const anios = lista.map((c) => c.y);
      expect(anios, k).toEqual([...anios].sort((a, b) => b - a));
      expect(new Set(anios).size, k).toBe(anios.length);
    }
  });

  it("cada temporada tiene año, piloto y equipo", () => {
    for (const [k, lista] of Object.entries(CHAMPIONS_HISTORY)) {
      for (const c of lista) {
        expect(Number.isInteger(c.y), `${k} ${c.y}`).toBe(true);
        expect(c.d?.trim(), `${k} ${c.y}`).toBeTruthy();
        expect(c.t?.trim(), `${k} ${c.y}`).toBeTruthy();
      }
    }
  });
});

describe("searchData", () => {
  it("no hay códigos de piloto duplicados", () => {
    const codigos = SEARCH_DATA.filter((x) => x.code).map((x) => x.code);
    const dup = [...new Set(codigos.filter((c, i) => codigos.indexOf(c) !== i))];
    expect(dup).toEqual([]);
  });

  it("las categorías de primer nivel están sincronizadas con sus clasificaciones", () => {
    const CATS = { FormulaE: "formula_e", Moto3: "moto3", IMSA: "imsa", GTWS: "gtws", PorscheCup: "porsche_cup" };
    for (const [ui, key] of Object.entries(CATS)) {
      const enFicha = new Set(
        SEARCH_DATA.filter((x) => x.type === "piloto" && x.cat === ui).map((x) => norm(x.name))
      );
      // Una fila de coche («Estre / Vanthoor»): cada piloto, su ficha.
      const faltan = STANDINGS_DATA[key].drivers
        .filter((d) => !d.name.split("/").every((n) => enFicha.has(norm(n.trim()))));
      expect(faltan.map((d) => d.name), ui).toEqual([]);
    }
  });

  it("toda entrada tiene tipo y nombre", () => {
    for (const e of SEARCH_DATA) {
      expect(["piloto", "equipo", "circuito"]).toContain(e.type);
      expect((e.name || e.team || "").trim()).toBeTruthy();
    }
  });
});

describe("noticias", () => {
  const proxySrc = readFileSync(new URL("../../../api/news.js", import.meta.url), "utf8");
  const tablaTerminos = proxySrc.slice(
    proxySrc.indexOf("const TERMINOS"),
    proxySrc.indexOf("\n};", proxySrc.indexOf("const TERMINOS"))
  );

  // El proxy rechaza lo que no esté en su lista blanca: si el Feed ofrece una
  // categoría o un idioma que allí no existe, esa pestaña devolvería 400.
  it("cada idioma del Feed tiene su tabla de términos en el proxy", () => {
    for (const { code } of IDIOMAS) {
      expect(new RegExp(`\\n\\s{2}${code}:\\s*\\{`).test(tablaTerminos),
        `idioma ${code} falta en api/news.js`).toBe(true);
    }
  });

  it("cada idioma cubre todas las categorías del Feed", () => {
    for (const { code } of IDIOMAS) {
      const desde = tablaTerminos.indexOf(`\n  ${code}: {`);
      const bloque = tablaTerminos.slice(desde, tablaTerminos.indexOf("},", desde));
      for (const cat of CATS) {
        expect(bloque.includes(`${cat}:`), `${cat} falta en el idioma ${code}`).toBe(true);
      }
    }
  });

  it("los idiomas de la mezcla están entre los ofrecidos", () => {
    for (const code of IDIOMAS_MEZCLA) {
      expect(IDIOMAS.map(i => i.code), `${code} no está en IDIOMAS`).toContain(code);
    }
  });

  // La mezcla cuesta una petición por idioma cada vez que caduca. Con 100
  // peticiones/día en el plan gratuito, un TTL corto agotaría la cuota sola.
  it("las cachés del proxy caben en la cuota gratuita", () => {
    const seg = (n) => Number(new RegExp(`const ${n} = (\\d+)`).exec(proxySrc)?.[1]);
    const cacheIdioma = seg("CACHE_IDIOMA");
    const cacheMezcla = seg("CACHE_MEZCLA");
    expect(cacheIdioma).toBeGreaterThanOrEqual(900);
    expect(cacheMezcla).toBeGreaterThanOrEqual(3600);
    const peticionesMezclaAlDia = (86400 / cacheMezcla) * IDIOMAS_MEZCLA.length;
    expect(peticionesMezclaAlDia, "la mezcla sola agotaría la cuota").toBeLessThanOrEqual(50);
  });

  it("el proxy lee la clave del servidor, nunca del bundle", () => {
    const proxy = readFileSync(new URL("../../../api/news.js", import.meta.url), "utf8");
    // Se ignoran los comentarios: solo importa qué hace el código.
    const codigo = proxy.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(codigo).toContain("process.env.GNEWS_API_KEY");
    // import.meta.env y process.env.VITE_* son mecanismos de cliente: si
    // aparecen aquí, la clave acabaría incrustada en el bundle.
    expect(/import\.meta\.env|process\.env\.VITE_/.test(codigo)).toBe(false);
  });

  it("el cliente no incrusta la clave en producción", () => {
    const servicio = readFileSync(new URL("../../services/newsService.js", import.meta.url), "utf8");
    const codigo = servicio.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    // La llamada directa con clave solo puede existir tras comprobar !PROD.
    expect(codigo).toContain("import.meta.env.PROD");
    expect(codigo).toContain("usaProxy");
  });

  it("los idiomas tienen código, etiqueta y bandera sin repetir", () => {
    const codigos = IDIOMAS.map(i => i.code);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const i of IDIOMAS) {
      expect(i.code, "código de dos letras").toMatch(/^[a-z]{2}$/);
      expect(i.label?.trim()).toBeTruthy();
      expect(i.flag?.trim()).toBeTruthy();
      expect(esIdiomaValido(i.code)).toBe(true);
    }
    expect(esIdiomaValido("xx")).toBe(false);
  });

  it("el idioma por defecto siempre es uno soportado", () => {
    expect(IDIOMAS.map(i => i.code)).toContain(idiomaPorDefecto());
  });

  it("las noticias curadas usan categorías conocidas", () => {
    for (const n of NEWS) {
      expect(CATS, `noticia ${n.id}`).toContain(n.cat);
      expect(n.title?.trim(), `noticia ${n.id}`).toBeTruthy();
    }
  });
});

describe("circuitos", () => {
  it("no hay identificadores repetidos", () => {
    const ids = CIRCUITS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("las coordenadas son válidas", () => {
    for (const c of CIRCUITS) {
      expect(Math.abs(c.lat), c.id).toBeLessThanOrEqual(90);
      expect(Math.abs(c.lon), c.id).toBeLessThanOrEqual(180);
      expect(c.lat !== 0 || c.lon !== 0, `${c.id} en la isla nula`).toBe(true);
    }
  });

  it("categorías y etiquetas existen y no se repiten", () => {
    for (const c of CIRCUITS) {
      expect(c.categories.length, c.id).toBeGreaterThan(0);
      expect(new Set(c.categories).size, c.id).toBe(c.categories.length);
      for (const cat of c.categories) expect(CATEGORIES[cat], `${c.id} → ${cat}`).toBeDefined();
      for (const t of c.tags) expect(TYPE_TAGS[t], `${c.id} → ${t}`).toBeDefined();
    }
  });

  it("todos tienen nombre, país y ciudad", () => {
    for (const c of CIRCUITS) {
      expect(c.name?.trim(), c.id).toBeTruthy();
      expect(c.country?.trim(), c.id).toBeTruthy();
      expect(c.city?.trim(), c.id).toBeTruthy();
    }
  });

  it("circuitSummary devuelve texto en todos los idiomas", () => {
    for (const [code, dict] of Object.entries(DICCIONARIOS)) {
      const t = (k, vars) => interpolar(dict[k] ?? es[k] ?? k, vars);
      for (const c of CIRCUITS) {
        const s = circuitSummary(c, t, code);
        expect(typeof s, `${code} · ${c.id}`).toBe("string");
        expect(s.length, `${code} · ${c.id}`).toBeGreaterThan(30);
        // Si quedara un marcador sin sustituir sería un error de la plantilla.
        expect(s, `${code} · ${c.id}`).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it("cada categoría del mapa tiene al menos un circuito", () => {
    for (const cat of Object.keys(CATEGORIES)) {
      const n = CIRCUITS.filter((c) => c.categories.includes(cat)).length;
      expect(n, `${cat} sin circuitos`).toBeGreaterThan(0);
    }
  });
});
