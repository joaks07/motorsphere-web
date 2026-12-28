// Ida y vuelta entre la alineación de la app y las filas de Supabase. Si esto
// falla, lo que se guarda en el servidor no es lo que el usuario alineó, o una
// liga puntúa a sus miembros con otro equipo.
import { describe, it, expect } from "vitest";
import {
  buildFantasyAssets, sugerirAlineacion, alineacionParaServidor, lineupDesdeCodigos,
  historialDesdeServidor, mezclarHistorial, alineacionEnJornada, validateLineup,
} from "../fantasy.js";
import {
  buildWeekends, buildEntrants, alineacionGlobalParaServidor, alineacionGlobalDesdeCodigos, validarAlineacion,
  findesDeCategorias, categoriasJugables, resultadosOficiales, catalogoDeCategorias, temporadaActiva, puntuarPiloto, carrerasDe,
} from "../weekendFantasy.js";
import { codigoPiloto, codigoEscuderia, esPersonalizada, formatoDe } from "../codigosFantasy.js";
import { puntuarMiembro, detalleMiembro, factorPopularidad, popularidadDeLiga, resumenDeTemporada } from "../ligas.js";

const HOY = Date.UTC(2026, 10, 15, 12);
const assets = buildFantasyAssets(HOY);
const sugerida = sugerirAlineacion(assets);
const jornada = (n) => assets.jornadas.find(j => j.ronda === n);

describe("códigos", () => {
  it("un piloto es una persona, sin tildes ni mayúsculas", () => {
    expect(codigoPiloto("Sergio Pérez")).toBe(codigoPiloto("sergio perez"));
  });
  it("una escudería es la de su categoría", () => {
    expect(codigoEscuderia("elms", "AF Corse")).not.toBe(codigoEscuderia("wec", "AF Corse"));
  });
});

describe("Fantasy de F1 ↔ servidor", () => {
  it("cada jornada con fecha conoce su fin de semana", () => {
    expect(jornada(21).finde).toBe("2026-11-22");
  });

  it("lo que se manda son cinco pilotos, dos escuderías y el capitán", () => {
    const e = alineacionParaServidor(sugerida, assets);
    expect(e.pilotos).toHaveLength(5);
    expect(e.escuderias).toHaveLength(2);
    expect(e.pilotos).toContain(e.capitan);
  });

  it("una alineación incompleta no se manda", () => {
    expect(alineacionParaServidor({ ...sugerida, P1: null }, assets)).toBeNull();
  });

  it("de vuelta, es la misma alineación y sigue siendo válida", () => {
    const vuelta = lineupDesdeCodigos(alineacionParaServidor(sugerida, assets), assets);
    expect(validateLineup(vuelta, assets).ok).toBe(true);
    const ids = (l) => Object.entries(l).filter(([k]) => k !== "capitan").map(([, v]) => v).sort();
    expect(ids(vuelta)).toEqual(ids(sugerida));
    expect(vuelta.capitan).toBe(sugerida.capitan);
  });

  it("una fila del servidor cuenta en su jornada y en las siguientes, no en las anteriores", () => {
    const fila = { fecha_domingo: jornada(21).finde, ...alineacionParaServidor(sugerida, assets) };
    const h = historialDesdeServidor([fila], assets);
    expect(alineacionEnJornada(h, jornada(20))).toBeNull();
    expect(alineacionEnJornada(h, jornada(21))).not.toBeNull();
    expect(alineacionEnJornada(h, jornada(22))).not.toBeNull();
  });

  it("al mezclar, en las jornadas que conoce manda el servidor y lo demás se conserva", () => {
    const remoto = historialDesdeServidor([{ fecha_domingo: jornada(21).finde, ...alineacionParaServidor(sugerida, assets) }], assets);
    const otraLocal = { desde: jornada(20).cierre + 5, lineup: { ...sugerida, P5: null }, valida: false };
    const viejaLocal = { desde: jornada(18).cierre - 5, lineup: sugerida, valida: true };
    const m = mezclarHistorial([viejaLocal, otraLocal], remoto, assets);
    expect(m).toContain(viejaLocal);
    expect(m).not.toContain(otraLocal);
    expect(m).toHaveLength(2);
  });

  it("una liga de F1 puntúa a un miembro con sus filas", () => {
    const fila = { fecha_domingo: jornada(19).finde, ...alineacionParaServidor(sugerida, assets) };
    if (!fila.fecha_domingo) return;   // la jornada 19 sin fecha en el calendario
    const p = puntuarMiembro("f1", [fila]);
    // El equipo sigue en las jornadas siguientes: puntúa en la 19 y en las que
    // ya tengan resultado después.
    const conResultado = assets.jornadas.filter(j => j.ronda >= 19 && j.resultado != null).length;
    expect(p.jugadas).toBe(conResultado);
    expect(Number.isFinite(p.puntos)).toBe(true);
  });
});

