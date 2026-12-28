// ════════════════════════════════════════════════════════════════════════════
//  Lector de clasificaciones de Wikipedia
//
//  Los tres casos de abajo son fallos REALES que aparecieron al registrar las
//  22 series que faltaban. Hasta entonces la única fuente era una plantilla de
//  F1 que contiene su tabla y nada más, así que el lector podía permitirse
//  suponer cosas que en un artículo de temporada no se sostienen.
//
//  Lo que está en juego no es que falle: es que NO falle y publique un número
//  equivocado. Álex Palou apareció con 8 puntos en vez de 631 y el lector no
//  protestó, porque 8 era un número perfectamente válido en una celda.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { filasDeHtml, lecturaDeHtml, recortar, comparar, rejillaDeTabla, sumaDescuadrada } from "../comprobar-standings.mjs";

const tabla = (filas) => `<table>${filas.map(f => `<tr>${f}</tr>`).join("")}</table>`;
const th = (xs) => xs.map(x => `<th>${x}</th>`).join("");
const td = (xs) => xs.map(x => `<td>${x}</td>`).join("");

describe("la cabecera manda", () => {
  it("lee los puntos de la columna que la cabecera señala", () => {
    // Si se cogiera la última celda numérica, el resultado de la última
    // carrera (3) pasaría por ser el total.
    const html = tabla([
      th(["Pos", "Driver", "R1", "R2", "Pts"]),
      td(["1", "Quien Sea", "25", "18", "631"]),
      td(["2", "Otro", "18", "25", "545"]),
      td(["3", "Tercero", "15", "15", "535"]),
    ]);
    expect(filasDeHtml(html).map(f => f.pts)).toEqual([631, 545, 535]);
  });

  it("desplaza la columna cuando la fila trae más celdas que la cabecera", () => {
    // Pasa de verdad en IndyCar: la cabecera tiene 20 celdas y las filas 21,
    // porque alguna cabecera abarca dos columnas. Sin desplazar, la columna
    // de puntos cae sobre el resultado de la última carrera.
    const html = `<table>
      <tr>${th(["Pos", "Driver", "R1", "Pts"])}</tr>
      <tr>${td(["1", "Álex Palou", "extra", "8", "631"])}</tr>
      <tr>${td(["2", "Kyle Kirkwood", "extra", "2", "545"])}</tr>
      <tr>${td(["3", "Otro", "extra", "6", "535"])}</tr>
    </table>`;
    expect(filasDeHtml(html).map(f => f.pts)).toEqual([631, 545, 535]);
  });

  it("sin cabecera de puntos, vuelve a la última celda numérica", () => {
    // Es lo que hace la plantilla de F1, que no rotula la columna. No se
    // puede perder ese camino al añadir el nuevo.
    const html = tabla([
      td(["1", "Quien Sea", "400"]),
      td(["2", "Otro", "300"]),
      td(["3", "Tercero", "200"]),
    ]);
    expect(filasDeHtml(html).map(f => f.pts)).toEqual([400, 300, 200]);
  });
});

describe("basura dentro de la celda", () => {
  it("descarta el CSS que Wikipedia mete en la celda de puntos", () => {
    // La fila del líder de IndyCar lleva un <style> del tooltip dentro de la
    // propia celda. Quitando solo las etiquetas, el contenido quedaba como
    // texto y la celda dejaba de parecer un número.
    const html = tabla([
      th(["Pos", "Driver", "R1", "Pts"]),
      td(["1", "Álex Palou", "8", `<style>.mw-parser-output .tooltip-dotted{border-bottom:1px dotted}</style>631`]),
      td(["2", "Otro", "2", "545"]),
      td(["3", "Tercero", "6", "535"]),
    ]);
    expect(filasDeHtml(html)[0].pts).toBe(631);
  });
});

