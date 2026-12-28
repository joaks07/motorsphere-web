// ════════════════════════════════════════════════════════════════════════════
//  Tests del motor Fantasy. Protegen lo que hace que el juego sea justo:
//   1. cada tramo de precio deja opciones reales donde elegir
//   2. una alineación solo puntúa en las jornadas que cierran después de
//      guardarla: nada de fichar a toro pasado
//   3. los cambios entre jornadas tienen un coste
//   4. los precios se mueven con la forma, sin saltos
//  Si un cambio en la clasificación rompe el equilibrio, hay que recalibrarlo
//  (topes de tramo o fórmula de precio), no silenciar el test.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { UPCOMING_RACES } from "../calendar.js";
import {
  FANTASY_RULES, FANTASY_PRECIOS, PLAZAS_PILOTO, buildFantasyAssets, validateLineup, scoreAsset, plazasValidasPara, jornadasF1, jornadaAbierta, preciosPorJornada, alineacionEnJornada, anotarAlineacion, contarCambios, cambiosPendientes, puntuarTemporada, sugerirAlineacion, revalidarHistorial, temporadaF1, crearAssets, FANTASY_SCORING, REGLAS_INACTIVAS,
} from "../fantasy.js";

// Fecha fija: la jornada de Las Vegas abierta, Brasil cerrada sin resultados.
const HOY = Date.UTC(2026, 10, 15, 12);
const assets = buildFantasyAssets(HOY);
const sugerida = sugerirAlineacion(assets);
const jornada = (n) => assets.jornadas.find(j => j.ronda === n);

describe("catálogo de activos", () => {
  it("todo activo tiene precio positivo, nombre y color", () => {
    for (const a of [...assets.drivers, ...assets.constructors]) {
      expect(a.precio, a.id).toBeGreaterThan(0);
      expect(a.nombre?.trim(), a.id).toBeTruthy();
      expect(a.color, a.id).toBeTruthy();
    }
  });

  it("cada piloto tiene un resultado por ronda disputada", () => {
    for (const d of assets.drivers) expect(d.posiciones.length, d.id).toBe(assets.rondas.length);
  });

  it("cada escudería referencia pilotos que existen", () => {
    for (const c of assets.constructors) {
      expect(c.pilotos.length, c.nombre).toBeGreaterThan(0);
      for (const id of c.pilotos) expect(assets.porId.get(id), `${c.nombre} → ${id}`).toBeDefined();
    }
  });

  it("la parrilla de la próxima carrera está casi entera", () => {
    // Si el filtro de inscritos fallara, dejaría fuera a medio campeonato.
    expect(assets.drivers.filter(d => d.corre).length).toBeGreaterThanOrEqual(20);
    expect(assets.drivers.every(d => typeof d.corre === "boolean")).toBe(true);
  });
});

