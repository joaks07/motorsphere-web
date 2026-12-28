// ════════════════════════════════════════════════════════════════════════════
//  De la tabla de la fuente a una propuesta revisable
//
//  Cada bloqueo de aquí es un dato falso que no llega a publicarse. Casi todos
//  salieron de la primera propuesta real: MotoAmerica iba por detrás, un GP en
//  curso contaba como disputado y «Carlos Sainz Jr.» entraba como piloto nuevo.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { lecturaDeHtml, tripulacionesDeHtml, equiposDeHtml } from "../comprobar-standings.mjs";
import { proponerTabla, proponerSerie, rondasDe, curvaDe, ficheroAuto, posicionDeCelda, resultadosDe, extrasDeCelda } from "../proponer-standings.js";
import { banderaDe, clave } from "../standings-fuentes.js";
import { conDatosDeFuente, curvasConDatosDeFuente } from "../../src/data/standingsAuto.js";

const tabla = (filas) => `<table>${filas.map(f => `<tr>${f}</tr>`).join("")}</table>`;
const th = (xs) => xs.map(x => `<th>${x}</th>`).join("");
const td = (xs) => xs.map(x => `<td>${x}</td>`).join("");
const fila = (pos, nombre, pts, extra = {}) => ({ pos, nombre, pts, wins: 0, podiums: 0, resultados: [], ...extra });
const lectura = (...filas) => ({ filas, rondas: null });

describe("leer las rondas de la parrilla", () => {
  const parrilla = (celdas) => tabla([
    th(["Pos.", "Driver", ...celdas.cabecera, "Points"]),
    ...celdas.filas.map((f, i) => td([String(i + 1), `Piloto ${"ABCDE"[i]}`, ...f, String(90 - i)])),
  ]);

  it("una ronda con la jornada en curso no cuenta como disputada", () => {
    // Pasó con el GP de México: una pole y una retirada antes de correr. Un
    // `done` adelantado acerca al campeón, y eso es lo que no puede pasar.
    const { rondas } = lecturaDeHtml(parrilla({
      cabecera: ["AUS", "MEX", "BRA"],
      filas: [["1", "2 P", ""], ["2", "WD", ""], ["3", "", ""], ["4", "", ""]],
    }));
    expect(rondas).toMatchObject({ eventos: 3, eventosJugados: 1, carreras: 3, carrerasJugadas: 1 });
  });

  it("cuenta la ronda cuyo domingo se canceló si el sprint se corrió", () => {
    const { rondas } = lecturaDeHtml(parrilla({
      cabecera: ["AUS", "MAL"],
      filas: [["C 1", "1"], ["C 2", "2"], ["C 3", "3"], ["C 4", "4"]],
    }));
    expect(rondas.eventosJugados).toBe(2);
  });

  it("una cancelada del todo no cuenta", () => {
    const { rondas } = lecturaDeHtml(parrilla({
      cabecera: ["AUS", "MAL"],
      filas: [["1", "C"], ["2", "C"], ["3", "C"], ["4", "C"]],
    }));
    expect(rondas.eventosJugados).toBe(1);
  });

  it("agrupa en un evento las carreras del mismo fin de semana", () => {
    const { rondas } = lecturaDeHtml(parrilla({
      cabecera: ["RBR", "RBR", "ZAN", "ZAN"],
      filas: [["1", "2", "", ""], ["2", "1", "", ""], ["3", "3", "", ""], ["4", "4", "", ""]],
    }));
    expect(rondas).toMatchObject({ eventos: 2, eventosJugados: 1, carreras: 4, carrerasJugadas: 2 });
  });

  it("toma como última ronda el título del enlace, sin el año", () => {
    const html = tabla([
      th(["Pos.", "Driver", `<a href="#" title="2026 Dutch Grand Prix">NED</a>`, "Points"]),
      td(["1", "A", "1", "25"]), td(["2", "B", "2", "18"]), td(["3", "C", "3", "15"]),
    ]);
    expect(lecturaDeHtml(html).rondas.ultima).toBe("Dutch Grand Prix");
  });
});

describe("victorias y podios", () => {
  it("cuenta solo la posición de carrera, no el sprint", () => {
    const html = tabla([
      th(["Pos.", "Driver", "AUS", "CHN", "JPN", "Points"]),
      td(["1", "A", "2 1 P", "Ret 1", "3", "50"]),
      td(["2", "B", "1", "4", "4", "40"]),
      td(["3", "C", "3", "1", "1", "30"]),
    ]);
    const { filas } = lecturaDeHtml(html);
    // A gana dos sprints y ninguna carrera.
    expect(filas[0]).toMatchObject({ wins: 0, podiums: 2 });
  });

  it("suma a un equipo los resultados de su segundo coche", () => {
    const html = `<table>
      <tr><th>Pos.</th><th>Team</th><th>AUS</th><th>Points</th></tr>
      <tr><th rowspan="2">1</th><td rowspan="2">Equipo A</td><td>2</td><th rowspan="2">40</th></tr>
      <tr><td>1</td></tr>
      <tr><th>2</th><td>Equipo B</td><td>3</td><th>15</th></tr>
      <tr><th>3</th><td>Equipo C</td><td>4</td><th>12</th></tr>
    </table>`;
    expect(lecturaDeHtml(html).filas[0]).toMatchObject({ nombre: "Equipo A", wins: 1, podiums: 2 });
  });
});

