// ════════════════════════════════════════════════════════════════════════════
//  Resultados oficiales de DTM y GT World Challenge
//
//  Dos carreras por fin de semana y coches compartidos: lo que aquí se rompe es
//  que una liga de DTM + GTWC deje de sumar, que un fin de semana puntúe una
//  sola carrera, o que la tripulación de un coche cuente doble en su equipo.
//  Que las posiciones dan los puntos oficiales lo comprueba el generador
//  (scripts/resultados-por-carrera.mjs) antes de escribir el fichero.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { RACE_RESULTS_2026, CATEGORIA_RESULTADOS } from "../raceResults.js";
import { STANDINGS_DATA } from "../standings.js";
import { SEARCH_DATA } from "../searchData.js";
import {
  buildWeekends, buildEntrants, findesDeCategorias, categoriasJugables, resultadosOficiales,
  puntuarPiloto, puntuarEquipo, puntuarAlineacion, alineacionGlobalParaServidor, carrerasDe, puestoEn,
} from "../weekendFantasy.js";
import { detalleMiembro } from "../ligas.js";

const DTM = RACE_RESULTS_2026.DTM;
const GTWS = RACE_RESULTS_2026.GTWS;
const finde = (clave, id) => findesDeCategorias(buildWeekends(), [clave]).find(w => w.id === id);

describe("datos", () => {
  it("DTM y GTWC están conectadas a su clasificación", () => {
    expect(CATEGORIA_RESULTADOS.dtm).toBe("DTM");
    expect(CATEGORIA_RESULTADOS.gtws).toBe("GTWS");
  });

  it("una columna por carrera: 16 en DTM y 15 en GTWC (Spa es una sola)", () => {
    expect(DTM.rounds).toHaveLength(STANDINGS_DATA.dtm.rounds);
    expect(GTWS.rounds).toHaveLength(15);
    expect(GTWS.rounds.filter(r => r.gp === "Spa-Francorchamps")).toHaveLength(1);
    // Las dos carreras de un fin de semana van seguidas, con el mismo gp.
    for (const d of [DTM, GTWS]) {
      d.rounds.forEach((r, i) => {
        if (r.carrera === 2) {
          expect(d.rounds[i - 1].gp, r.key).toBe(r.gp);
          expect(d.rounds[i - 1].carrera, r.key).toBe(1);
        }
      });
    }
  });

  it("cada piloto es una ficha de su categoría", () => {
    for (const [cat, d] of [["DTM", DTM], ["GTWS", GTWS]]) {
      const codigos = new Set(SEARCH_DATA.filter(e => e.type === "piloto" && e.cat === cat).map(e => e.code));
      for (const code of Object.keys(d.drivers)) expect(codigos.has(code), `${cat} · ${code}`).toBe(true);
    }
  });

  it("DTM: un ganador por carrera, y las victorias y podios de la clasificación", () => {
    DTM.rounds.forEach((r, i) => {
      expect(Object.values(DTM.drivers).filter(p => p[i] === 1), r.key).toHaveLength(1);
    });
    const codigo = new Map(SEARCH_DATA.filter(e => e.type === "piloto" && e.cat === "DTM").map(e => [e.name, e.code]));
    for (const d of STANDINGS_DATA.dtm.drivers) {
      const pos = DTM.drivers[codigo.get(d.name)];
      expect(pos, d.name).toBeTruthy();
      expect(pos.filter(p => p === 1).length, d.name).toBe(d.wins);
      expect(pos.filter(p => p >= 1 && p <= 3).length, d.name).toBe(d.podiums);
    }
  });

  it("GTWC: el ganador es un coche, con dos o tres pilotos que comparten puesto", () => {
    GTWS.rounds.forEach((r, i) => {
      const ganadores = Object.values(GTWS.drivers).filter(p => p[i] === 1).length;
      expect(ganadores, r.key).toBeGreaterThanOrEqual(1);
      expect(ganadores, r.key).toBeLessThanOrEqual(3);
    });
    // Auer y Engel compartieron coche todo el año.
    const code = (n) => SEARCH_DATA.find(e => e.cat === "GTWS" && e.name === n).code;
    expect(GTWS.drivers[code("Lucas Auer")]).toEqual(GTWS.drivers[code("Maro Engel")]);
  });
});

