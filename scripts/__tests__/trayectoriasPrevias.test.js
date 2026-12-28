import { describe, it, expect } from "vitest";
import { limpiar, tablasDeWikitexto } from "../wikitexto.js";
import { anioDe, carreraDeArticulo, esSuArticulo, nacimientoDe, POR_ANIO, puestoDe, serieDeArticulo, temporadasDe } from "../trayectorias-previas.js";

// Recortes con la forma real de los artículos.
const COCHES = `
== Karting record ==
=== Karting career summary ===
{| class="wikitable"
! Season !! Series !! Team !! Position
|-
| 2012 || [[Super 1 National Championships]] – IAME Cadet || Ricky Flynn || {{Position|1st}}
|-
| 2012 || LGM Series – IAME Cadet || || 14th
|}
== Racing record ==
=== Racing career summary ===
{| class="wikitable"
! Season !! Series !! Team !! Races !! Wins !! Poles !! F/Laps !! Podiums !! Points !! Position
|-
! rowspan=2 | 2015
| [[MSA Formula|MSA Formula Championship]] || [[Carlin]] || 30 || 8 || 10 || 9 || 15 || 413 || style="background:#FFFFBF;"| '''1st'''
|-
| [[ADAC Formula 4]] || [[Mücke Motorsport]] || 8 || 1 || 0 || 1 || 6 || 131 || 8th
|-
! 2017
| [[Macau Grand Prix]] || Carlin || 1 || 0 || 0 || 0 || 1 || N/A || 2nd
|-
! 2018
| [[Pau Grand Prix]] || Carlin || 1 || 1 || 0 || 0 || 1 || N/A || 1st
|-
! 2016–17
| [[MRF Challenge Formula 2000 Championship]] || MRF || 4 || 1 || 0 || 0 || 2 || 73 || 12th
|-
! 2019
| [[FIA Formula 2 Championship]] || Carlin || 2 || 0 || 0 || 0 || 0 || 0 || NC
|-
! 2027
| [[Formula One]] || McLaren || 3 || 0 || 0 || 0 || 0 || 12 || 5th*
|}`;

const MOTOS = `
== Career statistics ==
=== Grand Prix motorcycle racing ===
==== By season ====
{| class="wikitable"
! Season !! Class !! Motorcycle !! Team !! Race !! Win !! Podium !! Pole !! FLap !! Pts !! Plcd
|-
! {{MGP|2012|Moto2}}
| [[Moto2]] || Suter || Team CatalunyaCaixa || 17 || 9 || 14 || 7 || 5 || 328 || '''1st'''
|-
! {{MGP|2013}}
| [[MotoGP]] || Honda || Repsol Honda || 18 || 6 || 16 || 9 || 11 || 334 || '''1st'''
|}`;

const NASCAR = `
== Motorsports career results ==
=== NASCAR ===
==== Camping World East Series ====
{| class="wikitable"
! colspan=7 | NASCAR Camping World East Series results
|-
! Year !! Team !! 1 !! 2 !! NCWESC !! Pts !! Ref
|-
! 2009
| Joe Gibbs Racing || GRE 1 || TRI 6 || 3rd || 1500 || [1]
|}
==== Nationwide Series ====
{| class="wikitable"
! colspan=7 | NASCAR Nationwide Series results
|-
! Year !! Team !! 1 !! 2 !! NNSC !! Pts !! Ref
|-
! 2007
| Joe Gibbs Racing || DAY 1 || CAL 6 || 5th || 3500 || [1]
|-
! 2009
| Joe Gibbs Racing || DAY 1 || CAL 6 || 78th || 0 || [1]
|}`;

const lineas = (w, hasta = 2026) => temporadasDe(carreraDeArticulo(w), hasta);
const de = (w, anio, hasta) => lineas(w, hasta).filter((f) => f[0] === anio);