describe("recortar la sección", () => {
  const pagina = `
    <h3 id="Calendar">Calendar</h3>${tabla([td(["1", "Gran Premio", "99"])])}
    <h3 id="Riders'_standings">Riders' standings</h3>
    ${tabla([th(["Position", "1st", "2nd"]), td(["Points", "25", "20"])])}
    ${tabla([th(["Pos", "Rider", "Pts"]), td(["1", "Marc Márquez", "399"]), td(["2", "Jorge Martín", "355"]), td(["3", "Marco Bezzecchi", "332"])])}
    <h3 id="Constructors'_standings">Constructors' standings</h3>
    ${tabla([th(["Pos", "Make", "Pts"]), td(["1", "Aprilia", "516"]), td(["2", "Ducati", "512"]), td(["3", "KTM", "328"])])}`;

  it("salta la tabla del sistema de puntuación y encuentra la clasificación", () => {
    // En MotoGP, justo debajo del encabezado va la tabla de «cuántos puntos
    // da cada posición». Quedarse con la primera tabla devolvía cero filas y
    // la serie salía como «página sin tabla reconocible».
    const filas = filasDeHtml(recortar(pagina, `id="Riders'_standings"`));
    expect(filas.map(f => f.nombre)).toEqual(["Marc Márquez", "Jorge Martín", "Marco Bezzecchi"]);
  });

  it("no invade la sección siguiente", () => {
    // Sin cortar por el encabezado, la clasificación de pilotos se llevaría
    // también la de constructores y el informe compararía peras con manzanas.
    const filas = filasDeHtml(recortar(pagina, `id="Riders'_standings"`));
    expect(filas.map(f => f.nombre)).not.toContain("Aprilia");
  });

  it("devuelve vacío si el anclaje ya no existe", () => {
    // Fallar ruidosamente. Devolver la página entera sería seguir leyendo de
    // la tabla equivocada y dar el informe por bueno.
    expect(recortar(pagina, `id="Esto_ya_no_esta"`)).toBe("");
  });

  it("sin anclaje, devuelve el HTML tal cual (el caso de la plantilla de F1)", () => {
    expect(recortar(pagina, undefined)).toBe(pagina);
  });
});

describe("comparar", () => {
  it("encuentra el nombre tanto en `name` como en `team`", () => {
    // Las tablas de resistencia lo guardan en `team`. Antes el informe
    // listaba cadenas vacías como «solo en nuestros datos».
    const deWiki = [{ pos: 1, nombre: "United Autosports", pts: 43 }];
    const r = comparar([{ team: "United Autosports", pts: 40 }], deWiki);
    expect(r.soloNuestros).toEqual([]);
    expect(r.diffs[0]).toMatchObject({ nuestro: 40, fuente: 43, delta: 3 });
  });
});

describe("tablas de equipos", () => {
  // Calcadas de la de F2: cada equipo ocupa dos filas, una por coche, y
  // posición, nombre y puntos se comparten con rowspan.
  const f2 = `<table>
    <tr><th>Pos.</th><th rowspan="2">Team</th><th colspan="2">ALB</th><th colspan="2">MIA</th><th rowspan="2">Points</th></tr>
    <tr><th>SR</th><th>FR</th><th>SR</th><th>FR</th></tr>
    <tr><th rowspan="2">1</th><td rowspan="2">Campos Racing</td><td>2</td><td>1</td><td>1</td><td>4</td><th rowspan="2">333</th></tr>
    <tr><td>17</td><td>14</td><td>9</td><td>Ret</td></tr>
    <tr><th rowspan="2">2</th><td rowspan="2">MP Motorsport</td><td>3</td><td>Ret</td><td>3</td><td>Ret</td><th rowspan="2">296</th></tr>
    <tr><td>10</td><td>Ret</td><td>6</td><td>Ret</td></tr>
    <tr><th rowspan="2">3</th><td rowspan="2">Invicta Racing</td><td>1</td><td>2</td><td>5</td><td>3</td><th rowspan="2">250</th></tr>
    <tr><td>11</td><td>10</td><td>10</td><td>10</td></tr>
  </table>`;

  it("la rejilla repite cada celda en todas las filas y columnas que ocupa", () => {
    const filas = rejillaDeTabla(f2);
    expect(filas[3].map(c => c.texto)).toEqual(["1", "Campos Racing", "17", "14", "9", "Ret", "333"]);
    expect(filas[3][0].heredada).toBe(true);
    expect(filas[3][2].heredada).toBe(false);
  });

  it("la segunda fila de un equipo no entra como otro equipo", () => {
    // Empieza por el resultado de una carrera: sin esto, aquel 17 era una
    // posición y la fila, un equipo inventado.
    expect(filasDeHtml(f2)).toEqual([
      { pos: 1, nombre: "Campos Racing", pts: 333 },
      { pos: 2, nombre: "MP Motorsport", pts: 296 },
      { pos: 3, nombre: "Invicta Racing", pts: 250 },
    ]);
  });

  it("no confunde el principio del nombre con un código de país", () => {
    // «MP», «ART» o «TF» parecían códigos de bandera y se cortaban.
    const html = tabla([
      th(["Pos", "Team", "Pts"]),
      td(["1", "MP Motorsport", "30"]), td(["2", "ART Grand Prix", "20"]), td(["3", "TF Sport", "10"]),
    ]);
    expect(filasDeHtml(html).map(f => f.nombre)).toEqual(["MP Motorsport", "ART Grand Prix", "TF Sport"]);
  });

  it("quita las llamadas a nota del nombre", () => {
    const nota = `<sup id="cite_ref-5" class="reference"><a href="#cite_note-5">[5]</a></sup>`;
    const html = tabla([
      th(["Pos", "Team", "Pts"]),
      td(["1", `AF Corse${nota}`, "30"]), td(["2", "Otro", "20"]), td(["3", "Tercero", `10${nota}`]),
    ]);
    const filas = filasDeHtml(html);
    expect(filas[0].nombre).toBe("AF Corse");
    expect(filas[2].pts).toBe(10);
  });
});

