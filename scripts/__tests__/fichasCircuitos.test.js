import { describe, it, expect } from "vitest";
import {
  aplicarRecuadro, circuitoDeLaSerie, citasDeTemporada, fechaDeCalendario, ficheroDeFichas, juntarCitas,
  leerApertura, leerRecord, leerRecuadro, normalizarWeb, paginaDelAnio, paginasDeTemporada, repartirCitas,
  senalesDeProcedencia,
} from "../fichas-circuitos.js";

describe("paginaDelAnio", () => {
  it("cambia el año de una temporada normal", () => {
    expect(paginaDelAnio("2026 Super GT Series", 2027)).toBe("2027 Super GT Series");
  });

  it("en invierno cambia los dos años, que no son el mismo", () => {
    expect(paginaDelAnio("2025–26 Formula E World Championship", 2027)).toBe("2026–27 Formula E World Championship");
  });

  it("no toca otros números del título", () => {
    expect(paginaDelAnio("2026 F4 Championship 500", 2027)).toBe("2027 F4 Championship 500");
  });
});

describe("paginasDeTemporada", () => {
  const FUENTES = {
    f2: [{ pagina: "2026 Formula 2 Championship" }],
    elms_lmp2: [{ pagina: "2026 European Le Mans Series" }],
  };

  it("añade las series sin fuente de clasificaciones y quita los subcampeonatos", () => {
    const p = paginasDeTemporada(FUENTES, 2027);
    expect(p.f2).toBe("2027 Formula 2 Championship");
    expect(p.f1).toBe("2027 Formula One World Championship");
    expect(p.asian_lms).toBe("2026–27 Asian Le Mans Series");
    expect(p.elms_lmp2).toBeUndefined();
  });
});

describe("fechaDeCalendario", () => {
  const anio = () => 2026;

  it("se queda con el último día, que es el de la carrera", () => {
    expect(fechaDeCalendario("5–7 June", anio)).toBe("2026-06-07");
    expect(fechaDeCalendario("March 6–8", anio)).toBe("2026-03-08");
  });

  it("cruza de mes", () => {
    expect(fechaDeCalendario("30 May – 1 June", anio)).toBe("2026-06-01");
  });

  it("el año de la celda manda sobre el de defecto", () => {
    expect(fechaDeCalendario("6 December 2025", anio)).toBe("2025-12-06");
  });

  it("ignora notas y paréntesis", () => {
    expect(fechaDeCalendario("7 June[a] (night)", anio)).toBe("2026-06-07");
  });

  it("una celda sin fecha no da fecha", () => {
    expect(fechaDeCalendario("TBA", anio)).toBeNull();
  });

  it("en invierno, el otoño es del año anterior", () => {
    expect(fechaDeCalendario("6 December", (mes) => (mes >= 8 ? 2025 : 2026))).toBe("2025-12-06");
  });
});

describe("citasDeTemporada", () => {
  const tabla = (filas) => `<table class="wikitable">${filas}</table>`;

  it("lee circuito y fecha", () => {
    const html = tabla(`<tr><th>Round</th><th>Circuit</th><th>Date</th></tr>
      <tr><td>1</td><td><a href="/x" title="Silverstone Circuit">Silverstone</a></td><td>5 July</td></tr>`);
    expect(citasDeTemporada(html, () => 2026)).toEqual([{ titulos: ["Silverstone Circuit"], nombre: "Silverstone", fecha: "2026-07-05" }]);
  });

  it("sin columna Date, vale la de la carrera principal", () => {
    const html = tabla(`<tr><th>Circuit</th><th>Sprint race</th><th>Feature race</th></tr>
      <tr><td><a title="Monza">Monza</a></td><td>5 September</td><td>6 September</td></tr>`);
    expect(citasDeTemporada(html, () => 2026)[0].fecha).toBe("2026-09-06");
  });

  it("una celda de circuito heredada por rowspan conserva el enlace", () => {
    const html = tabla(`<tr><th>Circuit</th><th>Date</th></tr>
      <tr><td rowspan="2"><a title="Monza">Monza</a></td><td>5 September</td></tr>
      <tr><td>12 September</td></tr>`);
    expect(citasDeTemporada(html, () => 2026).map((c) => c.titulos)).toEqual([["Monza"], ["Monza"]]);
  });

  it("salta las tablas sin calendario", () => {
    const html = `${tabla("<tr><th>Team</th><th>Car</th></tr><tr><td>A</td><td>B</td></tr>")}${tabla(`<tr><th>Circuit</th><th>Date</th></tr>
      <tr><td><a title="Spa">Spa</a></td><td>5 July</td></tr>`)}`;
    expect(citasDeTemporada(html, () => 2026)).toHaveLength(1);
  });
});