describe("lector de wikitexto", () => {
  it("quita enlaces, plantillas y formato", () => {
    expect(limpiar("'''[[Prema Racing|Prema]]'''")).toBe("Prema");
    expect(limpiar("{{MGP|2012|Moto2}}")).toBe("2012");
  });
  it("lee la tabla que va dentro de otra", () => {
    const tablas = tablasDeWikitexto('== X ==\n{|\n|\n{| class="wikitable"\n! Pos !! Driver\n|-\n| 1 || Rusinov\n|}\n|\n{| class="wikitable"\n! Color\n|}\n|}');
    expect(tablas.some((t) => t.filas[1]?.[1]?.t === "Rusinov")).toBe(true);
  });
  it("reparte las celdas que ocupan varias filas", () => {
    const [t] = tablasDeWikitexto('{| class="wikitable"\n! A !! B\n|-\n| rowspan=2 | x || 1\n|-\n| 2\n|}');
    expect(t.filas.map((f) => f.map((c) => c.t))).toEqual([["A", "B"], ["x", "1"], ["x", "2"]]);
  });
  it("sabe en qué sección está cada tabla", () => {
    expect(tablasDeWikitexto(MOTOS)[0].secciones).toEqual(["Career statistics", "Grand Prix motorcycle racing", "By season"]);
  });
});

describe("puestos y años", () => {
  it("un puesto es un número; NC, Ret y N/A no lo son", () => {
    expect(["1st", "T5th", "12", "3rd"].map(puestoDe)).toEqual([1, 5, 12, 3]);
    expect(["NC", "Ret", "N/A", "", "†"].map(puestoDe)).toEqual([null, null, null, null, null]);
  });
  it("una temporada a caballo se fecha por el año en que acaba", () => {
    expect(["2014", "2016–17", "1999–2000", "2015-16"].map(anioDe)).toEqual([2014, 2017, 2000, 2016]);
  });
});

describe("la carrera que sale del artículo", () => {
  it("lee el resumen: título, equipo, puntos y victorias", () => {
    expect(de(COCHES, 2015)).toContainEqual([2015, "MSA Formula", 1, 413, 8, "Carlin"]);
    expect(de(COCHES, 2015)).toContainEqual([2015, "F4 Alemania (ADAC)", 8, 131, 1, "Mücke Motorsport"]);
  });
  it("sin puesto final no hay línea, y la temporada sin acabar tampoco", () => {
    expect(de(COCHES, 2019)).toEqual([]);
    expect(de(COCHES, 2027, 2027)).toEqual([]);
  });
  it("una carrera suelta solo sale si la ganó, y no hace campeón", () => {
    expect(lineas(COCHES).some((f) => /Macau/.test(f[1]))).toBe(false);
    expect(de(COCHES, 2018)).toEqual([[2018, "Pau Grand Prix", 1, null, 1, "Carlin", "p"]]);
  });
  it("del karting, solo el mejor podio del año", () => {
    expect(de(COCHES, 2012).map((f) => f[1])).toEqual(["Karting · Super 1 National Championships IAME Cadet"]);
  });
  it("en motos el campeonato es la cilindrada", () => {
    expect(lineas(MOTOS).map((f) => f.slice(0, 5))).toEqual([[2012, "moto2", 1, 328, 9], [2013, "motogp", 1, 334, 6]]);
  });
  it("fuera del Mundial, la cilindrada es la clase del campeonato de la sección", () => {
    // Rossi, 1994: campeón de Italia de 125cc, no del mundo.
    const w = `
== Junior career ==
=== Italian Sport Production Championship ===
==== By season ====
{| class="wikitable"
! Season !! Class !! Motorcycle !! Team !! Pts !! Plcd
|-
! 1994
| 125cc || Cagiva Mito 125 || Lucky Explorer || N/A || 1st
|}`;
    expect(lineas(w).map((f) => f.slice(0, 3))).toEqual([[1994, "Italian Sport Production Championship · 125cc", 1]]);
  });
  it("la misma temporada en dos tablas, con la clase escrita de dos formas, es una", () => {
    const tabla = (titulo, clase) => `=== FIM European Superstock 600 Championship ===\n==== ${titulo} ====\n{| class="wikitable"\n! Season !! Class !! Team !! Pts !! Plcd\n|-\n| 2013 || ${clase} || Italia || 154 || 1st\n|}\n`;
    expect(lineas(`== Career ==\n${tabla("By season", "European<br>Superstock<br>600")}${tabla("Races by year", "Superstock 600")}`)).toHaveLength(1);
  });
  it("los resultados completan los años que el resumen no cubre, sin repetir los demás", () => {
    const w = `${COCHES}\n=== Complete ADAC GT Masters results ===\n{| class="wikitable"\n! Year !! Team !! 1 !! DC !! Points\n|-\n| 2015 || Audi || 3 || 9th || 40\n|-\n| 2020 || Audi || 1 || 4th || 90\n|}`;
    expect(lineas(w).filter((f) => f[1] === "ADAC GT Masters").map((f) => f[0])).toEqual([2020]);
  });
  it("una carrera virtual no es una temporada", () => {
    expect(lineas(COCHES.replace("MRF Challenge Formula 2000 Championship", "Porsche Carrera Cup Asia Virtual Edition")).some((f) => /virtual/i.test(f[1]))).toBe(false);
  });
  it("en NASCAR el puesto va bajo las siglas, y sin puntuar no hay resultado", () => {
    expect(lineas(NASCAR).map((f) => f.slice(0, 3))).toEqual([[2007, "NASCAR Busch", 5], [2009, "NASCAR Camping World East Series", 3]]);
  });
  it("en motocross la categoría va con el año", () => {
    const w = "== Career ==\n=== MXGP results ===\n{| class=\"wikitable\"\n! Year !! Rnd 1 !! Rnd 2 !! Place\n|-\n| 2012 MX2 || 1 || 2 || 1st\n|-\n| 2018 MXGP || 1 || 1 || 1st\n|}";
    expect(lineas(w).map((f) => f.slice(0, 3))).toEqual([[2012, "MX2", 1], [2018, "mxgp", 1]]);
  });
  it(`como mucho ${POR_ANIO} campeonatos por año, los que más dicen de él`, () => {
    const fila = (serie, puesto, clave) => ({ tabla: 1, anio: 2015, serie, puesto, puntos: 10, carreras: 10, victorias: 0, equipo: "", clave });
    const t = temporadasDe({ carreras: [fila("Serie A", 12), fila("Serie B", 1), fila("Serie C", 3), fila("Formula One", 15), fila("Serie D", 67)], karting: [] }, 2026);
    expect(t.map((f) => f[1]).sort()).toEqual(["Serie B", "Serie C", "f1"]);
  });
});