describe("Fantasy", () => {
  it("las ligas pueden elegir DTM y GTWC como categorías que puntúan solas", () => {
    const c = categoriasJugables();
    expect(c.find(x => x.clave === "dtm")?.auto).toBe(true);
    expect(c.find(x => x.clave === "gtws")?.auto).toBe(true);
  });

  it("un fin de semana de DTM trae sus dos carreras", () => {
    const w = finde("dtm", "2026-10-11");
    const [ev] = w.eventos;
    const r = resultadosOficiales(w)[ev.key];
    expect(r.oficial).toBe(true);
    expect(r.carreras.map(c => c.carrera)).toEqual([1, 2]);
    for (const c of r.carreras) {
      expect(c.orden.length).toBe(10);
      expect(c.orden.map(n => c.posiciones[n])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    }
    // Hockenheim: Auer ganó la primera y Engel la segunda.
    expect(r.carreras[0].orden[0]).toBe("Lucas Auer");
    expect(r.carreras[1].orden[0]).toBe("Maro Engel");
  });

  it("cada carrera del fin de semana puntúa aparte", () => {
    const w = finde("dtm", "2026-10-11");
    const res = resultadosOficiales(w);
    const e = buildEntrants(w, { soloInscritos: false });
    const engel = e.pilotos.find(p => p.nombre === "Maro Engel");
    const p = puntuarPiloto(engel, res, w);
    expect(p.detalle.map(d => d.concepto)).toEqual(["4º", "1º"]);
    expect(p.detalle[0].evento).toMatch(/· C1$/);
    expect(p.detalle[1].evento).toMatch(/· C2$/);
    expect(p.total).toBeGreaterThan(0);
  });

  it("en GT los pilotos del mismo coche suman lo mismo, y el equipo cuenta el coche una vez", () => {
    const w = finde("gtws", "2026-10-18");
    const res = resultadosOficiales(w);
    const r = res[w.eventos[0].key];
    expect(r.carreras).toBeUndefined();
    const e = buildEntrants(w, { soloInscritos: false });
    const buus = e.pilotos.find(p => p.nombre === "Bastian Buus");
    const feller = e.pilotos.find(p => p.nombre === "Ricardo Feller");
    expect(puestoEn(r, "Bastian Buus")).toBe(2);
    expect(puestoEn(r, "Ricardo Feller")).toBe(2);
    expect(puntuarPiloto(buus, res, w).total).toBe(puntuarPiloto(feller, res, w).total);

    // Lionspeed acabó 2º en Portimão con un coche de tres pilotos (Buus,
    // Feller, Preining): el equipo cobra ese 2º una vez, igual que si solo
    // hubiera llegado uno de ellos.
    const lionspeed = e.equipos.find(t => /Lionspeed/i.test(t.nombre));
    const suyos = e.pilotos.filter(p => p.claveSerie === "gtws" && puestoEn(r, p.nombre) === 2);
    expect(suyos.length).toBeGreaterThan(1);
    const soloBuus = { [w.eventos[0].key]: { ...r, posiciones: { "Bastian Buus": 2 } } };
    expect(puntuarEquipo(lionspeed, res, w, e).total).toBe(puntuarEquipo(lionspeed, soloBuus, w, e).total);
    expect(puntuarEquipo(lionspeed, res, w, e).total).toBeGreaterThan(0);
  });

  it("los resultados escritos a mano siguen puntuando por el orden", () => {
    const w = finde("dtm", "2026-10-11");
    const e = buildEntrants(w, { soloInscritos: false });
    const [a, b] = e.pilotos;
    const manual = { [w.eventos[0].key]: { orden: [b.nombre, a.nombre], dnf: [] } };
    expect(carrerasDe(manual[w.eventos[0].key])).toHaveLength(1);
    expect(puntuarPiloto(a, manual, w).detalle[0].concepto).toBe("2º");
    expect(puntuarAlineacion({ pilotos: [a.id] }, e, manual, w).conResultado).toBe(1);
  });

  it("una liga de DTM + GTWC suma puntos", () => {
    const cats = ["dtm", "gtws"];
    const w = finde("dtm", "2026-10-11");
    const e = buildEntrants(findesDeCategorias(buildWeekends(), cats).find(x => x.id === w.id), { soloInscritos: false });
    const nombres = ["Maro Engel", "Lucas Auer", "Thomas Preining", "Marco Wittmann", "Matteo Cairoli"];
    const pilotos = nombres.map(n => e.pilotos.find(p => p.nombre === n && p.claveSerie === "dtm").id);
    const fila = { fecha_domingo: w.id, ...alineacionGlobalParaServidor({ pilotos, equipos: e.equipos.slice(0, 2).map(t => t.id), capitan: pilotos[0] }, e) };
    const d = detalleMiembro("l_dtmgts", [fila], cats);
    expect(d.jugadas).toBe(1);
    expect(d.puntos).toBeGreaterThan(0);
    expect(d.jornadas[0].total).toBe(d.puntos);
  });
});

describe("Porsche Supercup y Super Formula", () => {
  it("las dos se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.porsche_cup).toBe("PorscheCup");
    expect(CATEGORIA_RESULTADOS.super_formula).toBe("SuperFormula");
    const c = categoriasJugables();
    expect(c.find(x => x.clave === "porsche_cup")?.auto).toBe(true);
    expect(c.find(x => x.clave === "super_formula")?.auto).toBe(true);
  });

  it("Super Formula va dos veces a Fuji: julio es la primera visita y octubre la segunda", () => {
    const julio = finde("super_formula", "2026-07-12");
    expect(carrerasDe(resultadosOficiales(julio)[julio.eventos[0].key])).toHaveLength(3);
    const octubre = finde("super_formula", "2026-10-11");
    const res = resultadosOficiales(octubre);
    const [c1, c2] = octubre.eventos;
    expect(carrerasDe(res[c1.key])).toHaveLength(2);
    // El fin de semana se asigna a un solo evento: «Carrera 2» no puntúa otra vez.
    expect(res[c2.key]).toBeUndefined();
  });

  it("la final de Suzuka es la segunda visita aunque el calendario no traiga la primera", () => {
    const w = finde("super_formula", "2026-11-22");
    const res = resultadosOficiales(w);
    const conResultado = w.eventos.filter(e => res[e.key]);
    expect(conResultado).toHaveLength(1);
    // SUZ2: la carrera del sábado ya tiene resultado; la del domingo llega después.
    expect(carrerasDe(res[conResultado[0].key]).length).toBeGreaterThanOrEqual(1);
    expect(carrerasDe(res[conResultado[0].key])[0].orden.length).toBeGreaterThan(0);
  });

  it("un fin de semana de Porsche Supercup con dos carreras trae las dos", () => {
    const w = finde("porsche_cup", "2026-08-23");
    expect(carrerasDe(resultadosOficiales(w)[w.eventos[0].key])).toHaveLength(2);
  });
});