describe("circuitoDeLaSerie", () => {
  it("las motos van a Bugatti y los coches a La Sarthe", () => {
    expect(circuitoDeLaSerie(["sarthe", "le-mans-bugatti"], "motogp")).toBe("le-mans-bugatti");
    expect(circuitoDeLaSerie(["sarthe", "le-mans-bugatti"], "wec")).toBe("sarthe");
  });
});

describe("juntarCitas", () => {
  it("dos carreras de un fin de semana son una cita", () => {
    expect(juntarCitas([{ serie: "f4", fecha: "2026-05-03" }, { serie: "f4", fecha: "2026-05-02" }]))
      .toEqual([{ serie: "f4", fecha: "2026-05-03" }]);
  });

  it("dos series o dos fines de semana, no", () => {
    expect(juntarCitas([
      { serie: "f4", fecha: "2026-05-03" }, { serie: "f3", fecha: "2026-05-03" }, { serie: "f4", fecha: "2026-09-20" },
    ])).toHaveLength(3);
  });
});

describe("repartirCitas", () => {
  const fichas = { monza: { articulo: "Monza Circuit" }, ales: {} };

  it("sigue las redirecciones hasta el artículo de la ficha", () => {
    const { carreras } = repartirCitas(
      [{ serie: "f1", titulos: ["Autodromo Nazionale Monza"], nombre: "Monza", fecha: "2026-09-06" }],
      new Map([["Autodromo Nazionale Monza", "Monza Circuit"]]), fichas);
    expect(carreras.monza).toEqual([{ serie: "f1", fecha: "2026-09-06" }]);
  });

  it("cuenta lo que no es de ningún circuito nuestro", () => {
    const { carreras, sinCircuito } = repartirCitas([{ serie: "f4", titulos: ["Thruxton"], nombre: "Thruxton", fecha: "2026-05-03" }], new Map(), fichas);
    expect(carreras).toEqual({});
    expect(sinCircuito).toEqual({ Thruxton: 1 });
  });

  it("no duplica la misma cita leída dos veces", () => {
    const cita = { serie: "f1", titulos: ["Monza Circuit"], nombre: "Monza", fecha: "2026-09-06" };
    expect(repartirCitas([cita, cita], new Map(), fichas).carreras.monza).toHaveLength(1);
  });
});

describe("leerRecuadro", () => {
  const HTML = `<table class="infobox"><tr><th class="infobox-label">Opened</th><td class="infobox-data">3 September 1922</td></tr>
    <tr><td class="infobox-data">x<table><tr><td>mapa</td></tr></table></td></tr>
    <tr><th class="infobox-label">Website</th><td class="infobox-data"><a href="https://monza.example">web</a></td></tr>
    <tr><th class="infobox-header">Grand Prix Circuit (2000–present)</th></tr>
    <tr><th class="infobox-label">Length</th><td class="infobox-data">5.793 km (3.600 mi)</td></tr>
    <tr><th class="infobox-label">Turns</th><td class="infobox-data">11</td></tr>
    <tr><th class="infobox-label">Race lap record</th><td class="infobox-data">1:20.901, Lando Norris, McLaren MCL39, 2025, F1</td></tr>
    <tr><th class="infobox-header">Sin longitud (1922–1950)</th></tr></table>`;

  it("sigue leyendo después de una tabla anidada", () => {
    const r = leerRecuadro(HTML);
    expect(r.apertura).toBe("3 September 1922");
    expect(r.web).toBe("https://monza.example");
  });

  it("lee cada variante y descarta las que no tienen longitud", () => {
    expect(leerRecuadro(HTML).variantes).toEqual([expect.objectContaining({ nombre: "Grand Prix Circuit", km: 5.793, curvas: 11, desde: 2000, hasta: null })]);
  });

  it("sin recuadro no inventa nada", () => {
    expect(leerRecuadro("<p>texto</p>")).toBeNull();
  });
});