describe("Fantasy global ↔ servidor", () => {
  const w = buildWeekends().find(x => x.id === "2026-11-01");
  const entrants = buildEntrants(w, { soloInscritos: false });
  const pilotos = entrants.pilotos.filter((p, i, l) => l.findIndex(q => q.codigo === p.codigo) === i).slice(0, 5).map(p => p.id);
  const lineup = { pilotos, equipos: entrants.equipos.slice(0, 2).map(e => e.id), capitan: pilotos[0] };

  it("ida y vuelta con los mismos elegidos", () => {
    const e = alineacionGlobalParaServidor(lineup, entrants);
    expect(e.pilotos).toHaveLength(5);
    expect(alineacionGlobalDesdeCodigos(e, entrants)).toEqual(lineup);
  });

  it("el mismo piloto en dos categorías no puede ocupar dos plazas", () => {
    const porCodigo = {};
    for (const p of entrants.pilotos) (porCodigo[p.codigo] ||= []).push(p.id);
    const doble = Object.values(porCodigo).find(l => l.length > 1);
    if (!doble) return;   // nadie corre dos categorías ese fin de semana
    const v = validarAlineacion({ ...lineup, pilotos: [...doble.slice(0, 2), ...pilotos.slice(2)] }, entrants);
    expect(v.errores.some(x => /mismo piloto/.test(x.msg))).toBe(true);
  });

  it("una liga Global solo puntúa los fines de semana con resultado oficial", () => {
    const fila = { fecha_domingo: "2026-11-01", ...alineacionGlobalParaServidor(lineup, entrants) };
    const p = puntuarMiembro("global", [fila]);
    expect(p.jugadas).toBe(1);
    expect(puntuarMiembro("global", [{ ...fila, fecha_domingo: "2027-04-18" }]).jugadas).toBe(0);
  });
});

describe("ley del mercado", () => {
  it("lo normal no penaliza; lo que pasa de lo normal, sí", () => {
    // Liga de 4 en F1: 4 × 5 / 22 ≈ 0,9 por piloto, así que 1 es normal.
    expect(factorPopularidad(1, 4, 5, 22)).toBe(1);
    expect(factorPopularidad(3, 4, 5, 22)).toBe(1.5);
    // El mismo caso en una parrilla de cien: igual de grave.
    expect(factorPopularidad(3, 4, 5, 100)).toBe(1.5);
    // Con muchos equipos en una parrilla pequeña, coincidir es lo normal.
    expect(factorPopularidad(4, 20, 5, 22)).toBe(1);   // normal: 20 × 5 / 22 ≈ 4,5
    expect(factorPopularidad(10, 20, 5, 22)).toBeCloseTo(1 + 0.25 * (10 - 100 / 22), 5);
  });

  it("en una liga con mercado, lo que llevan todos puntúa menos", () => {
    const w = findesDeCategorias(buildWeekends(), ["motogp"]).find(x => Object.keys(resultadosOficiales(x)).length);
    const e = buildEntrants(w, { soloInscritos: false });
    const p = e.pilotos.slice(0, 5).map(a => a.id);
    const fila = { fecha_domingo: w.id, ...alineacionGlobalParaServidor({ pilotos: p, equipos: e.equipos.slice(0, 2).map(a => a.id), capitan: p[0] }, e) };
    const solo = detalleMiembro("l_motogp", [fila], ["motogp"]);
    // Cinco miembros con el mismo equipo exacto.
    const todos = Array.from({ length: 5 }, () => fila);
    const conLey = detalleMiembro("l_motogp", [fila], ["motogp"], popularidadDeLiga(todos));
    expect(solo.puntos).toBeGreaterThan(0);
    expect(conLey.puntos).toBeLessThan(solo.puntos);
    expect(conLey.jornadas[0].elegidos.some(x => x.factor > 1)).toBe(true);
  });
});

