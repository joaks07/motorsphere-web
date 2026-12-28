// Cada pantalla se carga bajo demanda con React.lazy, así que un error de
// importación —un export que ya no existe, un ciclo, un fichero vacío— no se
// ve hasta que alguien abre esa pantalla en el navegador. Aquí se importan
// todas de golpe: si una no carga o no exporta un componente, salta el test.
//
// No hace falta jsdom: no se renderiza nada, solo se comprueba que el módulo
// se evalúa y que su export por defecto es un componente.
import { describe, it, expect } from "vitest";

const PANTALLAS = {
  Standings:  () => import("../screens/Standings.jsx"),
  Explore:    () => import("../screens/Explore.jsx"),
  Calendar:   () => import("../screens/Calendar.jsx"),
  TV:         () => import("../screens/TV.jsx"),
  Feed:       () => import("../screens/Feed.jsx"),
  Lab:        () => import("../screens/Lab.jsx"),
  Fantasy:    () => import("../screens/Fantasy.jsx"),
  Games:      () => import("../screens/Games.jsx"),
};

// Piezas de pantalla sin export por defecto: se comprueba que estén.
const PIEZAS = {
  FantasyLeagues: [() => import("../screens/FantasyLeagues.jsx"), ["BarraPartida", "BarraLiga", "TablaLiga", "EquiposRivales", "Pestanas", "usePestanasDeLiga"]],
  FantasyMercado: [() => import("../screens/FantasyMercado.jsx"), ["default", "useMercadoLiga"]],
};

const HOOKS = {
  useFantasyTeam:    () => import("../useFantasyTeam.js"),
  useWeekendFantasy: () => import("../useWeekendFantasy.js"),
  useMinigame:       () => import("../useMinigame.js"),
  useAlineacionServidor: () => import("../useAlineacionServidor.js"),
  useLeagues:        () => import("../useLeagues.js"),
  usePrefs:          () => import("../usePrefs.js"),
};

describe("pantallas", () => {
  it.each(Object.entries(PANTALLAS))("%s se importa y exporta un componente", async (nombre, carga) => {
    const mod = await carga();
    expect(typeof mod.default, nombre).toBe("function");
  });
});

describe("piezas de pantalla", () => {
  it.each(Object.entries(PIEZAS))("%s exporta sus piezas", async (nombre, [carga, piezas]) => {
    const mod = await carga();
    for (const p of piezas) expect(typeof mod[p], `${nombre}.${p}`).toBe("function");
  });
});

describe("hooks de estado", () => {
  it.each(Object.entries(HOOKS))("%s exporta al menos una función", async (nombre, carga) => {
    const mod = await carga();
    const fns = Object.values(mod).filter(v => typeof v === "function");
    expect(fns.length, nombre).toBeGreaterThan(0);
  });
});

describe("módulos de datos", () => {
  // Los ficheros de datos son los que más se tocan, y uno truncado deja la app
  // en blanco sin que ningún otro test se entere.
  const DATOS = {
    calendar:        [() => import("../../data/calendar.js"), "UPCOMING_RACES"],
    standings:       [() => import("../../data/standings.js"), "STANDINGS_DATA"],
    searchData:      [() => import("../../data/searchData.js"), "SEARCH_DATA"],
    driverProfiles:  [() => import("../../data/driverProfiles.js"), "DRIVER_PROFILES"],
    raceResults:     [() => import("../../data/raceResults.js"), "RACE_RESULTS_2026"],
    minigames:       [() => import("../../data/minigames.js"), "SERIES_JUEGO"],
    fantasy:         [() => import("../../data/fantasy.js"), "FANTASY_RULES"],
    weekendFantasy:  [() => import("../../data/weekendFantasy.js"), "WEEKEND_RULES"],
    temporadaActual: [() => import("../../data/temporadaActual.js"), "TEMPORADA"],
  };

  it.each(Object.entries(DATOS))("%s carga y no está vacío", async (nombre, [carga, clave]) => {
    const mod = await carga();
    expect(Object.keys(mod).length, nombre).toBeGreaterThan(0);
    const v = mod[clave];
    expect(v, `${nombre}.${clave}`).toBeDefined();
    if (Array.isArray(v)) expect(v.length, nombre).toBeGreaterThan(0);
    else if (v && typeof v === "object") expect(Object.keys(v).length, nombre).toBeGreaterThan(0);
  });
});

describe("la temporada de ahora, desde su clasificación", () => {
  const cargar = async () => {
    const [{ temporadaEnTabla, esLider, filaDe, TEMPORADA }, { textoDeTemporada }, { STANDINGS_DATA }, { SEARCH_DATA }, { temporadaDeDatos }] = await Promise.all([
      import("../../data/temporadaActual.js"), import("../../data/carreraVerificada.js"), import("../../data/standings.js"),
      import("../../data/searchData.js"), import("../../data/temporadaDeDatos.js")]);
    const texto = (ficha) => { const [f] = temporadaEnTabla(ficha, "F1"); return f ? textoDeTemporada(f) : ""; };
    const fichaDe = (nombre) => SEARCH_DATA.find((x) => x.type === "piloto" && x.name === nombre);
    return { texto, fichaDe, esLider, filaDe, TEMPORADA, STANDINGS_DATA, temporadaDeDatos };
  };

  it("el líder es líder mientras se corre; cerrada la temporada, es el campeón", async () => {
    const { esLider, filaDe, TEMPORADA, temporadaDeDatos } = await cargar();
    const fila = filaDe("ANT", "F1");
    expect(fila?.pos).toBe(1);
    expect(esLider("ANT", "F1")).toBe(temporadaDeDatos(fila.serie) >= TEMPORADA);
  });

  it("resuelve al piloto por su propia categoría, no por la que se pase", async () => {
    // Se abre una ficha de Moto3 desde el selector puesto en F1: tiene que
    // encontrarlo igual, si no la ficha saldría vacía.
    const { texto, fichaDe, STANDINGS_DATA } = await cargar();
    const lider = STANDINGS_DATA.moto3.drivers[0];
    expect(texto(fichaDe(lider.name))).toContain(`${lider.pts} pts`);
  });

  it("quien no compite no tiene temporada", async () => {
    const { texto } = await cargar();
    expect(texto({ code: "XXX", name: "Nadie" })).toBe("");
  });

  it("no menciona victorias cuando son cero", async () => {
    const { texto, fichaDe, STANDINGS_DATA } = await cargar();
    const sinNada = STANDINGS_DATA.f1.drivers.find((d) => d.wins === 0 && d.pts != null && fichaDe(d.name));
    expect(sinNada, "hace falta un piloto sin victorias").toBeTruthy();
    expect(texto(fichaDe(sinNada.name))).toMatch(/pts$/);
  });
});

// Los códigos de invitación los genera ahora el servidor (crear_liga, en la
// migración 20261115_modelo_fantasy.sql): la comprobación de su alfabeto está
// en el CHECK de la tabla liga y en supabase/probar-migracion.mjs.
