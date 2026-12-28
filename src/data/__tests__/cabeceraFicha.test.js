import { describe, it, expect } from "vitest";
import { titulosDe, PREVIOS } from "../titulos.js";
import { cifrasDeCabecera, filaDe } from "../temporadaActual.js";
import { temporadaDeDatos } from "../temporadaDeDatos.js";
import { trayectoriaDe } from "../carreraVerificada.js";
import { TRAYECTORIAS } from "../trayectorias.auto.js";
import { CHAMPIONS_HISTORY } from "../standings.js";
import { DRIVER_PROFILES } from "../driverProfiles.js";
import { SEARCH_DATA } from "../searchData.js";
import { perfilEquipoAlDia } from "../equiposAlDia.js";

const anios = (nombre, clave) => titulosDe([nombre]).find((t) => t.clave === clave)?.anios || [];

describe("títulos de la cabecera", () => {
  it("cuenta por serie, también los anteriores al palmarés", () => {
    expect(anios("Lewis Hamilton", "f1")).toEqual([2008, 2014, 2015, 2017, 2018, 2019, 2020]);
    expect(anios("Lando Norris", "f1")).toEqual([2025]);
    expect(anios("Sébastien Ogier", "wrc")).toHaveLength(9);
  });

  it("no atribuye a una serie los de otra", () => {
    expect(anios("Johann Zarco", "motogp")).toEqual([]);
    expect(anios("Johann Zarco", "moto2")).toEqual([2015, 2016]);
    expect(titulosDe(["Marcus Ericsson"])).toEqual([]);
  });

  it("la lista previa no contradice al palmarés donde se solapan", () => {
    for (const [k, lista] of Object.entries(PREVIOS)) for (const y of Object.keys(lista)) {
      expect((CHAMPIONS_HISTORY[k] || []).some((e) => e.y === Number(y)), `${k} ${y}`).toBe(false);
    }
  });
});

describe("cifras de la cabecera", () => {
  it("son las de la tabla, con su año", () => {
    const fila = filaDe("SAI", "F1");
    expect(cifrasDeCabecera("SAI", "F1")).toEqual({
      anio: temporadaDeDatos(fila.serie), pos: fila.pos, wins: fila.wins, podiums: fila.podiums, pts: fila.pts,
    });
  });

  it("quien ya no está en la tabla enseña su última temporada archivada", () => {
    const c = cifrasDeCabecera("no-existe", "F1", trayectoriaDe(TRAYECTORIAS, "Sebastian Vettel"));
    expect(c.anio).toBe(2022);
    expect(c.podiums).toBeUndefined();
  });
});

it("quien solo se llama igual que un campeón no hereda sus títulos", () => {
  expect(titulosDe(["Toranosuke Takagi"])).toEqual([]);   // el de la F4 japonesa
  expect(titulosDe(["Mark Taylor"])).toEqual([]);         // el de MotoAmerica
});

it("la Super Formula de 2018 la ganó Yamamoto", () => {
  expect(anios("Naoki Yamamoto", "super_formula")).toContain(2018);
  expect(anios("Hiroaki Ishiura", "super_formula")).toEqual([2015, 2017]);
});

it("toda ficha con biografía aparece en alguna clasificación o palmarés", () => {
  const sueltos = SEARCH_DATA.filter((d) => d.type === "piloto" && DRIVER_PROFILES[d.code]).filter((d) => {
    const t = trayectoriaDe(TRAYECTORIAS, d.name, DRIVER_PROFILES[d.code].full);
    return !filaDe(d.code, d.cat) && !t.length && !titulosDe([d.name]).length;
  });
  expect(sueltos.map((d) => d.name)).toEqual([]);
});

describe("resistencia: el título es de la tripulación", () => {
  it("el campeón de la ELMS tiene un título por año, no el del palmarés y el de LMP2", () => {
    const titulos = titulosDe(["Louis Delétraz"], trayectoriaDe(TRAYECTORIAS, "Louis Delétraz"));
    expect(titulos.filter((t) => t.serie.startsWith("ELMS"))).toHaveLength(1);
  });

  it("la ficha de un equipo no suma los podios de cada piloto del mismo coche", () => {
    for (const [equipo, serie] of [["Ferrari", "WEC"], ["Cadillac", "IMSA"], ["Team WRT", "GTWS"]]) {
      const perfil = perfilEquipoAlDia(equipo, serie);
      expect(perfil, equipo).toBeTruthy();
      expect(perfil.stats2026.podiums, equipo).toBeUndefined();
    }
  });
});