describe("mercado", () => {
  it("el catálogo pone nombre a los códigos del servidor, con los de F1 y escuderías", () => {
    const fichas = catalogoDeCategorias(["f1"]);
    const max = fichas.get(codigoPiloto("Max Verstappen"));
    expect(max?.tipo).toBe("driver");
    expect(max?.claveSerie).toBe("f1");
    expect([...fichas.values()].filter(f => f.tipo === "constructor").length).toBeGreaterThanOrEqual(10);
    expect(catalogoDeCategorias(null).size).toBe(0);
  });
});

describe("ligas con categorías elegidas", () => {
  it("la modalidad de una liga personalizada se reconoce y juega por fin de semana", () => {
    expect(esPersonalizada("l_abc234")).toBe(true);
    expect(esPersonalizada("global")).toBe(false);
    expect(formatoDe("l_abc234")).toBe("finde");
    expect(formatoDe("f1")).toBe("f1");
  });

  it("solo quedan los fines de semana y las carreras de sus categorías", () => {
    const todos = buildWeekends();
    const motos = findesDeCategorias(todos, ["motogp"]);
    expect(motos.length).toBeGreaterThan(0);
    expect(motos.length).toBeLessThan(todos.length);
    for (const w of motos) {
      expect(w.series).toEqual(["motogp"]);
      expect(w.eventos.every(e => e.claveSerie === "motogp")).toBe(true);
      // El cierre es el del fin de semana entero, el mismo que aplica el servidor.
      expect(w.cierre).toBe(todos.find(x => x.id === w.id).cierre);
    }
    expect(findesDeCategorias(todos, null)).toBe(todos);
  });

  it("en sus fines de semana solo se puede fichar de esas categorías", () => {
    const w = findesDeCategorias(buildWeekends(), ["motogp"])[0];
    const e = buildEntrants(w, { soloInscritos: false });
    expect(e.pilotos.length).toBeGreaterThan(0);
    expect([...e.pilotos, ...e.equipos].every(a => a.claveSerie === "motogp")).toBe(true);
  });

  it("las categorías que se pueden elegir dicen cuáles puntúan solas", () => {
    const c = categoriasJugables();
    expect(c.find(x => x.clave === "f1")?.auto).toBe(true);
    expect(c.find(x => x.clave === "dtm")?.auto).toBe(true);
    expect(c.find(x => x.clave === "gtws")?.auto).toBe(true);
    // Desde diciembre de 2026, todas.
    expect(c.every(x => x.auto)).toBe(true);
  });

  it("una liga de MotoGP puntúa la carrera de MotoGP y nada más", () => {
    const w = findesDeCategorias(buildWeekends(), ["motogp"]).find(x => x.id === "2026-11-01")
      || findesDeCategorias(buildWeekends(), ["motogp"]).find(x => Object.keys(resultadosOficiales(x)).length);
    const e = buildEntrants(w, { soloInscritos: false });
    const p = e.pilotos.slice(0, 5).map(a => a.id);
    const fila = { fecha_domingo: w.id, ...alineacionGlobalParaServidor({ pilotos: p, equipos: e.equipos.slice(0, 2).map(a => a.id), capitan: p[0] }, e) };
    const d = detalleMiembro("l_motogp", [fila], ["motogp"]);
    expect(d.jugadas).toBe(1);
    expect(d.jornadas[0].elegidos).toHaveLength(7);
    expect(d.jornadas[0].elegidos.filter(x => x.capitan)).toHaveLength(1);
    // Con la liga de DTM, ese fin de semana no existe: no cuenta.
    expect(detalleMiembro("l_dtmdtm", [fila], ["dtm"]).jornadas.every(j => j.id !== w.id)).toBe(true);
  });
});