describe("leerRecord / leerApertura / normalizarWeb", () => {
  it("resume el récord en tiempo, apellido y año", () => {
    expect(leerRecord("1:20.901, Lando Norris, McLaren MCL39, 2025, F1")).toBe("1:20.901 — Norris (2025)");
  });

  it("no da un récord sin piloto o sin año", () => {
    expect(leerRecord("1:20.901")).toBeNull();
    expect(leerRecord(undefined)).toBeNull();
  });

  it("prefiere la fecha completa", () => {
    expect(leerApertura("3 September 1922 (1922-09-03)")).toBe("1922-09-03");
    expect(leerApertura("1922")).toBe("1922");
    expect(leerApertura(undefined)).toBeNull();
  });

  it("deja las webs en https y sin barra final", () => {
    expect(normalizarWeb("http://monza.example/")).toBe("https://monza.example");
    expect(normalizarWeb("monza.example")).toBe("https://monza.example");
  });
});

describe("aplicarRecuadro", () => {
  const ultima = (v) => v[0] ?? null;
  const ficha = { apertura: "1922", web: "https://vieja.example", trazado: { src: "x" }, carreras: [{ serie: "f1", fecha: "2026-09-06" }] };
  const recuadro = { apertura: "1 May 1923", web: "https://nueva.example", variantes: [{ nombre: "GP", km: 5, record: "1:20.901, Lando Norris, McLaren MCL39, 2025, F1" }] };

  it("no toca el trazado ni el calendario, y la web comprobada se queda", () => {
    const r = aplicarRecuadro("monza", ficha, recuadro, ultima);
    expect(r.trazado).toEqual({ src: "x" });
    expect(r.carreras).toEqual(ficha.carreras);
    expect(r.web).toBe("https://vieja.example");
  });

  it("actualiza apertura, variantes y récord", () => {
    const r = aplicarRecuadro("monza", ficha, recuadro, ultima);
    expect(r.apertura).toBe("1923");
    expect(r.variantes).toEqual([{ nombre: "GP", km: 5 }]);
    expect(r.record).toBe("1:20.901 — Norris (2025)");
  });

  it("en un artículo compartido, solo las variantes de ese circuito", () => {
    const compartido = { variantes: [{ nombre: "Nordschleife", km: 20.8 }, { nombre: "Grand Prix Circuit", km: 5.1 }] };
    expect(aplicarRecuadro("nurburgring-gp", {}, compartido, ultima).variantes.map((v) => v.nombre)).toEqual(["Grand Prix Circuit"]);
  });

  it("Bugatti no hereda la apertura de La Sarthe", () => {
    expect(aplicarRecuadro("le-mans-bugatti", {}, { apertura: "1923", variantes: [] }, ultima).apertura).toBeUndefined();
  });

  it("un recuadro vacío no borra lo que había", () => {
    const r = aplicarRecuadro("monza", { apertura: "1922", variantes: [{ nombre: "GP", km: 5 }], record: "R" }, { variantes: [] }, ultima);
    expect(r).toEqual({ apertura: "1922", variantes: [{ nombre: "GP", km: 5 }], record: "R" });
  });
});

describe("senalesDeProcedencia", () => {
  it("una obra propia sin menciones pasa limpia", () => {
    expect(senalesDeProcedencia("|source={{Own}}\n{{self|cc-by-sa-4.0}}")).toEqual([]);
  });

  it("delata un plano de formula1.com aunque se declare obra propia", () => {
    const s = senalesDeProcedencia("|source=[http://www.formula1.com/races/circuit.html]\n{{self|cc-by-sa-3.0}}");
    expect(s[0]).toMatch(/^fuente web/);
    expect(s).toContain("menciona una fuente oficial");
  });

  it("delata los mapas comerciales", () => {
    expect(senalesDeProcedencia("|source={{own}} traced from Google Earth")).toContain("menciona un mapa comercial");
  });

  it("no acusa a una fuente libre", () => {
    expect(senalesDeProcedencia("|source=https://commons.wikimedia.org/wiki/File:X.svg\nbased on X")).toEqual([]);
  });

  it("avisa si no dice de dónde sale", () => {
    expect(senalesDeProcedencia("|description=Un mapa")).toContain("no declara procedencia");
  });

  it("recoge las categorías de copyright", () => {
    expect(senalesDeProcedencia("{{own}}", ["Category:Copyright violations"])).toContain("Copyright violations");
  });
});

describe("ficheroDeFichas", () => {
  it("escribe un circuito por línea y un módulo que se puede importar", () => {
    const s = ficheroDeFichas({ a: { web: "https://a.example" }, b: {} }, { f1: "Formula 1" });
    expect(s).toContain(`  "a": {"web":"https://a.example"},\n  "b": {},\n`);
    expect(s).toContain(`export const NOMBRES_SERIE = { "f1": "Formula 1" };`);
  });
});