describe("IndyCar", () => {
  it("se puntúa sola", () => {
    expect(CATEGORIA_RESULTADOS.indycar).toBe("IndyCar");
    expect(categoriasJugables().find(x => x.clave === "indycar")?.auto).toBe(true);
  });

  it("el doble de Milwaukee son dos carreras en un solo evento", () => {
    const w = finde("indycar", "2026-08-30");
    const res = resultadosOficiales(w);
    const con = w.eventos.filter(e => res[e.key]);
    expect(con).toHaveLength(1);
    expect(carrerasDe(res[con[0].key]).map(c => c.orden[0])).toEqual(["Pato O'Ward", "Pato O'Ward"]);
  });

  it("Road America tiene su resultado", () => {
    const w = finde("indycar", "2026-06-21");
    expect(resultadosOficiales(w)[w.eventos[0].key]?.orden?.[0]).toBe("Christian Lundgaard");
  });
});

describe("F1 Academy", () => {
  it("se puntúa sola", () => {
    expect(CATEGORIA_RESULTADOS.f1_academy).toBe("F1Academy");
    expect(categoriasJugables().find(x => x.clave === "f1_academy")?.auto).toBe(true);
  });

  it("Austin son tres carreras en un evento: apertura, invertida y larga", () => {
    const w = finde("f1_academy", "2026-10-25");
    const res = resultadosOficiales(w);
    const con = w.eventos.filter(e => res[e.key]);
    expect(con).toHaveLength(1);
    expect(carrerasDe(res[con[0].key]).map(c => c.orden[0])).toEqual(["Alisha Palmowski", "Alisha Palmowski", "Nina Gademan"]);
  });
});