describe("erratas de la página", () => {
  it("una celda vacía delante de la cabecera no corre las columnas", () => {
    // Tabla LMP2 de Asian LMS: la fila de títulos lleva una columna de más.
    const html = tabla([
      th(["", "Pos.", "Team", "Car", "SEP", "Points"]),
      td(["1", "#4 CrowdStrike Racing", "Oreca 07", "1", "109"]),
      td(["2", "#47 Cetilar Racing", "Oreca 07", "2", "81"]),
      td(["3", "#25 Algarve Pro Racing", "Oreca 07", "3", "74"]),
    ]);
    const { filas, rondas } = lecturaDeHtml(html);
    expect(filas[0]).toMatchObject({ nombre: "CrowdStrike Racing", dorsal: "4", pts: 109, coche: "Oreca 07", wins: 1 });
    expect(rondas.eventos).toBe(1);
  });

  it("una fila sin posición no convierte el dorsal en posición", () => {
    const html = tabla([
      th(["Pos.", "Car", "Team", "Points"]),
      td(["1", "33", "TF Sport", "92"]), td(["2", "92", "Manthey", "74"]), td(["3", "34", "Turkey", "70"]),
      td(["", "99", "Sin clasificar", "0"]),
    ]);
    expect(lecturaDeHtml(html).filas).toHaveLength(3);
  });
});

describe("tablas sin parrilla", () => {
  const sinCarreras = tabla([
    th(["Pos.", "Team", "Points"]),
    td(["1", "Topp Racing", "331"]), td(["2", "Kellymoss", "301"]), td(["3", "Otro", "100"]),
  ]);

  it("no inventa cero victorias: no lo sabe", () => {
    expect(lecturaDeHtml(sinCarreras).filas[0].wins).toBeUndefined();
  });

  it("conserva las victorias que ya teníamos", () => {
    const { filas } = proponerTabla({
      tipo: "teams", nuestras: [{ pos: 1, prev: 1, name: "Topp Racing", flag: "🇺🇸", pts: 300, wins: 4 }],
      lectura: lecturaDeHtml(sinCarreras),
    });
    expect(filas[0].wins).toBe(4);
  });
});

describe("nombres", () => {
  it("una tripulación conserva la separación entre pilotos", () => {
    const html = tabla([
      th(["Pos.", "Drivers", "Points"]),
      td(["1", "Lucas Auer<br />Maro Engel", "131.5"]), td(["2", "B", "100"]), td(["3", "C", "90"]),
    ]);
    expect(lecturaDeHtml(html).filas[0].nombre).toBe("Lucas Auer / Maro Engel");
  });

  it("quita las marcas de novato y de título", () => {
    const html = tabla([
      th(["Pos.", "Driver", "Points"]),
      td(["1", "Dennis Hauger RY", "50"]), td(["2", "Broc Feeney (SC)", "40"]), td(["3", "Caio Collet R", "30"]),
    ]);
    expect(lecturaDeHtml(html).filas.map(f => f.nombre)).toEqual(["Dennis Hauger", "Broc Feeney", "Caio Collet"]);
  });

  it("el sufijo familiar no separa a la misma persona", () => {
    expect(clave("Carlos Sainz Jr.")).toBe(clave("Carlos Sainz"));
  });

  it("una letra sin descomposición sigue siendo una letra", () => {
    expect(clave("Borys Łyżeń")).toBe(clave("Borys Lyzen"));
  });

  it("traduce el país de la bandera", () => {
    expect(banderaDe("Germany")).toBe("🇩🇪");
    expect(banderaDe("Atlantis")).toBe("");
  });
});

