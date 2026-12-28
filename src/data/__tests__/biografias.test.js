import { describe, it, expect } from "vitest";
import { biografiaDe } from "../biografias.js";
import { DRIVER_PROFILES } from "../driverProfiles.js";
import { PREVIAS } from "../trayectoriasPrevias.auto.js";
import { SEARCH_DATA } from "../searchData.js";
import { mismaPersona, palabrasNombre } from "../nombres.js";
import { edadDesde } from "../temporadaActual.js";

const PILOTOS = SEARCH_DATA.filter((f) => f.type === "piloto");
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

describe("cada ficha con su biografía", () => {
  it("un código repetido no le pone a uno la vida de otro", () => {
    for (const nombre of ["Liam McNeilly", "Sebastian Murray"]) {
      const f = PILOTOS.find((x) => x.name === nombre);
      expect(mismaPersona(DRIVER_PROFILES[f.code].full, nombre), nombre).toBe(false);   // la de su código es de otro
      expect(biografiaDe(f.code, f)?.full ?? nombre).toBe(nombre);                      // la suya, o ninguna
    }
  });
  it("escrita bajo otro código, se encuentra por el nombre", () => {
    expect(biografiaDe("no-existe", { name: DRIVER_PROFILES.NOR.full })).toBe(DRIVER_PROFILES.NOR);
  });
  it("todas comparten nombre o apellido con su ficha", () => {
    const cruzadas = PILOTOS.filter((f) => {
      const b = biografiaDe(f.code, f);
      return b && !palabrasNombre(b.full).some((p) => palabrasNombre(f.name).includes(p));
    });
    expect(cruzadas.map((f) => f.name)).toEqual([]);
  });
});

describe("lo que se escribe a mano de un piloto", () => {
  it("no incluye su trayectoria: esa sale de tablas", () => {
    expect(Object.values(DRIVER_PROFILES).filter((p) => p.career).map((p) => p.full)).toEqual([]);
  });
  it("la fecha de nacimiento es la de su artículo", () => {
    const mal = [];
    for (const p of Object.values(DRIVER_PROFILES)) {
      const nac = Object.values(PREVIAS).find((x) => mismaPersona(x.n, p.full))?.nac;
      if (nac && p.dob !== `${nac[2]} ${MESES[nac[1] - 1]} ${nac[0]}`) mal.push(`${p.full}: ${p.dob} / ${nac.join("-")}`);
      if (p.dob && edadDesde(p.dob) == null) mal.push(`${p.full}: «${p.dob}» no se entiende`);
      if (!p.dob && p.age != null) mal.push(`${p.full}: edad sin fecha`);
    }
    expect(mal).toEqual([]);
  });
});