describe("tablas por coche", () => {
  it("separa el dorsal pegado al nombre, como escribe ELMS", () => {
    const html = tabla([
      th(["Pos.", "Team", "Car", "Points"]),
      td(["1", "#22 United Autosports", "Oreca 07", "111"]),
      td(["2", "#43 Inter Europol Competition", "Oreca 07", "59"]),
      td(["3", "#34 Inter Europol Competition", "Oreca 07", "55"]),
    ]);
    expect(filasDeHtml(html)[1]).toEqual({ pos: 2, nombre: "Inter Europol Competition", pts: 59, dorsal: "43" });
  });

  it("lee el equipo y no el dorsal cuando este va en su columna, como WEC", () => {
    const html = tabla([
      th(["Pos.", "Car", "Team", "Points"]),
      td(["1", "33", "TF Sport", "92"]),
      td(["2", "92", "The Bend Manthey", "74"]),
      td(["3", "34", "2 Seas Motorsport", "70"]),
    ]);
    expect(filasDeHtml(html)[2]).toEqual({ pos: 3, nombre: "2 Seas Motorsport", pts: 70, dorsal: "34" });
  });

  it("dos coches de un mismo equipo no se pisan", () => {
    const deWiki = [
      { pos: 5, nombre: "Inter Europol Competition", pts: 59, dorsal: "43" },
      { pos: 6, nombre: "Inter Europol Competition", pts: 55, dorsal: "34" },
    ];
    const r = comparar([
      { no: "43", team: "Inter Europol Competition", pts: 59 },
      { no: "34", team: "Inter Europol Competition", pts: 50 },
    ], deWiki);
    expect(r.diffs).toEqual([{ nombre: "Inter Europol Competition", nuestro: 50, fuente: 55, delta: 5 }]);
  });

  it("un dorsal que cambia de equipo no se da por el mismo coche", () => {
    const r = comparar([{ no: "25", team: "COOL Racing", pts: 38 }],
      [{ pos: 4, nombre: "Algarve Pro Racing", pts: 62, dorsal: "25" }]);
    expect(r.soloNuestros).toEqual(["#25 COOL Racing"]);
    expect(r.soloFuente).toEqual(["#25 Algarve Pro Racing"]);
    expect(r.diffs).toEqual([]);
  });

  it("si nuestra tabla no guarda dorsal, se empareja por nombre", () => {
    // Supercars publica el dorsal y nuestros pilotos no lo llevan.
    const r = comparar([{ name: "Chaz Mostert", pts: 100 }],
      [{ pos: 1, nombre: "Chaz Mostert", pts: 120, dorsal: "1" }]);
    expect(r.soloFuente).toEqual([]);
    expect(r.diffs[0]).toMatchObject({ nombre: "Chaz Mostert", delta: 20 });
  });
});