describe("tabla propuesta", () => {
  const nuestras = [
    { pos: 1, prev: 2, name: "Ana", team: "Rojo", flag: "🇪🇸", pts: 50, wins: 2, podiums: 3, code: "ANA" },
    { pos: 2, prev: 1, name: "Bea", team: "Azul", flag: "🇮🇹", pts: 40, wins: 1, podiums: 2 },
    { pos: 3, prev: 3, name: "Cris", team: "Verde", flag: "🇫🇷", pts: 30, wins: 0, podiums: 1 },
  ];
  const leida = (extra = []) => lectura(
    fila(1, "Bea", 70, { wins: 3, podiums: 4 }), fila(2, "Ana", 60, { wins: 2, podiums: 3 }),
    fila(3, "Cris", 40), ...extra);

  it("la fuente manda el orden; lo nuestro aporta lo que ella no trae", () => {
    const { filas, bloqueos } = proponerTabla({ tipo: "drivers", nuestras, lectura: leida() });
    expect(bloqueos).toEqual([]);
    expect(filas[0]).toMatchObject({ pos: 1, prev: 2, name: "Bea", team: "Azul", flag: "🇮🇹", pts: 70, wins: 3 });
    expect(filas[1]).toMatchObject({ pos: 2, prev: 1, name: "Ana", code: "ANA" });
  });

  it("sin cambios conserva `prev`, o cada semana saldría un diff vacío", () => {
    const sinCambio = lectura(fila(1, "Ana", 50), fila(2, "Bea", 40), fila(3, "Cris", 30));
    expect(proponerTabla({ tipo: "drivers", nuestras, lectura: sinCambio }).filas[0].prev).toBe(2);
  });

  it("la bandera genérica de los datos manuales cede ante la de la fuente", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Guillaume Bouzar", team: "—", flag: "🏳️", pts: 10 }],
      lectura: lectura(fila(1, "Guillaume Bouzar", 240, { pais: "France" }), fila(2, "Otra", 90), fila(3, "Otro", 80)),
    });
    expect(filas[0].flag).toBe("🇫🇷");
  });

  it("avisa de quien entra sin equipo", () => {
    const { filas, avisos } = proponerTabla({
      tipo: "drivers", nuestras, lectura: leida([fila(4, "Dani Nuevo", 10, { pais: "Spain" })]),
    });
    expect(filas[3]).toMatchObject({ name: "Dani Nuevo", flag: "🇪🇸", team: "" });
    expect(avisos.join()).toContain("Dani Nuevo: entra sin equipo");
  });

  it("completa el equipo con la lista de inscritos", () => {
    const { filas, avisos } = proponerTabla({
      tipo: "drivers", nuestras, equipos: { danigomez: "Equipo Inscrito" },
      lectura: leida([fila(4, "Dani Gómez", 10)]),
    });
    expect(filas[3].team).toBe("Equipo Inscrito");
    expect(avisos.join()).not.toContain("sin equipo");
  });

  it("el «—» de los datos manuales no cuenta como equipo", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Bea", team: "—", flag: "🇮🇹", pts: 1 }], equipos: { bea: "Azul" },
      lectura: lectura(fila(1, "Bea", 5), fila(2, "Otra", 4), fila(3, "Otro", 3)),
    });
    expect(filas[0].team).toBe("Azul");
  });

  it("una grafía distinta no pierde la ficha", () => {
    const { filas, avisos } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Nicolás Varrone", team: "Van Amersfoort", flag: "🇦🇷", pts: 20 }],
      lectura: lectura(fila(1, "Nico Varrone", 30), fila(2, "Otra", 20), fila(3, "Otro", 10)),
    });
    expect(filas[0]).toMatchObject({ name: "Nicolás Varrone", team: "Van Amersfoort" });
    expect(avisos.join()).not.toContain("desaparecen");
  });

  it("dos candidatos posibles no se adivinan: mejor nuevo que la ficha del hermano", () => {
    const { filas } = proponerTabla({
      tipo: "drivers",
      nuestras: [
        { pos: 1, prev: 1, name: "Brian Uriarte", team: "Ajo", flag: "🇪🇸", pts: 20 },
        { pos: 2, prev: 2, name: "Bruno Uriarte", team: "Tech3", flag: "🇪🇸", pts: 10 },
      ],
      lectura: lectura(fila(1, "B. Uriarte", 30), fila(2, "Otra", 20), fila(3, "Otro", 10)),
    });
    expect(filas[0].team).toBe("");
  });

  it("el apellido solo no basta: Laurens Vanthoor no hereda la fila de Dries", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Dries Vanthoor", team: "WRT", flag: "🇧🇪", pts: 20 }],
      lectura: lectura(fila(1, "Laurens Vanthoor", 30), fila(2, "Otra", 20), fila(3, "Otro", 10)),
    });
    expect(filas[0]).toMatchObject({ name: "Laurens Vanthoor", team: "" });
  });

  it("abre las tripulaciones si nuestra tabla va por piloto", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Maro Engel", team: "Winward", flag: "🇩🇪", pts: 10 }],
      lectura: lectura(fila(1, "Lucas Auer / Maro Engel", 131.5, { paises: ["Austria", "Germany"], pais: "Austria" }), fila(2, "Otra", 90), fila(3, "Otro", 80)),
    });
    expect(filas.map(f => [f.pos, f.name, f.pts])).toEqual([[1, "Lucas Auer", 131.5], [1, "Maro Engel", 131.5], [2, "Otra", 90], [3, "Otro", 80]]);
    expect(filas[0].flag).toBe("🇦🇹");
  });

  it("los compañeros que comparten el puesto entran con su bandera y el mismo puesto", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [],
      lectura: lectura(fila(1, "Ana", 90, { pais: "Spain", companeros: [{ nombre: "Bea", pais: "France" }] }), fila(2, "Caro", 80), fila(3, "Dani", 70)),
    });
    expect(filas.map((f) => [f.pos, f.name])).toEqual([[1, "Ana"], [1, "Bea"], [2, "Caro"], [3, "Dani"]]);
    expect(filas[1].flag).toBe("🇫🇷");
  });

  it("el puesto es el que imprime la fuente: los tres del coche campeón son primeros", () => {
    // WEC: con el número de fila, dos de los tres campeones salían 2.º y 3.º.
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [],
      lectura: lectura(fila(1, "Ana", 90), fila(1, "Bea", 90), fila(1, "Caro", 90), fila(2, "Dani", 70), fila(3, "Eva", 60)),
    });
    expect(filas.map((f) => f.pos)).toEqual([1, 1, 1, 2, 3]);
  });

  it("si los puestos impresos no van en orden, se numeran los coches y no los pilotos", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [],
      lectura: lectura(fila(1, "Ana / Bea", 90), fila(9, "Caro", 70), fila(3, "Dani", 60)),
    });
    expect(filas.map((f) => f.pos)).toEqual([1, 1, 2, 3]);
  });

  it("si falta la cabeza de la tabla, no se propone: el campeón sería otro", () => {
    const { bloqueos } = proponerTabla({
      tipo: "drivers", nuestras: [], lectura: lectura(fila(3, "Ana", 90), fila(4, "Bea", 80), fila(5, "Caro", 70)),
    });
    expect(bloqueos.join()).toContain("la del puesto 3");
  });

  it("avisa de los puestos que no ha podido leer, y no confunde un empate con un hueco", () => {
    const avisos = (...filas) => proponerTabla({ tipo: "drivers", nuestras: [], lectura: lectura(...filas) }).avisos.join();
    expect(avisos(fila(1, "Ana", 90), fila(2, "Bea", 80), fila(6, "Caro", 70))).toContain("puestos sin leer: del 2 al 6");
    expect(avisos(fila(1, "Ana", 90), fila(1, "Bea", 90), fila(3, "Caro", 70))).not.toContain("sin leer");
  });

  it("un piloto en dos tripulaciones se queda en la mejor", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras,
      lectura: lectura(fila(1, "Ana / Bea", 90), fila(2, "Ana / Cris", 50), fila(3, "Dani", 10)),
    });
    expect(filas.filter(f => f.name === "Ana")).toHaveLength(1);
    expect(filas.find(f => f.name === "Ana").pts).toBe(90);
  });

  it("respeta las parejas si nuestra tabla las guarda así", () => {
    const { filas } = proponerTabla({
      tipo: "drivers", nuestras: [{ pos: 1, prev: 1, name: "Sho Tsuboi / Kenta Yamashita", team: "TOM'S", flag: "🇯🇵", pts: 50 }],
      lectura: lectura(fila(1, "Sho Tsuboi / Kenta Yamashita", 61), fila(2, "Otra", 50), fila(3, "Otro", 40)),
    });
    expect(filas[0].name).toBe("Sho Tsuboi / Kenta Yamashita");
    expect(filas).toHaveLength(3);
  });

  describe("bloqueos", () => {
    const baja = lectura(fila(1, "Ana", 45), fila(2, "Bea", 45), fila(3, "Cris", 31));

    it("en la primera carga, una bajada es corregir un dato manual: aviso", () => {
      const r = proponerTabla({ tipo: "drivers", nuestras, lectura: baja, primeraCarga: true });
      expect(r.bloqueos).toEqual([]);
      expect(r.avisos.join()).toContain("Ana baja de 50 a 45");
    });

    it("después, unos puntos que bajan delatan una mala lectura", () => {
      const r = proponerTabla({ tipo: "drivers", nuestras, lectura: baja });
      expect(r.bloqueos.join()).toContain("Ana baja de 50 a 45");
    });

    it("si casi todos pierden puntos, la fuente va por detrás, también en la primera carga", () => {
      // MotoAmerica: 7 de 7. Aceptarlo borraba medio campeonato.
      const r = proponerTabla({
        tipo: "drivers", nuestras, primeraCarga: true, principal: true,
        lectura: lectura(fila(1, "Ana", 20), fila(2, "Bea", 15), fila(3, "Cris", 10)),
      });
      expect(r.bloqueos.join()).toContain("por detrás");
    });

    it("bloquea si la fuente trae la mitad de filas", () => {
      const seis = Array.from({ length: 8 }, (_, i) => ({ pos: i + 1, name: `P${i}`, pts: 10 - i }));
      const r = proponerTabla({ tipo: "drivers", nuestras: seis, lectura: lectura(fila(1, "A", 9), fila(2, "B", 8), fila(3, "C", 7)) });
      expect(r.bloqueos.join()).toContain("filas");
    });

    it("dos fabricantes bastan en equipos, no en pilotos", () => {
      const dos = lectura(fila(1, "KTM", 445), fila(2, "Honda", 233));
      expect(proponerTabla({ tipo: "teams", nuestras: [], lectura: dos }).bloqueos).toEqual([]);
      expect(proponerTabla({ tipo: "drivers", nuestras: [], lectura: dos }).bloqueos.join()).toContain("filas");
    });

    it("bloquea si la suma de equipos no cuadra", () => {
      const r = proponerTabla({ tipo: "teams", nuestras: [], lectura: leida(), descuadre: { pilotos: 170, equipos: 150 } });
      expect(r.bloqueos.join()).toContain("suma");
    });

    it("bloquea los puntos fuera de orden", () => {
      const r = proponerTabla({ tipo: "drivers", nuestras: [], lectura: lectura(fila(1, "A", 10), fila(2, "B", 20), fila(3, "C", 5)) });
      expect(r.bloqueos.join()).toContain("fuera de orden");
    });

    it("bloquea los nombres repetidos sin dorsal", () => {
      const r = proponerTabla({ tipo: "teams", nuestras: [], lectura: lectura(fila(1, "Iron", 30), fila(2, "Iron", 20), fila(3, "Otro", 10)) });
      expect(r.bloqueos.join()).toContain("repetidos");
    });
  });

  describe("equipos y coches", () => {
    it("traduce los nombres de la fuente a los nuestros", () => {
      const { filas } = proponerTabla({
        tipo: "teams", nuestras: [{ pos: 1, prev: 1, name: "McLaren", flag: "🇬🇧", pts: 90, color: "#f80" }],
        lectura: lectura(fila(1, "McLaren - Mercedes", 100), fila(2, "Haas - Ferrari", 90), fila(3, "Ferrari", 80)),
      });
      expect(filas[0]).toMatchObject({ name: "McLaren", color: "#f80", flag: "🇬🇧", pts: 100 });
    });

    it("`sustituye` no mezcla nuestras marcas con las escuderías de la fuente", () => {
      const { filas, avisos } = proponerTabla({
        tipo: "teams", sustituye: true, nuestras: [{ pos: 1, name: "BMW", pts: 140 }],
        lectura: lectura(fila(1, "Team WRT", 152.5), fila(2, "Winward Racing", 138.5), fila(3, "AF Corse", 99.5)),
      });
      expect(filas.map(f => f.name)).toEqual(["Team WRT", "Winward Racing", "AF Corse"]);
      expect(avisos.join()).not.toContain("BMW");
    });

    it("un equipo con dos coches aparece dos veces, cada uno con su dorsal", () => {
      const { filas, bloqueos } = proponerTabla({
        tipo: "teams", nuestras: [],
        lectura: lectura(fila(1, "Manthey", 92, { dorsal: "92" }), fila(2, "Manthey", 74, { dorsal: "91" }), fila(3, "TF Sport", 60, { dorsal: "33" })),
      });
      expect(bloqueos).toEqual([]);
      expect(filas.map(f => f.name)).toEqual(["Manthey #92", "Manthey #91", "TF Sport"]);
    });

    it("un coche lleva la tripulación de la lista de inscritos", () => {
      const { filas } = proponerTabla({
        tipo: "cars", nuestras: [{ pos: 1, prev: 1, no: "22", team: "United Autosports", color: "#003087", drivers: [], pts: 43 }],
        tripulaciones: { 22: [{ name: "Ben Hanley", flag: "🇬🇧" }] },
        lectura: lectura(
          fila(1, "United Autosports", 111, { dorsal: "22", coche: "Oreca 07" }),
          fila(2, "IDEC Sport", 70, { dorsal: "18" }), fila(3, "TDS Racing", 60, { dorsal: "14" })),
      });
      expect(filas[0]).toMatchObject({ no: "22", team: "United Autosports", color: "#003087", car: "Oreca 07", pts: 111, drivers: [{ name: "Ben Hanley", flag: "🇬🇧" }] });
    });
  });
});