describe("jornadas", () => {
  it("cada GP de F1 del calendario tiene su jornada con fecha", () => {
    // Si Wikipedia nombra el GP distinto que el calendario («Catar» y «Qatar»),
    // la jornada cerraba en 0 y nadie tenía alineación en ella: no puntuaba.
    const gps = UPCOMING_RACES.filter(e => e.series === "F1" && new Date(e.ts).getUTCFullYear() === 2026);
    expect(assets.jornadas.filter(j => j.cierre > 0)).toHaveLength(gps.length);
  });

  it("una por Gran Premio, con las disputadas y las que faltan", () => {
    expect(assets.jornadas).toHaveLength(23);
    expect(assets.jornadas.slice(0, assets.rondas.length).every((j, i) => j.resultado === i)).toBe(true);
    expect(jornada(23).gp).toMatch(/Abu Dh?abi/);
  });

  it("cierra el viernes a las 00:00 UTC", () => {
    expect(new Date(jornada(21).cierre).toISOString()).toBe("2026-11-20T00:00:00.000Z");
  });

  it("la abierta es la primera que aún no ha cerrado", () => {
    expect(assets.abierta).toBe(20);
    expect(jornadaAbierta(assets.jornadas, Date.UTC(2026, 11, 31))).toBe(-1);
  });

  it("un Gran Premio corrido sin resultados queda cerrado y pendiente", () => {
    const js = jornadasF1({
      resultados: { rounds: [{ key: "MEX", gp: "México" }] },
      calendario: [{ series: "F1", name: "GP México", ts: Date.UTC(2026, 10, 1, 20) },
                   { series: "F1", name: "GP Brasil", ts: Date.UTC(2026, 10, 8, 17) }],
      total: 23,
    });
    expect(js.map(j => [j.gp, j.resultado])).toEqual([["México", 0], ["Brasil", null]]);
    const p = puntuarTemporada([{ desde: 0, lineup: sugerida, valida: true }],
      { ...assets, jornadas: js.slice(1) }, HOY);
    expect(p.porJornada[0].pendiente).toBe(true);
  });

  it("los cierres van en orden", () => {
    const conFecha = assets.jornadas.filter(j => j.cierre);
    expect(conFecha.every((j, i) => !i || j.cierre > conFecha[i - 1].cierre)).toBe(true);
  });

  it("sin calendario cuadrado no inventa Grandes Premios", () => {
    const js = jornadasF1({ resultados: { rounds: [{ key: "A", gp: "Australia" }] }, calendario: [], total: 3 });
    expect(js).toHaveLength(1);
  });
});

describe("precios", () => {
  const escala = { base: 4, rango: 22 };
  const pool = [
    { puntos: [27, 27, 27, 27, 27, 27] },   // gana siempre
    { puntos: [2, 2, 2, 27, 27, 27] },      // despierta a mitad de año
    { puntos: [null, null, null, null, null, null] },
  ];
  const js = Array.from({ length: 7 }, (_, i) => ({ resultado: i < 6 ? i : null }));
  const precios = preciosPorJornada(pool, js, escala);

  it("el mejor cuesta lo máximo y quien no corre, lo mínimo", () => {
    expect(precios[0][0]).toBe(26);
    expect(precios[2].every(p => p === 4)).toBe(true);
  });

  it("nunca se mueve más del paso máximo entre jornadas", () => {
    for (const fila of precios) {
      for (let i = 1; i < fila.length; i++) {
        expect(Math.abs(fila[i] - fila[i - 1])).toBeLessThanOrEqual(FANTASY_PRECIOS.pasoMax + 1e-9);
      }
    }
  });

  it("la buena forma lo encarece jornada a jornada", () => {
    expect(precios[1].at(-1)).toBeGreaterThan(precios[1][3]);
  });

  it("en los datos reales, cada tramo deja opciones entre quien corre", () => {
    for (const plaza of FANTASY_RULES.plazas) {
      const pool = plaza.tipo === "driver" ? assets.drivers : assets.constructors;
      const validos = pool.filter(a => a.corre && (plaza.max == null || a.precio <= plaza.max));
      expect(validos.length, plaza.id).toBeGreaterThanOrEqual(3);
    }
  });

  it("el presupuesto es restrictivo: no cabe el equipo más caro posible", () => {
    const techo = FANTASY_RULES.plazas.map(p => {
      const pool = p.tipo === "driver" ? assets.drivers : assets.constructors;
      return Math.max(...pool.filter(a => p.max == null || a.precio <= p.max).map(a => a.precio));
    }).reduce((s, n) => s + n, 0);
    expect(techo).toBeGreaterThan(FANTASY_RULES.presupuesto);
  });
});

