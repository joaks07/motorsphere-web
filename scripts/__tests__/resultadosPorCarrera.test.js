// ════════════════════════════════════════════════════════════════════════════
//  De la parrilla de Wikipedia a posiciones carrera a carrera (DTM y GTWC)
//
//  Cada caso es una forma en que la parrilla engaña a un lector ingenuo: la
//  tripulación en una celda, el piloto que cambia de coche en una segunda fila,
//  el empate «=», los no clasificados que ocupan puesto sin puntuar y las tres
//  columnas de Spa que son una sola carrera.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import {
  leerParrilla, seccion, descuadres, puntosDeFila, resultadosDeParrilla, ficheroResultados, SERIES, SIN_PUNTOS, DESCUADRES_CONOCIDOS, gpDeTitulo, CARRERAS_REDUCIDAS, ganadoresDeTabla, descuadresPorGanador, corregirCeldas, CELDAS_ERRONEAS, fusionarClases, quitarRondas, WEC_SIN_POLE,
} from "../resultados-por-carrera.mjs";
import { TEMPORADA } from "../../src/config/temporada.js";

const tabla = (filas) => `<table>${filas.map(f => `<tr>${f}</tr>`).join("")}</table>`;
const th = (xs) => xs.map(x => `<th>${x}</th>`).join("");
const td = (xs) => xs.map(x => (x.startsWith("<td") ? x : `<td>${x}</td>`)).join("");
const codigo = (n) => n.split(" ")[0].toUpperCase();

describe("DTM: dos carreras por fin de semana", () => {
  const html = tabla([
    th(["Pos", "Driver", "RBR", "RBR", "ZAN", "ZAN", "Pts"]),
    // «1 3»: ganó habiendo sido 3º en la clasificación (+1).
    td(["1", "Ana Uno", "1 3", "2", "Ret", "1", "71"]),
    td(["2", "Bea Dos", "2", "1 1", "1", "DNS", "73"]),
  ]);

  it("cada columna es una carrera con su clave", () => {
    const p = leerParrilla(html);
    const r = resultadosDeParrilla(p, "dtm", codigo);
    expect(r.rounds.map(x => x.key)).toEqual(["RBR1", "RBR2", "ZAN1", "ZAN2"]);
    expect(r.rounds[0]).toMatchObject({ gp: "Red Bull Ring", carrera: 1 });
    expect(r.drivers.ANA).toEqual([1, 2, 99, 1]);
    // DNS no es abandono: no corrió.
    expect(r.drivers.BEA).toEqual([2, 1, 1, null]);
  });

  it("los puntos rehechos, con la bonificación de clasificación, cuadran con el total", () => {
    const p = leerParrilla(html);
    expect(descuadres(p, "dtm")).toEqual([]);
    expect(puntosDeFila(p.filas[0], p, "dtm")).toBe(71);
  });

  it("si una fila no cuadra, se dice cuál", () => {
    const p = leerParrilla(html.replace("<td>71</td>", "<td>70</td>"));
    expect(descuadres(p, "dtm")).toEqual([{ nombre: "Ana Uno", calculado: 71, oficial: 70 }]);
  });
});