describe("lista de inscritos", () => {
  it("agrupa los pilotos por dorsal aunque el dorsal abarque varias filas", () => {
    const html = `<table>
      <tr><th>Entrant/Team</th><th>No.</th><th>Drivers</th><th>Rounds</th></tr>
      <tr><td rowspan="2">DKR</td><td rowspan="2">3</td><td><span class="flagicon"><a title="Luxembourg"></a></span> Jean Glorieux</td><td>All</td></tr>
      <tr><td><span class="flagicon"><a title="Germany"></a></span> Marlon Hernandez</td><td>All</td></tr>
      <tr><td>Vector</td><td>7</td><td>Cem Bölükbaşı</td><td>All</td></tr>
    </table>`;
    expect(tripulacionesDeHtml(html)).toEqual({
      3: [{ name: "Jean Glorieux", flag: "🇱🇺" }, { name: "Marlon Hernandez", flag: "🇩🇪" }],
      7: [{ name: "Cem Bölükbaşı", flag: "🏁" }],
    });
  });
});

describe("lista de equipos inscritos", () => {
  const html = `<table>
    <tr><th>Team</th><th>No.</th><th>Driver</th><th>Rounds</th></tr>
    <tr><td rowspan="2">Campos Racing</td><td>1</td><td>Pepe Martí</td><td>All</td></tr>
    <tr><td>2</td><td>Nikola Tsolov RY</td><td>All</td></tr>
  </table>
  <table>
    <tr><th>Pos.</th><th>Driver</th><th>Team</th><th>Pts</th></tr>
    <tr><td>1</td><td>Otro</td><td>Equipo Falso</td><td>9</td></tr>
  </table>`;

  it("empareja cada piloto con su equipo, también por rowspan", () => {
    expect(equiposDeHtml(html)).toMatchObject({ pepemarti: "Campos Racing", nikolatsolov: "Campos Racing" });
  });

  it("no confunde una clasificación con la lista de inscritos", () => {
    expect(equiposDeHtml(html).otro).toBeUndefined();
  });

  it("reconoce una tripulación en una sola celda", () => {
    const t = `<table><tr><th>Entrant</th><th>Drivers</th></tr><tr><td>WRT</td><td>Ana<br />Bea</td></tr></table>`;
    expect(equiposDeHtml(t)).toEqual({ ana: "WRT", bea: "WRT" });
  });

  it("una celda con dos equipos no corta la lista", () => {
    // Pasó en F4 España: la tabla interna cerraba la de fuera y 43 pilotos se
    // quedaron sin equipo.
    const dos = `<table style="border: none"><tbody><tr><td style="border-style: none">MP Motorsport</td></tr>
      <tr><td style="border-style: none">KCL Motorsport</td></tr></tbody></table>`;
    const t = `<table class="wikitable"><tr><th>Team</th><th>No.</th><th>Driver</th></tr>
      <tr><td>${dos}</td><td>7</td><td>Ana</td></tr>
      <tr><td>Campos Racing</td><td>9</td><td>Bea</td></tr></table>`;
    expect(equiposDeHtml(t)).toEqual({ ana: "MP Motorsport", bea: "Campos Racing" });
  });
});