describe("NASCAR", () => {
  it("se puntúa sola", () => {
    expect(CATEGORIA_RESULTADOS.nascar).toBe("NASCAR");
    expect(categoriasJugables().find(x => x.clave === "nascar")?.auto).toBe(true);
  });

  it("la segunda visita a Daytona es la de agosto, no la Daytona 500", () => {
    const w = finde("nascar", "2026-08-30");
    expect(resultadosOficiales(w)[w.eventos[0].key]?.orden?.[0]).toBe("Ryan Preece");
  });

  it("la final de Homestead tiene su resultado", () => {
    const w = finde("nascar", "2026-11-08");
    expect(resultadosOficiales(w)[w.eventos[0].key]?.orden?.[0]).toBe("Ryan Blaney");
  });
});

describe("WEC e IMSA: cada piloto por su clase", () => {
  it("se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.wec).toBe("WEC");
    expect(CATEGORIA_RESULTADOS.imsa).toBe("IMSA");
  });

  it("el orden de llegada es el de Hypercar y LMGT3 va aparte", () => {
    const w = finde("wec", "2026-11-08");
    const c = carrerasDe(resultadosOficiales(w)[w.eventos[0].key])[0];
    expect(c.orden.slice(0, 2)).toEqual(["Earl Bamber", "Sébastien Bourdais"]);
    expect(c.porClase.LMGT3.slice(0, 2)).toEqual(["Richard Lietz", "Riccardo Pera"]);
    expect(c.posiciones["Richard Lietz"]).toBe(1);   // puntúa como ganador de su clase
    expect(c.orden).not.toContain("Richard Lietz");
  });

  it("Lone Star Le Mans es la carrera de Austin, no Le Mans", () => {
    const w = finde("wec", "2026-09-06");
    const c = carrerasDe(resultadosOficiales(w)[w.eventos[0].key])[0];
    expect(c.orden[0]).toBe("Antonio Fuoco");
  });
});

describe("ELMS y Asian LMS: cada piloto por su clase", () => {
  it("se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.elms).toBe("ELMS");
    expect(CATEGORIA_RESULTADOS.asian_lms).toBe("AsianLMS");
  });

  it("Paul Ricard: gana el LMP2 de Hanley y LMP3 va aparte", () => {
    const w = findesDeCategorias(buildWeekends(), ["elms"]).find(w => w.eventos.some(e => e.key === "elms"));
    const c = carrerasDe(resultadosOficiales(w).elms)[0];
    expect(c.orden[0]).toBe("Ben Hanley");
    expect(Object.keys(c.porClase)).toEqual(expect.arrayContaining(["LMP3", "LMGT3"]));
  });
});

describe("O'Reilly (Xfinity) y Trucks: cada carrera con su ganador", () => {
  const de = (clave, key) => findesDeCategorias(buildWeekends(), [clave]).find(w => w.eventos.some(e => e.key === key));
  const orden = (clave, key) => carrerasDe(resultadosOficiales(de(clave, key))[key])[0].orden;

  it("se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.xfinity).toBe("Xfinity");
    expect(CATEGORIA_RESULTADOS.trucks).toBe("Trucks");
  });

  it("la segunda visita a un óvalo es la de su fecha, no la primera", () => {
    expect(orden("xfinity", "xfinity_day")[0]).toBe("Ryan Sieg");
    expect(orden("xfinity", "xfinity_wwt")[0]).toBe("Jesse Love");   // Gateway
    expect(orden("trucks", "trucks_cha")[0]).toBe("Layne Riggs");     // el Roval
  });

  it("las finales de Homestead", () => {
    expect(orden("xfinity", "xfinity_home")[0]).toBe("Brandon Jones");
    expect(orden("trucks", "trucks_home")[0]).toBe("Kaden Honeycutt");
  });
});