describe("GTWC: coches, cambios de coche, empates y no clasificados", () => {
  const html = tabla([
    th(["Pos.", "Drivers", "Team", "SPA", "SPA", "SPA", "ZAN", "ZAN", "Points"]),
    th(["", "", "", "6hrs", "12hrs", "24hrs", "S1", "S2", ""]),
    // Ana y Bea comparten coche y cambian de equipo entre Spa y Zandvoort:
    // la segunda fila hereda posición, nombres y puntos.
    td(['<td rowspan="2">1</td>', '<td rowspan="2">Ana Uno<br>Bea Dos</td>', "T1", "1", "1", "1 P", "", "", '<td rowspan="2">78.5</td>']),
    td(["T2", "", "", "", "3", "1"]),
    td(["2", "Cai Tres", "T3", "2", "2", "2", "2", "2", "64.5"]),
    td(["=", "Dan Cuatro", "T3", "2", "2", "2", "2", "2", "64.5"]),
    `<td colspan="9">Not classified</td>`,
    // Eva ganó la primera de Zandvoort sin optar al título: el 1º no puntúa
    // para nadie y Cai, 2º en pista, cobra la victoria.
    td(["–", "Eva Cinco", "T9", "", "", "", "1", "Ret", "0"]),
  ]);

  it("Spa son tres columnas de puntos y una carrera; Zandvoort, dos", () => {
    const r = resultadosDeParrilla(leerParrilla(html), "gtws", codigo);
    expect(r.rounds.map(x => x.key)).toEqual(["SPA", "ZAN1", "ZAN2"]);
    expect(r.rounds[0]).toEqual({ key: "SPA", gp: "Spa-Francorchamps", flag: "🇧🇪" });
  });

  it("cada piloto del coche recibe su posición, también la de su otro coche", () => {
    const r = resultadosDeParrilla(leerParrilla(html), "gtws", codigo);
    expect(r.drivers.ANA).toEqual([1, 3, 1]);
    expect(r.drivers.BEA).toEqual([1, 3, 1]);
    expect(r.drivers.CAI).toEqual([2, 2, 2]);
    expect(r.drivers.DAN).toEqual([2, 2, 2]);
    // Un no clasificado entra si tiene ficha: su puesto en pista es real.
    expect(r.drivers.EVA).toEqual([null, 1, 99]);
  });

  it("los puntos pasan al siguiente clasificado y todo cuadra", () => {
    const p = leerParrilla(html);
    expect(p.filas.filter(f => f.fuera).map(f => f.nombres)).toEqual([["Eva Cinco"]]);
    expect(descuadres(p, "gtws")).toEqual([]);
  });

  it("un clasificado sin ficha no se inventa: se avisa", () => {
    const r = resultadosDeParrilla(leerParrilla(html), "gtws", (n) => (n === "Dan Cuatro" ? undefined : codigo(n)));
    expect(r.sinFicha).toEqual(["Dan Cuatro"]);
    expect(r.drivers.DAN).toBeUndefined();
  });

  it("dos resultados del mismo piloto en la misma carrera es un error de lectura", () => {
    const roto = html.replace(td(["T2", "", "", "", "3", "1"]), td(["T2", "", "", "", "3", "1"]).replace("<td></td>", "<td>5</td>"));
    expect(() => leerParrilla(roto)).toThrow(/dos resultados/);
  });
});

describe("sección", () => {
  it("el ancla se encuentra aunque la página cambie mayúsculas", () => {
    const html = `<h3 id="Drivers'_Championship">x</h3><table><tr><td>dentro</td></tr></table><h3 id="Otra">y</h3><table><tr><td>fuera</td></tr></table>`;
    const s = seccion(html, `id="Drivers'_championship"`);
    expect(s).toContain("dentro");
    expect(s).not.toContain("fuera");
    expect(seccion(html, `id="No_existe"`)).toBe("");
  });
});

describe("configuración", () => {
  it("toda excepción lleva su porqué", () => {
    for (const porSerie of Object.values(SIN_PUNTOS)) {
      for (const lista of Object.values(porSerie)) for (const x of lista) expect(x.motivo?.length).toBeGreaterThan(20);
    }
    for (const porSerie of Object.values(DESCUADRES_CONOCIDOS)) {
      for (const motivo of Object.values(porSerie)) expect(motivo.length).toBeGreaterThan(20);
    }
  });

  it("sin tabla de rondas, el nombre sale del enlace de la cabecera", () => {
    expect(gpDeTitulo("2026 Monaco Formula 2 round")).toBe("Monaco");
    expect(gpDeTitulo("2026 Dutch Superbike World Championship round")).toBe("Dutch");
    expect(gpDeTitulo("2026–27 Mexico City ePrix")).toBe("Mexico City");
    expect(gpDeTitulo("2026 Red Bull MotoGP Rookies Cup Misano round")).toBe("Misano");
  });

  it("las rondas escritas a mano tienen nombre y bandera", () => {
    for (const s of Object.values(SERIES)) {
      for (const [gp, flag] of Object.values(s.rondas || {})) {
        expect(gp.length).toBeGreaterThan(2);
        expect(flag.length).toBeGreaterThan(0);
      }
    }
  });

  it("el fichero generado se puede importar y trae lo escrito", async () => {
    const texto = ficheroResultados({ DTM: { rounds: [{ key: "RBR1", gp: "Red Bull Ring", flag: "🇦🇹", carrera: 1 }], drivers: { "dtm~ana": [null] } } }, "2026-11-15");
    const mod = await import(`data:text/javascript,${encodeURIComponent(texto)}`);
    expect(mod.RESULTADOS_POR_CARRERA.DTM.drivers["dtm~ana"]).toEqual([null]);
  });
});