describe("clases y academias", () => {
  it("quita las comillas de un seudónimo", () => {
    const html = `<table><tr><th>No.</th><th>Drivers</th></tr><tr><td>77</td><td>" Bankcy "</td></tr></table>`;
    expect(tripulacionesDeHtml(html)[77][0].name).toBe("Bankcy");
  });

  it("en una academia, todos llevan su único equipo", () => {
    const { filas } = proponerTabla({ tipo: "drivers", nuestras: [], lectura: lectura({ pos: 1, nombre: "Ana", pts: 9 }, { pos: 2, nombre: "Bea", pts: 5 }, { pos: 3, nombre: "Cris", pts: 1 }), primeraCarga: true, equipoUnico: "FFSA Academy" });
    expect(filas.map((f) => f.team)).toEqual(["FFSA Academy", "FFSA Academy", "FFSA Academy"]);
  });

  const porClases = lectura({ pos: 1, nombre: "Ana", pts: 80 }, { pos: 2, nombre: "Bea", pts: 30 }, { pos: 1, nombre: "Cris", pts: 74 });

  it("una tabla clase a clase se ordena por puntos en vez de bloquearse", () => {
    const { filas, bloqueos } = proponerTabla({ tipo: "drivers", nuestras: [], lectura: porClases, primeraCarga: true, porClases: true });
    expect(bloqueos).toEqual([]);
    expect(filas.map((f) => [f.pos, f.name])).toEqual([[1, "Ana"], [2, "Cris"], [3, "Bea"]]);
  });

  it("el puesto de cada clase no cuenta: empatar a puntos no es ir en el mismo coche", () => {
    const dos = lectura({ pos: 1, nombre: "Ana", pts: 80 }, { pos: 2, nombre: "Bea", pts: 55 }, { pos: 1, nombre: "Cris", pts: 70 }, { pos: 2, nombre: "Dani", pts: 55 });
    const { filas } = proponerTabla({ tipo: "drivers", nuestras: [], lectura: dos, primeraCarga: true, porClases: true });
    expect(filas.map((f) => [f.pos, f.name])).toEqual([[1, "Ana"], [2, "Cris"], [3, "Bea"], [4, "Dani"]]);
  });

  it("sin esa marca, unos puntos fuera de orden siguen siendo una errata", () => {
    const { bloqueos } = proponerTabla({ tipo: "drivers", nuestras: [], lectura: porClases, primeraCarga: true });
    expect(bloqueos.join()).toMatch(/fuera de orden/);
  });
});

