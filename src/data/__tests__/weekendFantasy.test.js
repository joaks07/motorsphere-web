// ════════════════════════════════════════════════════════════════════════════
//  Tests del Fantasy de fin de semana. Cubren las tres cosas que ya fallaron o
//  que romperían el juego en silencio:
//   1. que los fines de semana agrupen carreras de varias categorías
//   2. que el precio esté normalizado dentro de cada categoría
//   3. que un equipo encuentre a sus pilotos pese a los nombres inconsistentes
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import {
  WEEKEND_RULES, WEEKEND_SCORING, PESOS_CATEGORIA, pesoDe,
  buildWeekends, buildEntrants, weekendActual, mismoEquipo,
  validarAlineacion, puntuarAlineacion, puntuarPiloto,
  cierreDe, abierto, resultadosOficiales,
} from "../weekendFantasy.js";

const weekends = buildWeekends();

describe("fines de semana", () => {
  it("se detecta al menos un fin de semana", () => {
    expect(weekends.length).toBeGreaterThan(0);
  });

  it("ningún evento se cuela en dos fines de semana", () => {
    const vistos = new Set();
    for (const w of weekends) for (const e of w.eventos) {
      expect(vistos.has(e.key), `${e.key} duplicado`).toBe(false);
      vistos.add(e.key);
    }
  });

  it("el cierre es anterior o igual al domingo del fin de semana", () => {
    for (const w of weekends) expect(w.cierre).toBeLessThanOrEqual(w.domingo + 86400000);
  });

  // La gracia del modo: que de verdad haya con quién mezclar.
  it("algún fin de semana junta 3 o más categorías", () => {
    expect(Math.max(...weekends.map(w => w.series.length))).toBeGreaterThanOrEqual(3);
  });

  it("weekendActual devuelve un fin de semana no empezado", () => {
    const t = weekends[0].cierre - 1;
    expect(weekendActual(weekends, t).cierre).toBeGreaterThan(t);
  });
});

