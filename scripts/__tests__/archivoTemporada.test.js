// Guardar una temporada cerrada en el Histórico.
import { describe, it, expect } from "vitest";
import { archivoDeTemporada, campeonDeTabla, juntarArchivo, ficheroDeArchivo } from "../archivo-temporada.js";
import { fuentesDelAnio, mismaTripulacion } from "../temporada-pasada.js";
import { paginaDelAnio } from "../standings-fuentes.js";

const standings = {
  f1: { done: 24, rounds: 24, drivers: [{ pos: 1, name: "Ana", team: "Rojo", flag: "🇪🇸", pts: 400, wins: 9, prev: 2 }],
    teams: [{ pos: 1, name: "Rojo", pts: 600, color: "#ff0000" }] },
  motogp: { done: 20, rounds: 22, drivers: [{ pos: 1, name: "Bea", pts: 300 }] },
};

describe("cerrar temporada", () => {
  it("guarda solo las series terminadas, con el formato del Histórico", () => {
    const { archivo, sinTerminar } = archivoDeTemporada(standings, 2026);
    expect(Object.keys(archivo)).toEqual(["f1"]);
    expect(sinTerminar).toEqual(["motogp (20/22)"]);
    expect(archivo.f1[2026].drivers[0]).toEqual({ pos: 1, name: "Ana", team: "Rojo", flag: "🇪🇸", pts: 400, wins: 9 });
    expect(archivo.f1[2026].teams[0].color).toBe("#ff0000");
  });

  it("con --todas, también las que no terminaron", () => {
    expect(Object.keys(archivoDeTemporada(standings, 2026, { todas: true }).archivo)).toEqual(["f1", "motogp"]);
  });

  it("guardar otro año no borra los anteriores", () => {
    const junto = juntarArchivo({ f1: { 2025: { rounds: 24 } } }, archivoDeTemporada(standings, 2026).archivo);
    expect(Object.keys(junto.f1)).toEqual(["2025", "2026"]);
  });

  it("el fichero se puede importar", async () => {
    const texto = ficheroDeArchivo(archivoDeTemporada(standings, 2026).archivo);
    const { ARCHIVO_AUTO } = await import("data:text/javascript;base64," + Buffer.from(texto).toString("base64"));
    expect(ARCHIVO_AUTO.f1[2026].drivers[0].name).toBe("Ana");
  });

  it("cambiar de año cambia las páginas de las fuentes", () => {
    expect(paginaDelAnio("2026 MotoGP World Championship", 2027)).toBe("2027 MotoGP World Championship");
    expect(paginaDelAnio("2025–26 Formula E World Championship", 2027)).toBe("2026–27 Formula E World Championship");
    expect(paginaDelAnio("Template:F1 Drivers Standings", 2027)).toBe("Template:F1 Drivers Standings");
  });
});

describe("el campeón de una tabla final", () => {
  it("es la tripulación entera: todos los que comparten el primer puesto", () => {
    const c = campeonDeTabla({ drivers: [
      { pos: 1, name: "Ana", team: "Rojo #7", flag: "🇪🇸", pts: 90, wins: 3 }, { pos: 1, name: "Bea", team: "Rojo #7", pts: 90 },
      { pos: 2, name: "Caro", team: "Rojo #8", pts: 80 },
    ] });
    expect(c).toEqual({ d: "Ana / Bea", n: "🇪🇸", t: "Rojo", w: 3 });
  });

  it("un empate a puntos resuelto por la fuente no hace campeón al segundo", () => {
    const c = campeonDeTabla({ drivers: [{ pos: 1, name: "Ana", team: "Rojo", pts: 90 }, { pos: 2, name: "Bea", team: "Rojo", pts: 90 }] });
    expect(c.d).toBe("Ana");
  });

  it("el palmarés escrito vale si nombra a la tripulación entera, con nombre y apellidos", () => {
    const tabla = "Louis Delétraz / Ferdinand Habsburg";
    expect(mismaTripulacion(tabla, "Ferdinand Habsburg / Louis Deletraz")).toBe(true);
    // ELMS 2022: dos compañeros que no puntuaron en todas las carreras.
    expect(mismaTripulacion(tabla, "Louis Delétraz / Ferdinand Habsburg / Lorenzo Colombo / Juan Manuel Correa")).toBe(false);
    // GT World 2025: con el apellido solo, el título se lo llevaba también el hermano.
    expect(mismaTripulacion("Kelvin van der Linde / Charles Weerts", "van der Linde / Weerts")).toBe(false);
  });

  it("ELMS se guarda por pilotos, y las erratas de la fuente solo valen en su año", () => {
    expect(fuentesDelAnio("elms_lmp2", 2022).map((f) => f.tabla)).toEqual(["drivers", "teams"]);
    expect(fuentesDelAnio("imsa", 2022)[0].fueraDeOrden).toEqual(["Mike Conway"]);
    expect(fuentesDelAnio("imsa", 2023)[0].fueraDeOrden).toBeUndefined();
    // Dos Jason White: el de Xfinity es el estadounidense.
    expect(fuentesDelAnio("xfinity", 2021)[0].nombres).toEqual({ "Jason White": "Jason A. White" });
    expect(fuentesDelAnio("trucks", 2021)[0].nombres).toBeUndefined();
  });
});