describe("resultados carrera a carrera", () => {
  it.each([["1 5 P F", 1], ["16†", 16], ["Ret 2", 99], ["NC", 99], ["DSQ", 99], ["EX", 99]])("«%s» es %d", (celda, pos) => {
    expect(posicionDeCelda(celda)).toBe(pos);
  });

  it.each(["", "   ", "C", "C 4", "WD", "DNS", "DNS 4 Race: DNS; Sprint: 4", undefined])("«%s» no es un abandono: no corrió", (celda) => {
    expect(posicionDeCelda(celda)).toBeNull();
  });

  const lectura2 = {
    filas: [fila(1, "Ana", 50, { resultados: ["1", "2 1", ""] }), fila(2, "Bea", 40, { resultados: ["Ret", "C", ""] })],
    rondas: { columnas: [{ nombre: "AUS", jugada: true }, { nombre: "ITA", jugada: true }, { nombre: "ABU", jugada: false }] },
  };
  const finales = [{ name: "Ana" }, { name: "Bea" }];

  it("solo incluye las rondas corridas, por código de piloto", () => {
    const r = resultadosDe("f1", lectura2, finales, (n) => n.toUpperCase(), null);
    expect(r.rounds.map((x) => x.key)).toEqual(["AUS", "ITA"]);
    expect(r.drivers).toEqual({ ANA: [1, 2], BEA: [99, null] });
  });

  it("respeta los datos de las rondas que ya teníamos", () => {
    const previos = { rounds: [{ key: "AUS", gp: "Australia manual", flag: "🇦🇺" }] };
    expect(resultadosDe("f1", lectura2, finales, (n) => n, previos).rounds[0].gp).toBe("Australia manual");
  });

  it("pone nombre y bandera a las rondas nuevas y marca el sprint", () => {
    expect(resultadosDe("f1", lectura2, finales, (n) => n, null).rounds[1]).toEqual({ key: "ITA", gp: "Italia", flag: "🇮🇹", sprint: true });
  });

  it("solo existe para las series que lo usan", () => {
    expect(resultadosDe("dtm", lectura2, finales, (n) => n, null)).toBeNull();
  });
});

describe("unidad de las rondas", () => {
  const rondas = { eventos: 8, eventosJugados: 7, carreras: 16, carrerasJugadas: 14 };

  it("por defecto cuenta fines de semana", () => {
    expect(rondasDe("f2", rondas)).toEqual({ done: 7, rounds: 8 });
  });

  it("las series por carrera cuentan carreras", () => {
    expect(rondasDe("dtm", rondas)).toEqual({ done: 14, rounds: 16 });
  });

  it("sin rondas legibles no devuelve nada", () => {
    expect(rondasDe("f2", null)).toBeNull();
    expect(rondasDe("f2", { ...rondas, eventos: 0 })).toBeNull();
  });
});

describe("curva de evolución", () => {
  const columnas = [{ nombre: "AUS", jugada: true }, { nombre: "CHN", jugada: true }, { nombre: "JPN", jugada: false }];
  const finales = Array.from({ length: 6 }, (_, i) => ({ name: `Nombre Apellido${i}` }));
  const conFilas = (filas) => ({ filas, rondas: { columnas } });
  const escalera = (primera) => Array.from({ length: 6 }, (_, i) => primera(i));

  it("acumula carrera y sprint, y el sprint puede ir tras la pole", () => {
    const filas = escalera((i) => fila(i + 1, `P${i}`, i === 0 ? 37 : 0, { resultados: i === 0 ? ["Ret P 1", "1", ""] : ["", "", ""] }));
    expect(curvaDe("motogp", conFilas(filas), finales, null).topDrivers[0].pts).toEqual([12, 37]);
  });

  it("detecta la carrera a media escala", () => {
    // Moto2: las diferencias eran exactamente medio baremo.
    const filas = [
      fila(1, "A", 37.5, { resultados: ["1", "1", ""] }),
      fila(2, "B", 30, { resultados: ["2", "2", ""] }),
      fila(3, "C", 24, { resultados: ["3", "3", ""] }),
      ...escalera((i) => fila(i + 4, `Z${i}`, 0, { resultados: ["", "", ""] })).slice(0, 3),
    ];
    expect(curvaDe("moto2", conFilas(filas), finales, null).topDrivers[0].pts).toEqual([12.5, 37.5]);
  });

  it("si no cuadra no hay curva: nada de aproximaciones", () => {
    const filas = escalera((i) => fila(i + 1, `P${i}`, 99 - i, { resultados: ["1", "1", ""] }));
    expect(curvaDe("f1", conFilas(filas), finales, null)).toBeNull();
  });

  it("solo existe para las series verificadas", () => {
    expect(curvaDe("dtm", conFilas([]), finales, null)).toBeNull();
  });
});