describe("temporadas", () => {
  it("en diciembre, con 2026 cerrada, ya se juega 2027", () => {
    expect(temporadaActiva(Date.UTC(2026, 10, 21))).toBe(2026);
    expect(temporadaActiva(Date.UTC(2026, 11, 10))).toBe(2027);
  });

  it("la clasificación de una liga empieza cada temporada de cero", () => {
    const jornadas = [
      { id: "2026-11-29", cierre: 0, total: 30 }, { id: "2026-12-06", cierre: 0, total: 20 },
      { id: "2027-03-14", cierre: 0, total: 12 }, { id: "2027-03-21", cierre: 0, total: null },
    ];
    expect(resumenDeTemporada(jornadas, 2026)).toEqual({ puntos: 50, jugadas: 2 });
    expect(resumenDeTemporada(jornadas, 2027)).toEqual({ puntos: 12, jugadas: 1 });
  });
});

describe("resultados por país", () => {
  const finde = (id) => buildWeekends().find(w => w.id === id);
  it("una serie que nombra la ronda por país casa con su circuito", () => {
    const w = finde("2026-06-28");
    const ev = w.eventos.find(e => e.claveSerie === "rookies_cup");
    expect(resultadosOficiales(w)[ev.key]?.carreras).toHaveLength(2);
  });
  it("si el calendario no trae todas las rondas de ese país, no se adivina", () => {
    // WorldSBK corrió dos veces en España en 2026 y el calendario solo trae Jerez.
    const w = finde("2026-10-18");
    const ev = w.eventos.find(e => e.claveSerie === "worldsbk");
    expect(resultadosOficiales(w)[ev.key]).toBeUndefined();
  });
  it("WorldSBK y Rookies ya puntúan solas en las ligas", () => {
    const c = categoriasJugables();
    expect(c.find(x => x.clave === "worldsbk")?.auto).toBe(true);
    expect(c.find(x => x.clave === "rookies_cup")?.auto).toBe(true);
  });
});

describe("puntuación ampliada por fin de semana", () => {
  it("una carrera oficial de F1 trae sprint, pole y vuelta rápida, y puntúan", () => {
    const w = buildWeekends().find(x => x.series.includes("f1") && Object.values(resultadosOficiales(x)).some(r => r.pole?.length));
    expect(w).toBeTruthy();
    const ev = w.eventos.find(e => e.claveSerie === "f1");
    const r = resultadosOficiales(w)[ev.key];
    const e = buildEntrants(w, { soloInscritos: false });
    const poleman = e.pilotos.find(p => p.claveSerie === "f1" && r.pole.includes(p.nombre));
    const detalle = puntuarPiloto(poleman, resultadosOficiales(w), w).detalle.map(d => d.concepto);
    expect(detalle).toContain("Pole");
  });
});

describe("emparejar rondas con el calendario", () => {
  const finde = (id) => buildWeekends().find(w => w.id === id);
  const deSerie = (w, s) => w.eventos.find(e => e.claveSerie === s);
  it("dos rondas en el mismo país no se juntan: Sanya es una carrera, no tres", () => {
    const w = finde("2026-06-21");
    expect(carrerasDe(resultadosOficiales(w)[deSerie(w, "formula_e").key])).toHaveLength(1);
  });
  it("«F2 Italia» encuentra la ronda de Monza por el circuito", () => {
    const w = finde("2026-09-06");
    expect(carrerasDe(resultadosOficiales(w)[deSerie(w, "f2").key])).toHaveLength(2);
  });
  it("Fórmula E, FREC, F2 y F3 ya puntúan solas en las ligas", () => {
    const auto = Object.fromEntries(categoriasJugables().map(c => [c.clave, c.auto]));
    expect([auto.formula_e, auto.frec, auto.f2, auto.f3]).toEqual([true, true, true, true]);
  });
});