describe("recortar respeta el nivel de la sección", () => {
  const clases = `
    <h3 id="Teams">Teams</h3>
    <h4 id="Hypercar">Hypercar</h4><p>sin tabla</p>
    <h4 id="LMGT3">LMGT3</h4>${tabla([td(["1", "TF Sport", "92"])])}`;

  it("una subsección acaba en la siguiente subsección", () => {
    // Si a Hypercar le quitan la tabla, debe fallar, no leer la de LMGT3.
    expect(recortar(clases, `id="Hypercar"`)).not.toContain("TF Sport");
  });

  it("una sección conserva sus subsecciones", () => {
    expect(recortar(clases, `id="Teams"`)).toContain("TF Sport");
  });
});

describe("cruce de sumas", () => {
  const pilotos = [{ nombre: "A", pts: 25 }, { nombre: "B", pts: 18.5 }];

  it("cuadra si equipos suma lo mismo que pilotos", () => {
    expect(sumaDescuadrada(pilotos, [{ nombre: "Equipo", pts: 43.5 }])).toBeNull();
  });

  it("delata la fila perdida o inventada", () => {
    expect(sumaDescuadrada(pilotos, [{ nombre: "Equipo", pts: 25 }])).toEqual({ pilotos: 43.5, equipos: 25 });
  });

  it("ignora las marcas que no son equipos", () => {
    expect(sumaDescuadrada(pilotos, [{ nombre: "Equipo", pts: 43.5 }, { nombre: "DNS", pts: 3 }])).toBeNull();
  });
});

describe("tripulaciones, empates y decimales", () => {
  it("una fila por piloto y el puesto compartido: los compañeros de coche no se pierden", () => {
    // Asian LMS. Se quedaba solo con el primero, y sus compañeros no salían en
    // la clasificación ni tenían ficha.
    const html = `<table>
      <tr>${th(["Pos.", "Driver", "Team", "R1", "Points"])}</tr>
      <tr><td rowspan="2">1</td><td>Ana Pérez</td><td rowspan="2">Rojo</td><td rowspan="2">1</td><td rowspan="2">25</td></tr>
      <tr><td>Bea Ruiz R</td></tr>
      <tr>${td(["2", "Caro Gil", "Azul", "2", "18"])}</tr>
      <tr>${td(["3", "Dani Sanz", "Verde", "3", "15"])}</tr>
    </table>`;
    const { filas } = lecturaDeHtml(html);
    expect(filas.map((f) => [f.pos, f.nombre, (f.companeros || []).map((c) => c.nombre), f.wins]))
      .toEqual([[1, "Ana Pérez", ["Bea Ruiz"], 1], [2, "Caro Gil", [], 0], [3, "Dani Sanz", [], 0]]);
  });

  it("lee los cuartos de punto y la coma decimal, y no toma los millares por decimales", () => {
    // ELMS 2018: «100.25» no se leía, faltaban los dos primeros coches y salía
    // campeón el tercero.
    const html = tabla([
      th(["Pos", "Driver", "R1", "Points"]),
      td(["1", "Ana", "1", "100.25"]), td(["2", "Bea", "2", "22,5"]), td(["3", "Caro", "3", "12.5"]), td(["4", "Dani", "4", "1,234"]),
    ]);
    expect(filasDeHtml(html).map((f) => [f.nombre, f.pts])).toEqual([["Ana", 100.25], ["Bea", 22.5], ["Caro", 12.5]]);
  });

  it("«=» en el puesto es el empate con el de arriba", () => {
    const html = tabla([
      th(["Pos", "Driver", "R1", "Points"]),
      td(["1", "Ana", "1", "25"]), td(["2", "Bea", "2", "18"]), td(["=", "Caro", "2", "18"]), td(["4", "Dani", "4", "12"]),
    ]);
    expect(filasDeHtml(html).map((f) => f.pos)).toEqual([1, 2, 2, 4]);
  });

  it("«Driver(s)» también es la columna de los nombres", () => {
    const html = `<table>
      <tr>${th(["Pos.", "Driver(s)", "Team", "R1", "Points"])}</tr>
      <tr><td rowspan="2">1</td><td>Ana Pérez</td><td rowspan="2">Rojo</td><td rowspan="2">1</td><td rowspan="2">25</td></tr>
      <tr><td>Bea Ruiz</td></tr>
      <tr>${td(["2", "Caro Gil", "Azul", "2", "18"])}</tr>
      <tr>${td(["3", "Dani Sanz", "Verde", "3", "15"])}</tr>
    </table>`;
    expect(lecturaDeHtml(html).filas[0].companeros.map((c) => c.nombre)).toEqual(["Bea Ruiz"]);
  });
});