describe("serie completa", () => {
  const rondas = { eventos: 10, eventosJugados: 6, carreras: 10, carrerasJugadas: 6, ultima: "Dutch Grand Prix" };
  const datos = {
    done: 5, rounds: 10, last: "Ronda 5",
    drivers: [
      { pos: 1, prev: 1, name: "Ana", team: "Rojo", flag: "🇪🇸", pts: 50 },
      { pos: 2, prev: 2, name: "Bea", team: "Azul", flag: "🇮🇹", pts: 40 },
      { pos: 3, prev: 3, name: "Cris", team: "Verde", flag: "🇫🇷", pts: 30 },
    ],
  };
  const pilotos = (l = {}) => ({
    fuente: { tabla: "drivers" }, nuestras: datos.drivers, iguales: false,
    lectura: { filas: [fila(1, "Ana", 75), fila(2, "Bea", 58), fila(3, "Cris", 45)], rondas: { ...rondas, ...l } },
  });
  const proponer = (args) => proponerSerie({ serie: "f2", datos, hoy: "2026-11-01", ...args });

  it("rondas y puntos llegan juntos, con la fecha de la revisión", () => {
    const { entrada } = proponer({ tablas: [pilotos()] });
    expect(entrada).toMatchObject({ actualizado: "2026-11-01", done: 6, rounds: 10, last: "Dutch Grand Prix" });
    expect(entrada.drivers[0].pts).toBe(75);
  });

  it("sin nombre de ronda usa uno genérico", () => {
    expect(proponer({ tablas: [pilotos({ ultima: null })] }).entrada.last).toBe("Ronda 6");
  });

  it("no toca nada si no se pueden leer las rondas", () => {
    const r = proponer({ tablas: [{ ...pilotos(), lectura: { ...pilotos().lectura, rondas: null } }] });
    expect(r.entrada).toBeNull();
    expect(r.bloqueos).toEqual(["no se pueden leer las rondas"]);
  });

  it("bloquea una fuente que va por detrás de nuestra ronda", () => {
    const r = proponer({ tablas: [pilotos({ eventosJugados: 4 })] });
    expect(r.entrada).toBeNull();
    expect(r.bloqueos.join()).toContain("por detrás");
  });

  it("en temporada nueva, bajar puntos e ir «por detrás» es lo esperado", () => {
    const primera = {
      fuente: { tabla: "drivers" }, nuestras: datos.drivers, iguales: false,
      lectura: { filas: [fila(1, "Bea", 25), fila(2, "Dani", 18), fila(3, "Ana", 15)], rondas: { ...rondas, eventosJugados: 1, carrerasJugadas: 1 } },
    };
    expect(proponer({ tablas: [primera] }).entrada).toBeNull();          // sin avisar: bloqueado
    const r = proponer({ tablas: [primera], previa: { done: 5, rounds: 10, drivers: datos.drivers }, nuevaTemporada: true });
    expect(r.bloqueos).toEqual([]);
    expect(r.entrada).toMatchObject({ done: 1, rounds: 10 });
    expect(r.entrada.drivers.map(d => [d.name, d.pts])).toEqual([["Bea", 25], ["Dani", 18], ["Ana", 15]]);
  });

  it("bloquea más rondas disputadas que rondas totales", () => {
    expect(proponer({ tablas: [pilotos({ eventosJugados: 11 })] }).bloqueos.join()).toContain("imposibles");
  });

  it("si cae la tabla principal, cae la serie entera", () => {
    const mala = pilotos();
    mala.lectura.filas = [fila(1, "Ana", 10), fila(2, "Bea", 9), fila(3, "Cris", 8)];
    expect(proponer({ tablas: [mala] }).entrada).toBeNull();
  });

  it("si cae solo la de equipos, se propone el resto y se avisa", () => {
    const equipos = {
      fuente: { tabla: "teams" }, nuestras: [], iguales: false, descuadre: { pilotos: 178, equipos: 100 },
      lectura: { filas: [fila(1, "Rojo", 60), fila(2, "Azul", 25), fila(3, "Verde", 15)], rondas },
    };
    const { entrada, avisos } = proponer({ tablas: [pilotos(), equipos] });
    expect(entrada.drivers).toBeTruthy();
    expect(entrada.teams).toBeUndefined();
    expect(avisos.join()).toContain("no se propone");
  });

  it("una tabla bloqueada conserva lo ya cargado y su etiqueta, no vuelve a la manual", () => {
    const teams = [{ pos: 1, prev: 1, name: "Rojo", flag: "🏁", pts: 80, wins: 2 }];
    const previa = { actualizado: "2026-10-01", done: 5, rounds: 10, teams, teamLabel: "Equipos" };
    const descuadrada = {
      fuente: { tabla: "teams", sustituye: true }, nuestras: [], iguales: false, descuadre: { pilotos: 178, equipos: 100 },
      lectura: { filas: [fila(1, "Rojo", 90), fila(2, "Azul", 60), fila(3, "Verde", 30)], rondas },
    };
    const { entrada } = proponer({ previa, tablas: [pilotos(), descuadrada] });
    expect(entrada.teams).toEqual(teams);
    expect(entrada.teamLabel).toBe("Equipos");
  });

  it("repetir sobre lo ya cargado no cambia nada, ni la fecha", () => {
    const { entrada: primera } = proponer({ tablas: [pilotos()] });
    const cargados = { ...datos, ...primera };
    const segunda = proponerSerie({
      serie: "f2", datos: cargados, previa: primera, hoy: "2026-11-08",
      tablas: [{ ...pilotos(), nuestras: cargados.drivers }],
    });
    expect(segunda.entrada).toBeNull();
    expect(segunda.bloqueos).toEqual([]);
  });

  it("marca la temporada como cerrada al disputarse la última ronda", () => {
    const { entrada } = proponer({ tablas: [pilotos({ eventos: 6 })] });
    expect(entrada.cerrada).toBe(true);
  });

  it("una temporada ya igual se cierra sin reescribir sus tablas", () => {
    const igual = { ...pilotos({ eventos: 10, eventosJugados: 10 }), iguales: true };
    const r = proponerSerie({ serie: "f2", datos: { ...datos, done: 10 }, tablas: [igual], hoy: "2026-11-01" });
    expect(r.entrada).toMatchObject({ cerrada: true, done: 10 });
    expect(r.entrada.drivers).toBeUndefined();
  });

  it("vacía la tabla de equipos si la fuente no la publica", () => {
    const { entrada } = proponer({ tablas: [{ ...pilotos(), fuente: { tabla: "drivers", sinEquipos: true } }] });
    expect(entrada.teams).toEqual([]);
  });

  it("sin curva previa no intenta reconstruirla", () => {
    expect("curva" in proponer({ tablas: [pilotos()] }).entrada).toBe(false);
  });

  it("si los totales no cuadran con la parrilla, la serie no se propone", () => {
    // Moto3: la parrilla ya tenía Malasia y los totales todavía no.
    const r = proponerSerie({ serie: "f1", datos, hoy: "2026-11-01", tablas: [pilotos()], curvaPrevia: { topDrivers: [] } });
    expect(r.entrada).toBeNull();
    expect(r.bloqueos.join()).toContain("no cuadran");
  });

  it("en las clases por coche, la tabla de equipos sale de esos coches", () => {
    const coches = [
      { pos: 1, prev: 1, no: "22", team: "United Autosports", color: "#003087", drivers: [], pts: 43 },
    ];
    const { entrada } = proponerSerie({
      serie: "elms_lmp2", hoy: "2026-11-01",
      datos: { done: 2, rounds: 6, cars: coches, teams: [{ pos: 1, name: "Agregado", pts: 1 }] },
      tablas: [{
        fuente: { tabla: "cars" }, nuestras: coches, iguales: false, tripulaciones: {},
        lectura: {
          filas: [fila(1, "United Autosports", 111, { dorsal: "22" }), fila(2, "IDEC Sport", 70, { dorsal: "18" }), fila(3, "TDS", 60, { dorsal: "14" })],
          rondas: { ...rondas, eventos: 6, eventosJugados: 6 },
        },
      }],
    });
    expect(entrada.teams[0]).toMatchObject({ name: "United Autosports #22", pts: 111, color: "#003087" });
    expect(entrada.teams.map(t => t.name)).not.toContain("Agregado");
  });
});

