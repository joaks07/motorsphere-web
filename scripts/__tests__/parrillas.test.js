import { describe, it, expect } from "vitest";
import { parrillaDeHtml, limpiaNombre, ficheroParrillas, MIN_PILOTOS } from "../parrillas.js";
import { anclaEn, mismoCampeon, fuentesDelAnio } from "../temporada-pasada.js";

const tabla = (cabeceras, filas, antes = "") => `<table class="wikitable"><tbody>${antes}
<tr>${cabeceras.map((c) => `<th>${c}</th>`).join("")}</tr>
${filas.map((f) => `<tr>${f.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("\n")}
</tbody></table>`;
const nombres = (n) => Array.from({ length: n }, (_, i) => `Piloto ${String.fromCharCode(65 + i)}`);

describe("limpiaNombre", () => {
  it("quita notas y la marca de novato", () => {
    expect(limpiaNombre("Josh Pierson R")).toBe("Josh Pierson");
    expect(limpiaNombre("Max Verstappen[a]")).toBe("Max Verstappen");
    expect(limpiaNombre("Ana  Pérez (R)")).toBe("Ana Pérez");
  });
});

describe("parrillaDeHtml", () => {
  it("lee equipo, piloto y dorsal", () => {
    const html = tabla(["Team", "Engine", "No.", "Driver(s)", "Rounds"],
      nombres(6).map((n, i) => [`Equipo ${i % 3}`, "Honda", String(i + 1), n, "All"]));
    const p = parrillaDeHtml(html);
    expect(p).toHaveLength(6);
    expect(p[0]).toMatchObject({ name: "Piloto A", team: "Equipo 0", no: "1" });
  });

  it("salta un rótulo encima de la cabecera («Full season entries»)", () => {
    const html = tabla(["Teams", "No.", "Driver", "Rounds"],
      nombres(6).map((n, i) => [`Equipo ${i}`, String(i), n, "TBC"]),
      `<tr><th colspan="4">Full season entries</th></tr>`);
    expect(parrillaDeHtml(html)).toHaveLength(6);
  });

  it("salta un subtítulo a toda anchura dentro de la tabla («Constructor Entries»)", () => {
    const filas = nombres(6).map((n, i) => [`Equipo ${i}`, n]);
    const html = tabla(["Team", "Drivers"], filas).replace("<tr><td>Equipo 3",
      `<tr><td colspan="2">Constructor Entries</td></tr>\n<tr><td>Equipo 3`);
    const p = parrillaDeHtml(html);
    expect(p).toHaveLength(6);
    expect(p.some((x) => /Entries/.test(x.name))).toBe(false);
  });

  it("deja fuera los volantes por confirmar y no da parrilla con pocos nombres", () => {
    const filas = nombres(MIN_PILOTOS - 1).map((n, i) => [`Equipo ${i}`, n]);
    filas.push(["Equipo X", "TBA"], ["TBA", "Piloto Z"]);
    expect(parrillaDeHtml(tabla(["Entrant/Team", "Drivers"], filas))).toBeNull();
  });

  it("no repite a quien sale en dos coches", () => {
    const filas = nombres(6).map((n, i) => [`Equipo ${i}`, n]);
    filas.push(["Equipo 9", "Piloto A"]);
    const p = parrillaDeHtml(tabla(["Team", "Driver"], filas));
    expect(p.filter((x) => x.name === "Piloto A")).toHaveLength(1);
    expect(p.find((x) => x.name === "Piloto A").team).toBe("Equipo 0");
  });

  it("en F1 nombra al equipo por el constructor", () => {
    const filas = nombres(6).map((n, i) => [`Escudería ${i} F1 Team`, `Constructor ${i}`, n]);
    const p = parrillaDeHtml(tabla(["Entrant", "Constructor", "Race drivers"], filas), { equipoDe: "constructor" });
    expect(p[0].team).toBe("Constructor 0");
  });

  it("ignora tablas sin columna de piloto", () => {
    expect(parrillaDeHtml(tabla(["Round", "Circuit", "Date"], [["1", "Monza", "1 May"]]))).toBeNull();
  });
});

describe("ficheroParrillas", () => {
  it("es un módulo con el año y las parrillas", () => {
    const js = ficheroParrillas(2027, { f1: { pagina: "2027 F1", pilotos: [{ name: "A", team: "B", flag: "🏁" }] } });
    expect(js).toContain("export const ANIO_PARRILLAS = 2027;");
    expect(js).toContain('"f1": { pagina: "2027 F1"');
  });
});

describe("temporada pasada", () => {
  it("anclaEn encuentra la sección con otras mayúsculas", () => {
    const html = `<h3 id="Drivers'_championship">x</h3>`;
    expect(anclaEn(html, `id="Drivers'_Championship"`)).toBe(`id="Drivers'_championship"`);
    expect(anclaEn(html, `id="Otra"`)).toBe(`id="Otra"`);
  });

  it("mismoCampeon compara apellidos de tripulaciones", () => {
    expect(mismoCampeon("Alessandro Pier Guidi / James Calado / Antonio Giovinazzi", "Calado / Giovinazzi / Pier Guidi")).toBe(true);
    expect(mismoCampeon("Lando Norris", "Max Verstappen")).toBe(false);
  });

  it("fuentesDelAnio pasa las páginas al año pedido", () => {
    expect(fuentesDelAnio("f1", 2025)[0].pagina).toBe("2025 Formula One World Championship");
    expect(fuentesDelAnio("no_existe", 2025)).toBeNull();
  });
});