describe("validación", () => {
  it("rechaza el presupuesto excedido", () => {
    const caros = [...assets.drivers].sort((a, b) => b.precio - a.precio);
    const mal = { P1:caros[0].id, P2:caros[1].id, P3:caros[2].id, P4:caros[3].id, P5:caros[4].id,
      E1:assets.constructors[0].id, E2:assets.constructors[1].id, capitan:caros[0].id };
    expect(validateLineup(mal, assets).ok).toBe(false);
  });

  it("rechaza un activo repetido", () => {
    const d = assets.drivers[0];
    const mal = { P1:d.id, P2:d.id, P3:null, P4:null, P5:null, E1:null, E2:null, capitan:null };
    expect(validateLineup(mal, assets).errores.some(e => /repetido/.test(e.msg))).toBe(true);
  });

  it("plazasValidasPara respeta los topes de precio", () => {
    for (const a of [...assets.drivers, ...assets.constructors]) {
      for (const id of plazasValidasPara(a)) {
        const plaza = FANTASY_RULES.plazas.find(p => p.id === id);
        expect(plaza.tipo).toBe(a.tipo);
        if (plaza.max != null) expect(a.precio).toBeLessThanOrEqual(plaza.max);
      }
    }
  });
});

describe("equipo sugerido", () => {
  it("es válido, cabe en el presupuesto y solo lleva a quien corre", () => {
    const v = validateLineup(sugerida, assets);
    expect(v.ok, JSON.stringify(v.errores)).toBe(true);
    for (const p of PLAZAS_PILOTO) expect(assets.porId.get(sugerida[p]).corre).toBe(true);
  });

  it("puntúa en positivo con la forma de las últimas carreras", () => {
    const forma = Object.entries(sugerida).filter(([k]) => k !== "capitan")
      .reduce((s, [, id]) => s + assets.porId.get(id).forma, 0);
    expect(forma).toBeGreaterThan(0);
  });

  it("se calcula lo bastante rápido para el navegador", () => {
    const t0 = Date.now();
    sugerirAlineacion({ ...assets });
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});

describe("historial y jornadas jugadas", () => {
  const otro = { ...sugerida, P5: assets.drivers.find(d => d.precio <= 7 && !Object.values(sugerida).includes(d.id)).id };

  it("una alineación guardada hoy no puntúa lo ya disputado", () => {
    const historial = [{ desde: HOY, lineup: sugerida, valida: true }];
    const p = puntuarTemporada(historial, assets, HOY);
    expect(p.jugadas).toBe(0);
    expect(p.total).toBe(0);
  });

  it("puntúa solo desde el primer cierre posterior a guardarla", () => {
    const desde = jornada(17).cierre - 1000;
    const p = puntuarTemporada([{ desde, lineup: sugerida, valida: true }], assets, HOY);
    expect(p.porJornada.map(j => j.jornada.ronda)).toEqual([17, 18, 19, 20]);
    expect(p.jugadas).toBe(p.porJornada.filter(j => !j.pendiente).length);
  });

  it("cada jornada juega con la alineación que había al cerrar", () => {
    const historial = [
      { desde: jornada(17).cierre - 1000, lineup: sugerida, valida: true },
      { desde: jornada(18).cierre + 1000, lineup: otro, valida: true },
    ];
    expect(alineacionEnJornada(historial, jornada(18))).toEqual(sugerida);
    expect(alineacionEnJornada(historial, jornada(19))).toEqual(otro);
  });

  it("una alineación inválida no juega: sigue la última válida", () => {
    const historial = [
      { desde: jornada(17).cierre - 2000, lineup: sugerida, valida: true },
      { desde: jornada(17).cierre - 1000, lineup: { ...sugerida, P1: null }, valida: false },
    ];
    expect(alineacionEnJornada(historial, jornada(17))).toEqual(sugerida);
  });

  it("el capitán duplica exactamente sus puntos", () => {
    const desde = jornada(17).cierre - 1000;
    const sin = puntuarTemporada([{ desde, lineup: { ...sugerida, capitan: null }, valida: true }], assets, HOY);
    const con = puntuarTemporada([{ desde, lineup: sugerida, valida: true }], assets, HOY);
    expect(con.total - sin.total).toBeCloseTo(sin.porActivo[sugerida.capitan], 1);
  });

  it("el total por jornadas coincide con la suma por activo más los cambios", () => {
    const historial = [
      { desde: jornada(15).cierre - 1000, lineup: sugerida, valida: true },
      { desde: jornada(16).cierre + 1000, lineup: otro, valida: true },
    ];
    const p = puntuarTemporada(historial, assets, HOY);
    const costes = p.porJornada.reduce((s, j) => s + j.coste, 0);
    const porActivo = Object.values(p.porActivo).reduce((a, b) => a + b, 0);
    expect(p.total).toBeCloseTo(porActivo + costes, 1);
  });
});

describe("cambios", () => {
  const ids = (l) => Object.fromEntries(Object.entries(l));
  const base = { P1:"A", P2:"B", P3:"C", P4:"D", P5:"E", E1:"T1", E2:"T2", capitan:"A" };

  it("cuenta los que entran; el capitán no es un cambio", () => {
    expect(contarCambios(base, { ...ids(base), capitan: "B" })).toBe(0);
    expect(contarCambios(base, { ...ids(base), P1: "X", P2: "Y", E2: "T3" })).toBe(3);
    expect(contarCambios(null, base)).toBe(0);
  });

  it("dos cambios entre jornadas son gratis", () => {
    const tres = { ...sugerida };
    const libres = assets.drivers.filter(d => !Object.values(sugerida).includes(d.id) && d.precio <= 7);
    tres.P5 = libres[0].id;
    const historial = [
      { desde: jornada(16).cierre - 1000, lineup: sugerida, valida: true },
      { desde: jornada(16).cierre + 1000, lineup: { ...tres, E2: assets.constructors.find(c => c.precio <= 12 && c.id !== sugerida.E2 && c.id !== sugerida.E1).id }, valida: true },
    ];
    const p = puntuarTemporada(historial, assets, HOY);
    const j17 = p.porJornada.find(j => j.jornada.ronda === 17);
    expect(j17.cambios).toBe(2);
    expect(j17.coste).toBe(0);
  });

  it("frente a la última jornada cerrada, la primera alineación es gratis", () => {
    expect(cambiosPendientes([], sugerida, assets, HOY).primera).toBe(true);
    const c = cambiosPendientes([{ desde: jornada(19).cierre - 1000, lineup: sugerida, valida: true }],
      { ...sugerida, P1: "X1", P2: "X2", P3: "X3" }, assets, HOY);
    expect(c.cambios).toBe(3);
    expect(c.coste).toBe(FANTASY_RULES.penalizacionCambio);
  });
});

describe("anotar en el historial", () => {
  it("dentro de la misma jornada abierta no acumula una entrada por clic", () => {
    let h = [];
    h = anotarAlineacion(h, { P1: "A" }, false, HOY, assets.jornadas);
    h = anotarAlineacion(h, { P1: "B" }, false, HOY + 1, assets.jornadas);
    expect(h).toHaveLength(1);
  });

  it("guarda la última válida mientras el borrador está a medias", () => {
    let h = anotarAlineacion([], sugerida, true, HOY, assets.jornadas);
    h = anotarAlineacion(h, { ...sugerida, P1: null }, false, HOY + 1, assets.jornadas);
    expect(h.map(e => e.valida)).toEqual([true, false]);
    expect(alineacionEnJornada(h, jornada(21))).toEqual(sugerida);
  });

  it("no toca lo guardado antes de jornadas ya cerradas", () => {
    const viejo = { desde: jornada(18).cierre - 1000, lineup: sugerida, valida: true };
    const h = anotarAlineacion([viejo], { P1: "A" }, false, HOY, assets.jornadas);
    expect(h[0]).toEqual(viejo);
  });
});

describe("puntuación de un activo", () => {
  it("un abandono resta y una victoria suma", () => {
    const conVictoria = assets.drivers.find(d => d.posiciones.includes(1));
    const conAbandono = assets.drivers.find(d => d.posiciones.includes(99));
    expect(scoreAsset(conVictoria, conVictoria.posiciones.indexOf(1), assets).total).toBeGreaterThan(0);
    expect(scoreAsset(conAbandono, conAbandono.posiciones.indexOf(99), assets).total).toBeLessThan(0);
  });
});

describe("historial de un rival", () => {
  it("no se fía de la marca «valida»: la recalcula con los precios de su jornada", () => {
    const caros = [...assets.drivers].sort((a, b) => b.precio - a.precio);
    const tramposa = { P1: caros[0].id, P2: caros[1].id, P3: caros[2].id, P4: caros[3].id, P5: caros[4].id,
      E1: assets.constructors[0].id, E2: assets.constructors[1].id, capitan: caros[0].id };
    const h = revalidarHistorial([{ desde: jornada(18).cierre - 1000, lineup: tramposa, valida: true }], assets);
    expect(h[0].valida).toBe(false);
    expect(puntuarTemporada(h, assets, HOY).jugadas).toBe(0);
  });

  it("una alineación legal sigue siendo válida", () => {
    const h = revalidarHistorial([{ desde: HOY, lineup: sugerida, valida: false }], assets);
    expect(h[0].valida).toBe(true);
  });

  it("valida con los precios de la jornada indicada", () => {
    const a = assets.drivers[0];
    const otra = assets.jornadas.findIndex((_, i) => a.precios[i] !== a.precio);
    if (otra < 0) return;
    const solo = { P1: a.id };
    expect(validateLineup(solo, assets, otra).gastado).toBe(a.precios[otra]);
  });
});

describe("cambio de temporada", () => {
  it("se juega 2026 mientras quede alguna carrera de F1 de 2026 por cerrar", () => {
    expect(temporadaF1(Date.UTC(2026, 10, 21))).toBe(2026);
  });

  it("cerrada la última de 2026, el Fantasy pasa solo a 2027", () => {
    const ahora = Date.UTC(2026, 11, 10);
    expect(temporadaF1(ahora)).toBe(2027);
    const a = crearAssets(ahora);
    expect(a.anio).toBe(2027);
    expect(a.jornadas.length).toBeGreaterThanOrEqual(20);
    expect(a.jornadas.every(j => j.resultado == null && new Date(j.cierre).getUTCFullYear() === 2027)).toBe(true);
    expect(a.abierta).toBe(0);
  });

  it("en pretemporada los precios salen de 2026: el campeón no cuesta lo mismo que el último", () => {
    const a = crearAssets(Date.UTC(2026, 11, 10));
    const precios = a.drivers.map(d => d.precio);
    expect(Math.max(...precios)).toBeGreaterThan(Math.min(...precios) + 5);
    // Sin carreras de 2027, el precio no se mueve de una jornada a otra.
    expect(a.drivers.every(d => d.precios.every(p => p === d.precios[0]))).toBe(true);
    expect(a.drivers.every(d => d.puntosTemporada === 0)).toBe(true);
  });
});

describe("puntuación ampliada", () => {
  const base = { tipo: "driver", posiciones: [3], sprints: [2], poles: [1], vueltas: [1] };
  it("sprint, pole y vuelta rápida suman en el Fantasy de F1", () => {
    const s = scoreAsset(base, 0, assets);
    const conceptos = s.detalle.map(d => d.concepto);
    expect(conceptos).toEqual(["Posición 3º", "Clasificado", "Sprint 2º", "Pole", "Vuelta rápida"]);
    expect(s.total).toBe(15 + FANTASY_SCORING.clasificado + 7 + FANTASY_SCORING.pole + FANTASY_SCORING.vueltaRapida);
  });
  it("sin datos de sprint ni marcas, como antes", () => {
    expect(scoreAsset({ tipo: "driver", posiciones: [1] }, 0, assets).total).toBe(25 + FANTASY_SCORING.clasificado);
  });
  it("las reglas de sprint, pole y vuelta rápida ya no figuran como inactivas", () => {
    expect(REGLAS_INACTIVAS.some(r => /sprint|vuelta rápida/i.test(r.regla))).toBe(false);
  });
  it("los datos reales de F1 traen sprint y pole", () => {
    const conSprint = assets.drivers.filter(d => d.sprints?.some(Boolean));
    expect(conSprint.length).toBeGreaterThan(10);
    expect(assets.drivers.some(d => d.poles?.some(Boolean))).toBe(true);
  });
});
