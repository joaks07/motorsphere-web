import { describe, it, expect } from "vitest";
import { estadoSegunEntradilla, ficheroRetirados } from "../retirados.js";

describe("estadoSegunEntradilla", () => {
  it("retirado cuando la primera frase lo dice", () => {
    expect(estadoSegunEntradilla("Sebastian Vettel (born 3 July 1987) is a German former racing driver who competed in Formula One from 2007 to 2022. He won four titles.")).toBe("retirado");
    expect(estadoSegunEntradilla("Andrea Dovizioso (born 23 March 1986) is an Italian retired professional motorcycle racer. He raced in MotoGP.")).toBe("retirado");
  });

  it("en activo aunque haya dejado una categoría", () => {
    expect(estadoSegunEntradilla("Kevin Magnussen is a Danish racing driver who currently competes in the FIA World Endurance Championship.")).toBe("activo");
    expect(estadoSegunEntradilla("Valtteri Bottas is a Finnish former Formula One driver who currently races for Cadillac.")).toBe("activo");
    expect(estadoSegunEntradilla("Valentino Rossi (born 16 February 1979) is an Italian racing driver, former professional motorcycle road racer, and nine-time World Champion.")).toBe("activo");
    expect(estadoSegunEntradilla("Parker Kligerman is an American semi-retired professional stock car racing driver, color commentator for NASCAR.")).not.toBe("retirado");
    expect(estadoSegunEntradilla("Max Verstappen (born 30 September 1997) is a Dutch and Belgian racing driver who competes in Formula One for Red Bull Racing.")).toBe("activo");
  });

  it("no dice nada si no es un piloto, si no está claro o si falleció", () => {
    expect(estadoSegunEntradilla("John Smith is an English former footballer who played as a defender.")).toBeNull();
    expect(estadoSegunEntradilla("")).toBeNull();
    expect(estadoSegunEntradilla("Ayrton Senna was a Brazilian racing driver who won three Formula One titles.")).toBeNull();
  });
});

describe("un artículo de otra disciplina", () => {
  const speedway = "Jon Armstrong (born 1 August 1974) is a former motorcycle speedway rider from England.";
  const moto = "Louis Rossi (born 23 June 1989) is a French former Grand Prix motorcycle racer.";

  it("un corredor de speedway no es ninguno de nuestros pilotos", () => {
    expect(estadoSegunEntradilla(speedway)).toBeNull();
    expect(estadoSegunEntradilla(speedway, false)).toBeNull();
  });

  it("un ex de las motos que aquí corre en coches no está retirado", () => {
    expect(estadoSegunEntradilla(moto, true)).toBe("retirado");
    expect(estadoSegunEntradilla(moto, false)).toBeNull();
    expect(estadoSegunEntradilla("Sebastian Vettel is a German former racing driver.", true)).toBeNull();
  });
});

describe("ficheroRetirados", () => {
  it("es un módulo ordenado por clave", () => {
    const js = ficheroRetirados({ b: { name: "B" }, a: { name: "A" } });
    expect(js.indexOf('"a"')).toBeLessThan(js.indexOf('"b"'));
    expect(js).toContain("export const RETIRADOS");
  });
});
