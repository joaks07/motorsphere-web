// El paso de una temporada a otra: qué cambia en las fichas y en el Fantasy
// cuando la temporada de los datos ya está cerrada.
import { describe, it, expect } from "vitest";
import { edadDesde } from "../temporadaActual.js";
import { mismoEquipo } from "../equiposAlDia.js";
import { sincronizarFichas } from "../fichasDesdeClasificacion.js";
import { temporadaDeDatos, TEMPORADA_DATOS_MANUALES } from "../temporadaDeDatos.js";
import { plantillaDeTemporada, ANIO_PARRILLAS } from "../parrillas.js";
import { STANDINGS_DATA } from "../standings.js";

describe("cambio de temporada", () => {
  it("la edad sale de la fecha de nacimiento", () => {
    expect(edadDesde("25 Ago 2006", new Date(2026, 7, 24))).toBe(19);
    expect(edadDesde("25 Ago 2006", new Date(2026, 7, 25))).toBe(20);
    expect(edadDesde("2006")).toBeNull();
  });

  it("reconoce el mismo equipo con otro nombre", () => {
    expect(mismoEquipo("Red Bull", "Red Bull Racing")).toBe(true);
    expect(mismoEquipo("HAAS", "Haas")).toBe(true);
    expect(mismoEquipo("Red Bull", "Racing Bulls")).toBe(false);
  });

  it("con la temporada nueva empezada, el equipo de la ficha es el de la parrilla", () => {
    const fichas = [{ type: "piloto", code: "AAA", name: "Ana Pérez", team: "Rojo", cat: "F1", pts: 100 }];
    const proximas = [{ cat: "F1", subcat: null, clave: "f1", anio: 2027, datos: { drivers: [{ name: "Ana Pérez", team: "Azul" }] } }];
    expect(sincronizarFichas(fichas, [], proximas, 2026)[0].team).toBe("Rojo");
    const ya = sincronizarFichas(fichas, [], proximas, 2027)[0];
    expect(ya.team).toBe("Azul");
    expect(ya.pts).toBe(100);
  });

  it("la tabla escrita a mano sin año es de los datos manuales", () => {
    expect(temporadaDeDatos({})).toBe(TEMPORADA_DATOS_MANUALES);
    expect(temporadaDeDatos({ temporada: 2027 })).toBe(2027);
  });

  it("el Fantasy juega la parrilla nueva si el finde es posterior a los datos", () => {
    const p = plantillaDeTemporada("f1", { ...STANDINGS_DATA.f1, temporada: ANIO_PARRILLAS - 1 }, ANIO_PARRILLAS);
    expect(p.siguiente).toBe(true);
    const q = plantillaDeTemporada("f1", { ...STANDINGS_DATA.f1, temporada: ANIO_PARRILLAS }, ANIO_PARRILLAS);
    expect(q.siguiente).toBe(false);
  });
});
