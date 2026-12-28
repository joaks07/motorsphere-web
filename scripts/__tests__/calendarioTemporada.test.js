// El calendario de una temporada nueva, a partir de las citas de Wikipedia.
import { describe, it, expect } from "vitest";
import { carrerasDeSerie, sinRepetidas, SERIE_DE_CLAVE, ficheroDeCalendario } from "../calendario-temporada.js";

const horaLocal = (ts, lon) => ((new Date(ts).getUTCHours() + new Date(ts).getUTCMinutes() / 60 + lon / 15) + 24) % 24;

describe("calendario de temporada", () => {
  it("cada serie va con el nombre que usa el calendario de la app", () => {
    expect(SERIE_DE_CLAVE.f1).toBe("F1");
    expect(SERIE_DE_CLAVE.wec).toBe("FIA WEC");
    expect(SERIE_DE_CLAVE.gtws).toBe("GT World Challenge");
    expect(SERIE_DE_CLAVE.formula_e).toBe("Formula E");
  });

  it("hora aproximada en hora local del circuito, marcada como aproximada", () => {
    const [vegas] = carrerasDeSerie("f1", [{ fecha: "2027-11-20", nombre: "Las Vegas Strip Circuit", evento: "Las Vegas Grand Prix", lon: -115.17 }], 2027);
    expect(vegas.horaAprox).toBe(true);
    expect(Math.round(horaLocal(vegas.ts, -115.17))).toBe(15);
    expect(vegas.name).toBe("Las Vegas Grand Prix");
    expect(vegas.key).toBe("f1_271120");
  });

  it("los test no son carreras y un número no es un nombre", () => {
    const l = carrerasDeSerie("supercars", [
      { fecha: "2027-02-20", nombre: "Sydney Motorsport Park", evento: "Prologue" },
      { fecha: "2027-02-28", nombre: "Sydney Motorsport Park", evento: "1" },
    ], 2027);
    expect(l).toHaveLength(1);
    expect(l[0].name).toBe("Supercars – Sydney Motorsport Park");
    expect(l[0].emoji).toBe("🏆");   // la última de la serie
  });

  it("la letra del tipo de pista de NASCAR no es parte del nombre", () => {
    const [c] = carrerasDeSerie("nascar", [{ fecha: "2027-06-27", nombre: "O Chicagoland Speedway", evento: "eero 400" }], 2027);
    expect(c.circuit).toBe("Chicagoland Speedway");
  });

  it("lo que ya está escrito a mano, con su hora de verdad, manda", () => {
    const auto = carrerasDeSerie("f1", [{ fecha: "2027-03-14", nombre: "Bahrain", evento: "Bahrain Grand Prix" }], 2027);
    const manual = [{ series: "F1", ts: Date.UTC(2027, 2, 13, 15) }];
    expect(sinRepetidas(auto, manual)).toHaveLength(0);
    expect(sinRepetidas(auto, [{ series: "MotoGP", ts: Date.UTC(2027, 2, 13, 15) }])).toHaveLength(1);
  });

  it("el fichero generado se puede importar", async () => {
    const texto = ficheroDeCalendario(2027, carrerasDeSerie("f1", [{ fecha: "2027-03-14", nombre: "Bahrain" }], 2027), "2026-11-21");
    const url = "data:text/javascript;base64," + Buffer.from(texto).toString("base64");
    const { CALENDARIO_AUTO } = await import(url);
    expect(CALENDARIO_AUTO.anio).toBe(2027);
    expect(CALENDARIO_AUTO.carreras[0].series).toBe("F1");
  });
});