describe("F2 y F3: maquetación, cabeceras al pie y tipos de carrera", () => {
  // Como la de Wikipedia: la wikitable va dentro de otra tabla, con dos filas
  // de cabecera (ronda y SR/FR), y las cabeceras se repiten al pie.
  const cab1 = `<th rowspan="2">Pos.</th><th rowspan="2">Driver</th><th colspan="2">ALB</th><th colspan="3">BAK</th><th rowspan="2">Points</th>`;
  const cab2 = th(["SR", "FR", "SR", "FR1", "FR2"]);
  const html = `<table><tr><td><table class="wikitable">${[
    cab1, cab2,
    td(["1", "Ana", "1", "1 P", "2", "1", "1"]) + "<td>94</td>",
    td(["2", "Bea", "2", "2", "1", "2", "2"]) + "<td>79</td>",
    cab2, cab1,
  ].map(f => `<tr>${f}</tr>`).join("")}</table></td></tr></table>`;

  it("lee la wikitable aunque vaya dentro de otra tabla y salta las cabeceras repetidas", () => {
    const p = leerParrilla(html);
    expect(p.filas.map(f => f.nombres[0])).toEqual(["Ana", "Bea"]);
    expect(p.rondas.map(r => r.tipos)).toEqual([["SR", "FR"], ["SR", "FR1", "FR2"]]);
  });

  it("con la subcabecera, las dos largas de Bakú puntúan como largas", () => {
    // Ana: sprint 1.º (10) + larga 1.º (25) + pole (2) en Albert Park, y en
    // Bakú sprint 2.º (8) + FR1 1.º (25) + FR2 1.º (25). Si FR1 contara como
    // sprint, saldría 10 en vez de 25.
    const p = leerParrilla(html);
    expect(puntosDeFila(p.filas[0], p, "f2")).toBe(10 + 25 + 2 + 8 + 25 + 25);
  });

  it("negrita es pole y cursiva vuelta rápida, si la celda no trae «P» ni «F» (FREC, Fórmula E)", () => {
    const html = `<table class="wikitable">${[
      `<th>Pos.</th><th>Driver</th><th>RBR</th><th>Points</th>`,
      `<td>1</td><td>Ana</td><td><b>1</b></td><td>27</td>`,
      `<td>2</td><td>Bea</td><td><i>2</i></td><td>19</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    const p = leerParrilla(html);
    expect(p.filas.map(f => f.celdas[0])).toEqual(["1 P", "2 F"]);
  });

  it("las carreras reducidas van por temporada", () => {
    expect(CARRERAS_REDUCIDAS[2026].f3["ALB:SR"].escala).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("IndyCar: puntos por puesto real, vueltas lideradas y la Indy 500", () => {
  const html = `<table class="wikitable">${[
    `<th>Pos</th><th>Driver</th><th>STP</th><th>INDY</th><th>D.C.</th><th>Pts</th>`,
    // STP: gana con pole, lideró y fue quien más (50+1+1+2). INDY: 7.º,
    // salió 1.º (12), lideró y fue quien más (26+12+1+2). D.C.: 30.º (5).
    `<td>1</td><td>Ana</td><td><b>1</b><sup>L</sup>*</td><td><b>7</b><sup>1L</sup>*</td><td>30</td><td>100</td>`,
    // Puesto real: 26.º son 5 aunque solo haya dos en la tabla.
    `<td>2</td><td>Bea</td><td>26</td><td>2<sup>L</sup></td><td>1</td><td>96</td>`,
  ].map(f => `<tr>${f}</tr>`).join("")}</table>`;

  it("lee «INDY» y «D.C.» como rondas y la clave queda limpia", () => {
    const p = leerParrilla(html);
    expect(p.rondas.map(r => r.ronda)).toEqual(["STP", "INDY", "D.C."]);
    const { rounds } = resultadosDeParrilla(p, "indycar", codigo);
    expect(rounds.map(r => r.key)).toEqual(["STP", "INDY", "DC"]);
    expect(rounds.map(r => r.gp)).toEqual(["St. Petersburg", "Indianapolis 500", "Washington D.C."]);
  });

  it("los puntos cuadran: pole, vueltas, más vueltas y clasificación de la Indy 500", () => {
    const p = leerParrilla(html);
    expect(puntosDeFila(p.filas[0], p, "indycar")).toBe(54 + 41 + 5);
    expect(puntosDeFila(p.filas[1], p, "indycar")).toBe(5 + 41 + 50);
    expect(descuadres(p, "indycar", {})).toEqual([]);
  });
});

describe("una celda con solo la pole", () => {
  it("la pole de una carrera aún sin correr ya puntúa", () => {
    const html = `<table class="wikitable">${[
      `<th>Pos.</th><th>Driver</th><th>ABU</th><th>ABU</th><th>Points</th>`,
      `<th></th><th></th><th>SR</th><th>FR</th><th></th>`,
      `<td>1</td><td>Ana</td><td>Ret</td><td><sup>P</sup></td><td>2</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    const p = leerParrilla(html);
    expect(puntosDeFila(p.filas[0], p, "f2")).toBe(2);
  });
});

describe("F1 Academy: apertura, parrilla invertida y carrera larga", () => {
  const { puntos } = SERIES.f1_academy;
  const vale = (n, total, puesto, marcas = []) => {
    const { escala, bonus } = puntos("COA", n, total);
    return escala[puesto - 1] + bonus(marcas, puesto);
  };

  it("rondas de tres: apertura y larga con el baremo grande, la del medio invertida", () => {
    expect(vale(0, 3, 1, ["P", "F"])).toBe(25 + 1);   // la pole de la apertura no puntúa
    expect(vale(1, 3, 1, ["F"])).toBe(10 + 1);
    expect(vale(2, 3, 1, ["P", "F"])).toBe(25 + 2 + 1);
  });

  it("rondas de dos: invertida y larga", () => {
    expect(vale(0, 2, 2)).toBe(8);
    expect(vale(1, 2, 2)).toBe(18);
  });

  it("la vuelta rápida puntúa en el top 8 de la invertida y en el top 10 de las otras", () => {
    expect(puntos("COA", 1, 3).bonus(["F"], 9)).toBe(0);
    expect(puntos("COA", 0, 3).bonus(["F"], 9)).toBe(1);
  });
});

describe("series sin total que cuadre: cada carrera con su ganador", () => {
  const resultados = `<table class="wikitable">${[
    `<th>No.</th><th>Race</th><th>Winning driver</th>`,
    `<td></td><td>Clash</td><td>Eva</td>`,           // exhibición: sin número, no cuenta
    `<td>1</td><td>Daytona 500</td><td>Ana</td>`,
    `<td>2</td><td>Atlanta</td><td>Xavi</td>`,       // no opta al título: no tiene fila
    `<td>3</td><td>Daytona</td><td>Bea Cid</td>`,
  ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
  const parrilla = (celdas) => leerParrilla(`<table class="wikitable">${[
    `<th>Pos</th><th>Driver</th><th>DAY</th><th>ATL</th><th>DAY</th><th>Points</th>`,
    ...celdas.map(([n, ...c], i) => `<td>${i + 1}</td><td>${n}</td>${c.map(x => `<td>${x}</td>`).join("")}<td>9</td>`),
  ].map(f => `<tr>${f}</tr>`).join("")}</table>`);

  it("lee los ganadores por número de carrera", () => {
    expect(ganadoresDeTabla(resultados)).toEqual(["Ana", "Xavi", "Bea Cid"]);
  });

  it("casa: el «1» es del ganador, y si el ganador no tiene fila nadie lleva el «1»", () => {
    const p = parrilla([["Ana", "1", "2", "2"], ["Bea Cid", "2", "3", "1"]]);
    expect(descuadresPorGanador(p, ganadoresDeTabla(resultados))).toEqual([]);
  });

  it("no casa si el «1» es de otro o si un puesto se repite", () => {
    const p = parrilla([["Ana", "2", "2", "1"], ["Bea Cid", "2", "3", "2"]]);
    const mal = descuadresPorGanador(p, ganadoresDeTabla(resultados)).map(d => d.nombre);
    expect(mal).toContain("DAY (carrera 1): puesto 2 repetido");
    expect(mal).toContain("DAY (carrera 3): ganador");
  });

  it("en resistencia los dos del coche comparten puesto y gana el que encabeza", () => {
    const p = parrilla([["Ana", "1", "2", "1"], ["Bea Cid", "1", "3", "2"]]);
    const ganadores = ["Ana Bea Cid", "Xavi", "Ana"];
    expect(descuadresPorGanador(p, ganadores, ["DAY"])).toEqual([]);
    expect(descuadresPorGanador(p, ganadores)).not.toEqual([]);
  });

  it("la segunda visita a una sede tiene su propia clave", () => {
    const p = parrilla([["Ana", "1", "2", "2"]]);
    const { rounds } = resultadosDeParrilla(p, "nascar", codigo);
    expect(rounds.map(r => r.key)).toEqual(["DAY", "ATL", "DAY2"]);
    expect(rounds[2].gp).toBe("Daytona");
  });

  it("una celda errónea con su prueba se vacía", () => {
    expect(Object.values(CELDAS_ERRONEAS.nascar["B. J. McLeod"])[0]).toMatch(/Gilliland/);
    const p = parrilla([["B. J. McLeod", "1", "", ""]]);
    p.filas[0].celdas[30] = "33";
    expect(corregirCeldas(p, "nascar").filas[0].celdas[30]).toBe("");
  });
});

describe("resistencia: clases", () => {
  it("los ganadores de una clase, sin las carreras que no corrió", () => {
    const html = `<table class="wikitable">${[
      `<th>Rnd</th><th>Circuit</th><th>GTP Winning Drivers</th><th>GTD Winning Drivers</th>`,
      `<td>1</td><td>Daytona</td><td>#7 Porsche</td><td>#57 Winward</td>`,
      `<td>1</td><td>Daytona</td><td>Ana Bea</td><td>Cris Dani</td>`,
      `<td>2</td><td>Virginia</td><td>did not participate</td><td>Eva Fe</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    expect(ganadoresDeTabla(html, /^GTP Winning Drivers$/i)).toEqual(["Ana Bea"]);
    expect(ganadoresDeTabla(html, /^GTD Winning Drivers$/i)).toEqual(["Cris Dani", "Eva Fe"]);
  });

  it("una clase se junta con la principal: rondas que solo corrió ella y su clase", () => {
    const base = { rounds: [{ key: "DAY" }, { key: "IMS" }], drivers: { AAA: [1, 2], RTY: [3, null] } };
    const gtd = { rounds: [{ key: "DAY" }, { key: "VIR" }, { key: "IMS" }], drivers: { CCC: [1, 1, 4], RTY: [null, 2, null] } };
    const r = fusionarClases(base, gtd, "GTD");
    expect(r.rounds.map(x => x.key)).toEqual(["DAY", "VIR", "IMS"]);
    expect(r.drivers.AAA).toEqual([1, null, 2]);
    expect(r.drivers.CCC).toEqual([1, 1, 4]);
    expect(r.clases).toEqual({ CCC: "GTD" });
    // Ya en la principal: no se le mezclan puestos de otra clase.
    expect(r.drivers.RTY).toEqual([3, null, null]);
  });

  it("WEC: Le Mans puntúa doble y Fuji 2026 no dio punto de pole", () => {
    const { puntos } = SERIES.wec;
    expect(puntos("LMS").escala[0]).toBe(50);
    expect(puntos("IMO").bonus(["P"], 1)).toBe(1);
    // Fuji 2026 se anotó sin punto de pole; los demás años, sí.
    expect(WEC_SIN_POLE[2026]).toContain("FUJ");
    expect(puntos("FUJ").bonus(["P"], 1)).toBe(WEC_SIN_POLE[TEMPORADA]?.includes("FUJ") ? 0 : 1);
  });
});

describe("ELMS y Asian LMS: el fondo dice quién no puntúa", () => {
  const html = `<table class="wikitable">${[
    `<th>Pos</th><th>Driver</th><th>BAR</th><th>LEC</th><th>Points</th>`,
    `<td>1</td><td>Ana</td><td>1</td><td style="background:#CFCFFF">3</td><td>25</td>`,
  ].map(f => `<tr>${f}</tr>`).join("")}</table>`;

  it("un puesto con fondo «sin puntos» no cobra la escala", () => {
    const p = leerParrilla(html);
    expect(puntosDeFila(p.filas[0], p, "elms_lmp3")).toBe(25);
    expect(descuadres(p, "elms_lmp3")).toEqual([]);
  });

  it("el número de carrera también puede venir como «Round»", () => {
    const res = `<table class="wikitable">${[
      `<th>Round</th><th>Circuit</th><th>LMP3 Winning Drivers</th>`,
      `<td>1</td><td>Sepang</td><td>Ana Bea</td>`,
      `<td>2</td><td>Sepang</td><td>Cris</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    expect(ganadoresDeTabla(res, /^LMP3 Winning Drivers$/i)).toEqual(["Ana Bea", "Cris"]);
  });
});

describe("Super GT y BSB", () => {
  it("«separar»: dos visitas seguidas en la tabla son dos fines de semana", () => {
    const html = `<table class="wikitable">${[
      `<th>Pos</th><th>Driver</th><th>FUJ1</th><th>FUJ2</th><th>Points</th>`,
      `<td>1</td><td>Ana</td><td>1</td><td>2</td><td>35</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    expect(leerParrilla(html).rondas).toHaveLength(1);
    expect(leerParrilla(html, { separar: ["FUJ"] }).rondas.map(r => r.ronda)).toEqual(["FUJ1", "FUJ2"]);
  });

  it("BSB: tres carreras por ronda («R1», «R2», «R3»), cada una con su ganador", () => {
    const html = `<table class="wikitable">${[
      `<th colspan="2">Round</th><th>Circuit</th><th>Winning rider</th>`,
      `<td rowspan="3">1</td><td>R1</td><td rowspan="3">Oulton Park</td><td>Ana</td>`,
      `<td>R2</td><td>Bea</td>`,
      `<td>R3</td><td>Ana</td>`,
      `<td rowspan="3">2</td><td>R1</td><td rowspan="3">Donington</td><td>Cris</td>`,
      `<td>R2</td><td>Ana</td>`,
      `<td>R3</td><td>Bea</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    expect(ganadoresDeTabla(html, /^winning rider$/i)).toEqual(["Ana", "Bea", "Ana", "Cris", "Ana", "Bea"]);
  });
});

describe("IndyNXT y Supercars", () => {
  it("«Rd.» es el número de carrera y «Race winner» puede ocupar dos columnas", () => {
    const html = `<table class="wikitable">${[
      `<th rowspan="2">Rd.</th><th rowspan="2">Track</th><th colspan="2">Race winner</th>`,
      `<th>Driver</th><th>Team</th>`,
      `<td>1</td><td>St. Petersburg</td><td>Ana</td><td>Equipo</td>`,
      `<td>2</td><td>Arlington</td><td>Bea</td><td>Equipo</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`;
    expect(ganadoresDeTabla(html, /^race winner$/i)).toEqual(["Ana", "Bea"]);
  });

  it("una ronda sin verificar sale de la parrilla y dice qué carreras ocupaba", () => {
    const p = leerParrilla(`<table class="wikitable">${[
      `<th>Pos</th><th>Driver</th><th>SMP</th><th>BAR</th><th>BAR</th><th>ADE</th><th>Points</th>`,
      `<td>1</td><td>Ana</td><td>1</td><td>2</td><td>1</td><td>3</td><td>9</td>`,
    ].map(f => `<tr>${f}</tr>`).join("")}</table>`);
    expect(quitarRondas(p, ["BAR"])).toEqual([2, 3]);
    expect(p.rondas.map(r => r.ronda)).toEqual(["SMP", "ADE"]);
    expect(p.filas[0].celdas).toEqual(["1", "3"]);
  });
});