describe("participantes y precios", () => {
  const conVarias = weekends.filter(w => w.series.length >= 2);

  it.each(conVarias.slice(0, 6).map(w => [w.id, w]))(
    "%s · hay pilotos y ningún id repetido", (_id, w) => {
      const e = buildEntrants(w);
      expect(e.pilotos.length).toBeGreaterThan(0);
      const ids = [...e.pilotos, ...e.equipos].map(a => a.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

  // El precio se normaliza dentro de la categoría y luego lo escala su peso:
  // el líder de una categoría vale el tope de su tramo, no 26 siempre.
  it("el líder de cada categoría cuesta el tope de su tramo", () => {
    const w = conVarias.reduce((a, b) => (b.series.length > a.series.length ? b : a), conVarias[0]);
    const e = buildEntrants(w);
    const topPorCat = {};
    for (const p of e.pilotos) {
      const prev = topPorCat[p.categoria];
      if (!prev || p.precio > prev.precio) topPorCat[p.categoria] = p;
    }
    for (const [cat, p] of Object.entries(topPorCat)) {
      expect(p.precio, `${cat} lidera a ${p.precio} cr`).toBeCloseTo(26 * pesoDe(p.claveSerie), 1);
    }
  });

  it("ningún precio se sale del rango previsto", () => {
    for (const w of conVarias.slice(0, 6)) {
      const e = buildEntrants(w);
      for (const p of e.pilotos) { expect(p.precio).toBeGreaterThan(0); expect(p.precio).toBeLessThanOrEqual(26); }
      for (const t of e.equipos) { expect(t.precio).toBeGreaterThan(0); expect(t.precio).toBeLessThanOrEqual(24); }
    }
  });
});

describe("peso por categoría", () => {
  it("toda categoría del calendario tiene peso asignado", () => {
    const claves = [...new Set(weekends.flatMap(w => w.series))];
    const sinPeso = claves.filter(k => !(k in PESOS_CATEGORIA));
    expect(sinPeso, "sin peso explícito (caerían al valor por defecto)").toEqual([]);
  });

  // La propiedad que evita que el multiplicador mate a las categorías
  // pequeñas: como escala precio Y puntos, la rentabilidad por crédito se
  // mantiene pareja y la elección vuelve a ser de reparto, no obvia.
  it("la rentabilidad por crédito es comparable entre tramos", () => {
    const w = weekends.reduce((a, b) => (b.series.length > a.series.length ? b : a), weekends[0]);
    const e = buildEntrants(w);
    const porCat = {};
    for (const p of e.pilotos) {
      const prev = porCat[p.claveSerie];
      if (!prev || p.precio > prev.precio) porCat[p.claveSerie] = p;
    }
    // Puntos de una victoria por crédito gastado, para el líder de cada categoría.
    const ratios = Object.values(porCat).map(p =>
      ((WEEKEND_SCORING.posicion[0] + WEEKEND_SCORING.clasificado) * p.peso) / p.precio);
    const min = Math.min(...ratios), max = Math.max(...ratios);
    expect(max / min, `dispersión ${min.toFixed(2)}–${max.toFixed(2)}`).toBeLessThan(1.2);
  });

  it("una victoria rinde más en una categoría de tramo alto", () => {
    const w = weekends.find(x => x.series.includes("motogp") && x.series.some(s => pesoDe(s) < 0.7));
    if (!w) return;
    const e = buildEntrants(w);
    const grande = e.pilotos.find(p => p.claveSerie === "motogp");
    const pequena = e.pilotos.find(p => pesoDe(p.claveSerie) < 0.7);
    const evG = w.eventos.find(x => x.claveSerie === grande.claveSerie);
    const evP = w.eventos.find(x => x.claveSerie === pequena.claveSerie);
    const pg = puntuarPiloto(grande, { [evG.key]: { orden: [grande.nombre], dnf: [] } }, w).total;
    const pp = puntuarPiloto(pequena, { [evP.key]: { orden: [pequena.nombre], dnf: [] } }, w).total;
    expect(pg).toBeGreaterThan(pp);
  });
});

describe("nombres de equipo", () => {
  // El bug real: el piloto ponía "JR Motorsports (Chevrolet)" y la tabla de
  // equipos "JR Motorsports", así que ninguna escudería puntuaba nunca.
  it("empareja pese a sufijos y a tablas de constructores", () => {
    expect(mismoEquipo("JR Motorsports (Chevrolet)", "JR Motorsports")).toBe(true);
    expect(mismoEquipo("Red Bull KTM Ajo", "KTM")).toBe(true);
    expect(mismoEquipo("Dörr Motorsport Ford", "Ford")).toBe(true);
    expect(mismoEquipo("Mercedes", "Mercedes")).toBe(true);
  });

  it("no empareja equipos distintos", () => {
    expect(mismoEquipo("Ferrari", "McLaren")).toBe(false);
    expect(mismoEquipo("Team Penske", "Andretti Global")).toBe(false);
    expect(mismoEquipo("", "Ferrari")).toBe(false);
  });
});

describe("validación y puntuación", () => {
  const w = weekends.find(x => x.series.length >= 2) || weekends[0];
  const e = buildEntrants(w);
  const baratos = [...e.pilotos].sort((a, b) => a.precio - b.precio);
  const lineup = {
    pilotos: baratos.slice(0, WEEKEND_RULES.pilotos).map(p => p.id),
    equipos: [...e.equipos].sort((a, b) => a.precio - b.precio).slice(0, WEEKEND_RULES.equipos).map(t => t.id),
    capitan: baratos[0].id,
  };

  it("una alineación barata y completa es válida", () => {
    const v = validarAlineacion(lineup, e);
    expect(v.ok, JSON.stringify(v.errores)).toBe(true);
  });

  it("el presupuesto es restrictivo con los más caros", () => {
    const caros = [...e.pilotos].sort((a, b) => b.precio - a.precio);
    const mal = {
      pilotos: caros.slice(0, WEEKEND_RULES.pilotos).map(p => p.id),
      equipos: [...e.equipos].sort((a, b) => b.precio - a.precio).slice(0, WEEKEND_RULES.equipos).map(t => t.id),
      capitan: caros[0].id,
    };
    expect(validarAlineacion(mal, e).ok).toBe(false);
  });

  it("exige capitán entre los pilotos alineados", () => {
    const v = validarAlineacion({ ...lineup, capitan: null }, e);
    expect(v.errores.some(x => /capitán/i.test(x.msg))).toBe(true);
  });

  it("sin resultados no puntúa nadie", () => {
    expect(puntuarAlineacion(lineup, e, {}, w).total).toBe(0);
  });

  it("ganar la carrera suma posición + clasificado, y el capitán lo dobla", () => {
    const cap = e.porId.get(lineup.capitan);
    const ev = w.eventos.find(x => x.claveSerie === cap.claveSerie);
    const res = { [ev.key]: { orden: [cap.nombre], dnf: [] } };
    // Posición + clasificado, escalado por el peso de su categoría y doblado
    // por ser capitán.
    const esperado = Math.round(
      (WEEKEND_SCORING.posicion[0] + WEEKEND_SCORING.clasificado) * cap.peso * 10) / 10
      * WEEKEND_SCORING.capitan;
    const s = puntuarAlineacion(lineup, e, res, w);
    expect(s.filas.find(f => f.asset.id === cap.id).total).toBeCloseTo(esperado, 1);
    expect(s.conResultado).toBe(1);
  });

  it("un abandono resta", () => {
    const cap = e.porId.get(lineup.capitan);
    const ev = w.eventos.find(x => x.claveSerie === cap.claveSerie);
    const res = { [ev.key]: { orden: [], dnf: [cap.nombre] } };
    const s = puntuarAlineacion(lineup, e, res, w);
    expect(s.filas.find(f => f.asset.id === cap.id).total).toBeLessThan(0);
  });
});

describe("cierre, parrilla y resultados oficiales", () => {
  const finde = (id) => weekends.find(w => w.id === id);

  it("cierra el viernes a las 00:00 UTC, aunque la carrera sea el domingo", () => {
    expect(new Date(cierreDe([Date.UTC(2026, 10, 22, 6)])).toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });

  it("si una carrera es antes del viernes, cierra con ella", () => {
    const jueves = Date.UTC(2026, 10, 19, 18);
    expect(cierreDe([jueves, Date.UTC(2026, 10, 22, 6)])).toBe(jueves);
  });

  it("abierto hasta el cierre, cerrado desde el cierre", () => {
    const w = { cierre: Date.UTC(2026, 10, 20) };
    expect(abierto(w, w.cierre - 1)).toBe(true);
    expect(abierto(w, w.cierre)).toBe(false);
    expect(abierto(null)).toBe(false);
  });

  it("solo se puede fichar a los inscritos: fuera los probadores de MotoGP", () => {
    const motogp = buildEntrants(finde("2026-11-22")).pilotos.filter(p => p.claveSerie === "motogp").map(p => p.nombre);
    expect(motogp).not.toContain("Cal Crutchlow");
    expect(motogp).not.toContain("Lorenzo Savadori");
    expect(motogp).toContain("Marc Márquez");
    expect(motogp.length).toBeLessThanOrEqual(24);
  });

  it("un fin de semana cerrado puntúa a todos los que había", () => {
    const w = finde("2026-11-22");
    expect(buildEntrants(w, { soloInscritos: false }).pilotos.length)
      .toBeGreaterThan(buildEntrants(w).pilotos.length);
  });

  it("F1 y MotoGP traen el resultado oficial", () => {
    const r = resultadosOficiales(finde("2026-11-01"));
    expect(r.f1_mex.orden[0]).toBe("Max Verstappen");
    expect(r.f1_mex.oficial).toBe(true);
    expect(r.f1_mex.orden).toHaveLength(10);
    expect(r.motogp_mys.orden[0]).toBe("Marc Márquez");
  });

  it("«EEUU» del calendario casa con «Estados Unidos» de los resultados", () => {
    const w = weekends.find(x => x.eventos.some(e => e.name === "GP EEUU (Austin)"));
    const ev = w.eventos.find(e => e.name === "GP EEUU (Austin)");
    expect(resultadosOficiales(w)[ev.key]?.orden).toHaveLength(10);
  });

  it("sin resultado cargado no se inventa ninguno", () => {
    const inventado = { eventos: [{ key: "f1_x", claveSerie: "f1", name: "GP de Ninguna Parte" }] };
    expect(resultadosOficiales(inventado)).toEqual({});
  });
});