describe("Super GT, BSB y MotoAmerica", () => {
  const de = (clave, key) => findesDeCategorias(buildWeekends(), [clave]).find(w => w.eventos.some(e => e.key === key));
  const ganadores = (clave, key) => carrerasDe(resultadosOficiales(de(clave, key))[key]).map(c => c.orden[0]);

  it("se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.supergt).toBe("SuperGT");
    expect(CATEGORIA_RESULTADOS.bsb).toBe("BSB");
    expect(CATEGORIA_RESULTADOS.motoamerica).toBe("MotoAmerica");
  });

  it("Super GT: Motegi son dos carreras y el coche ganador es de dos", () => {
    const r = carrerasDe(resultadosOficiales(de("supergt", "supergt_mot")).supergt_mot);
    expect(r).toHaveLength(2);
    expect(r[1].orden.slice(0, 2)).toEqual(["Naoki Yamamoto", "Tadasuke Makino"]);
  });

  it("BSB: la segunda visita a Donington, con sus tres carreras", () => {
    expect(ganadores("bsb", "bsb_don")).toEqual(["Kyle Ryde", "Kyle Ryde", "Scott Redding"]);
  });

  it("MotoAmerica: New Jersey, tres carreras", () => {
    expect(ganadores("motoamerica", "motoamerica_njmp")).toEqual(["Bobby Fong", "Bobby Fong", "Mathew Scholtz"]);
  });
});

describe("IndyNXT y Supercars", () => {
  const de = (clave, key) => findesDeCategorias(buildWeekends(), [clave]).find(w => w.eventos.some(e => e.key === key));
  const ganadores = (clave, key) => carrerasDe(resultadosOficiales(de(clave, key))[key]).map(c => c.orden[0]);

  it("se puntúan solas", () => {
    expect(CATEGORIA_RESULTADOS.indynxt).toBe("IndyNXT");
    expect(CATEGORIA_RESULTADOS.supercars).toBe("Supercars");
  });

  it("IndyNXT: la final de Laguna Seca son dos carreras", () => {
    expect(ganadores("indynxt", "indynxt_lag")).toEqual(["Josh Pierson", "Tymek Kucharczyk"]);
  });

  it("Supercars: en Bathurst gana el coche, con sus dos pilotos", () => {
    const c = carrerasDe(resultadosOficiales(de("supercars", "sc_bath")).sc_bath)[0];
    expect(c.orden.slice(0, 2)).toEqual(["Brodie Kostecki", "Todd Hazelwood"]);
    expect(c.posiciones["Todd Hazelwood"]).toBe(1);
  });

  it("Supercars: Perth no se publica (la tabla repite puestos)", () => {
    expect(RACE_RESULTS_2026.Supercars.rounds.some(r => r.gp === "Perth")).toBe(false);
  });
});

describe("Asian LMS 2026–27: temporada de invierno", () => {
  it("la temporada 2027 es la 2026–27 y vale para la cita de noviembre de 2026", () => {
    expect(RACE_RESULTS_2026.AsianLMS.temporada).toBeGreaterThanOrEqual(2027);
    expect(RACE_RESULTS_2026.AsianLMS.invierno).toBe(true);
    const w = findesDeCategorias(buildWeekends(), ["asian_lms"]).find(w => w.eventos.some(e => e.key === "asianlms_lecastellet"));
    const carreras = carrerasDe(resultadosOficiales(w).asianlms_lecastellet);
    expect(carreras).toHaveLength(2);
    expect(carreras[0].orden[0]).toBe("Nicklas Nielsen");          // Hypercar, la principal
    expect(Object.keys(carreras[0].porClase)).toEqual(expect.arrayContaining(["LMP2", "GT3"]));
  });
});