describe("a qué campeonato nuestro corresponde", () => {
  const clave = (s, y) => serieDeArticulo(s, y).clave, nombre = (s, y) => serieDeArticulo(s, y).nombre;
  it("el mismo nombre no fue siempre el mismo campeonato", () => {
    expect(clave("FIA Formula 2 Championship", 2018)).toBe("f2");
    expect(clave("FIA Formula 2 Championship", 2010)).toBeNull();      // la F2 de Palmer
    expect(clave("FIA Formula 3 Championship", 2019)).toBe("f3");
    expect(nombre("Supercars Championship", 2012)).toBe("V8 Supercars");
  });
  it("cada año con el nombre de entonces", () => {
    expect([2005, 2010, 2016].map((y) => nombre("NASCAR Xfinity Series", y))).toEqual(["NASCAR Busch", "NASCAR Nationwide", "NASCAR Xfinity"]);
    expect([2003, 2005].map((y) => nombre("JGTC/Super GT - GT500", y))).toEqual(["JGTC GT500", "Super GT"]);
    expect(clave("Indy Lights presented by Cooper Tires", 1997)).toBe("indynxt");
    expect(clave("NASCAR Nextel Cup", 2007)).toBe("nascar");
  });
  it("en resistencia se conserva la clase", () => {
    expect(serieDeArticulo("European Le Mans Series - LMP2", 2017)).toEqual({ clave: "elms", nombre: "ELMS LMP2" });
  });
});

describe("¿es su artículo?", () => {
  const carrera = (anio, serie) => ({ carreras: [{ anio, serie }] });
  it("lo es si corrió la misma serie el mismo año que en nuestras tablas", () => {
    expect(esSuArticulo(carrera(2020, "FIA Formula 2 Championship"), [[2020, "f2", 3]])).toBe(true);
    expect(esSuArticulo(carrera(1994, "CART PPG Indy Car World Series"), [[2024, "moto3", 9]])).toBe(false);
  });
  it("con tablas que no cuadran, cumplir años el mismo día no basta", () => {
    const dia = { anio: 1999, mes: 11, dia: 13 };
    expect(esSuArticulo(carrera(2010, "GP2 Series"), [[2024, "moto3", 9]], dia, dia)).toBe(false);
    expect(esSuArticulo(carrera(2010, "GP2 Series"), [], dia, dia)).toBe(true);
  });
  it("lee la fecha de nacimiento en sus dos formas", () => {
    expect(nacimientoDe("{{birth date and age|df=yes|1999|11|13}}")).toEqual({ anio: 1999, mes: 11, dia: 13 });
    expect(nacimientoDe("{{birth-date and age|13 November 1999}}")).toEqual({ anio: 1999, mes: 11, dia: 13 });
  });
});