describe("el fichero generado", () => {
  const auto = { f1: { actualizado: "2026-11-01", done: 18, drivers: [{ pos: 1, name: "Ana" }, { pos: 2, name: "Bea" }] } };

  it("escribe una fila por línea para que el diff se pueda leer", () => {
    const texto = ficheroAuto(auto);
    expect(texto).toContain(`      {"pos":1,"name":"Ana"},\n      {"pos":2,"name":"Bea"},`);
    expect(texto).toContain("GENERADO");
  });

  it("es un módulo válido", async () => {
    const url = `data:text/javascript,${encodeURIComponent(ficheroAuto(auto))}`;
    const { AUTO } = await import(/* @vite-ignore */ url);
    expect(AUTO).toEqual(auto);
  });
});

describe("aplicar lo revisado a la app", () => {
  const auto = {
    f1: { done: 18, drivers: [{ pos: 1 }], curva: { rounds: ["AUS"], topDrivers: [] } },
    moto2: { done: 18, curva: null },
    fantasma: { done: 1 },
  };

  it("lo revisado manda y lo manual se conserva", () => {
    const r = conDatosDeFuente({ f1: { done: 12, name: "Formula 1", drivers: [] } }, auto);
    expect(r.f1).toMatchObject({ done: 18, name: "Formula 1", drivers: [{ pos: 1 }] });
  });

  it("no crea series que la app no tiene", () => {
    expect(conDatosDeFuente({ f1: {} }, auto).fantasma).toBeUndefined();
  });

  it("la curva no se cuela en la clasificación", () => {
    expect(conDatosDeFuente({ f1: {} }, auto).f1.curva).toBeUndefined();
  });

  it("sustituye la curva, y la retira si no se pudo reconstruir", () => {
    const r = curvasConDatosDeFuente({ f1: { rounds: [] }, moto2: { rounds: [] }, moto3: { rounds: ["X"] } }, auto);
    expect(r.f1.rounds).toEqual(["AUS"]);
    expect(r.moto2).toBeUndefined();
    expect(r.moto3.rounds).toEqual(["X"]);
  });
});

describe("extras de la celda", () => {
  it("sprint, pole y vuelta rápida, con y sin detalle", () => {
    expect(extrasDeCelda("1 5 P F")).toEqual({ sprint: 5, pole: true, vuelta: true });
    expect(extrasDeCelda("Ret 1 P")).toEqual({ sprint: 1, pole: true, vuelta: false });
    expect(extrasDeCelda("3 7 Race: 3; Sprint: 7")).toEqual({ sprint: 7, pole: false, vuelta: false });
    expect(extrasDeCelda("3 F")).toEqual({ sprint: null, pole: false, vuelta: true });
    expect(extrasDeCelda("16†")).toEqual({ sprint: null, pole: false, vuelta: false });
  });
});

describe("clases con muy pocos coches", () => {
  const dos = lectura(fila(1, "Ana", 51), fila(2, "Bea", 37));
  it("dos filas de pilotos bloquean, salvo que la fuente diga que son todas", () => {
    expect(proponerTabla({ tipo: "drivers", nuestras: [], lectura: dos }).bloqueos.join()).toMatch(/solo trae 2 filas/);
    expect(proponerTabla({ tipo: "drivers", nuestras: [], lectura: dos, minFilas: 2 }).bloqueos).toEqual([]);
  });
});

describe("victorias con el puesto compartido", () => {
  const html = (filas) => `<table class="wikitable">${[
    `<th>Pos.</th><th>Driver</th><th>LEC</th><th>LEC</th><th>Points</th>`,
    ...filas,
  ].map(f => `<tr>${f}</tr>`).join("")}</table>`;

  it("los pilotos del mismo coche no suman otra vez sus victorias", () => {
    const l = lecturaDeHtml(html([
      `<td rowspan="3">1</td><td>Ana</td><td>1</td><td>1</td><td rowspan="3">51</td>`,
      `<td>Bea</td><td>1</td><td>1</td>`,
      `<td>Cris</td><td>1</td><td>1</td>`,
      `<td rowspan="2">2</td><td>Dani</td><td>2</td><td>2</td><td rowspan="2">37</td>`,
      `<td>Eva</td><td>2</td><td>2</td>`,
      `<td>3</td><td>Fran</td><td>3</td><td>3</td><td>30</td>`,
    ]));
    expect(l.filas.map(f => [f.nombre, f.wins, f.podiums])).toEqual([["Ana", 2, 2], ["Dani", 0, 2], ["Fran", 0, 2]]);
  });

  it("el segundo coche de un equipo sí suma", () => {
    const l = lecturaDeHtml(html([
      `<td rowspan="2">1</td><td rowspan="2">Equipo A</td><td>1</td><td>2</td><td rowspan="2">80</td>`,
      `<td>3</td><td>1</td>`,
      `<td>2</td><td>Equipo B</td><td>2</td><td>3</td><td>40</td>`,
      `<td>3</td><td>Equipo C</td><td>4</td><td>4</td><td>20</td>`,
    ]));
    expect(l.filas[0]).toMatchObject({ nombre: "Equipo A", wins: 2, podiums: 4 });
  });
});
