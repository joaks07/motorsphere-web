import { describe, it, expect } from "vitest";
import { rondasDeTexto, inscritosDeHtml, ficheroInscritos } from "../inscritos.js";

describe("rondasDeTexto", () => {
  it.each([
    ["1–20", Array.from({ length: 20 }, (_, i) => i + 1)],
    ["1–5, 7–9", [1, 2, 3, 4, 5, 7, 8, 9]],
    ["4", [4]],
    ["8, 12, 18–20", [8, 12, 18, 19, 20]],
    ["3[a]", [3]],
  ])("«%s»", (texto, rondas) => {
    expect(rondasDeTexto(texto)).toEqual(rondas);
  });

  it("«All» es toda la temporada", () => {
    expect(rondasDeTexto("All")).toBe("todas");
  });

  it("lo que no entiende lo deja sin dato", () => {
    expect(rondasDeTexto("TBA")).toBeNull();
    expect(rondasDeTexto("")).toBeNull();
    expect(rondasDeTexto("9–3")).toBeNull();
  });
});

describe("inscritosDeHtml", () => {
  const fila = (n, r) => `<tr><td>Equipo</td><td>${n}</td><td>${r}</td></tr>`;

  it("lee piloto y rondas", () => {
    const html = `<table class="wikitable"><tr><th>Team</th><th>Rider</th><th>Rounds</th></tr>
      ${fila("Ana Pérez", "1–3")}${fila("Bea Ruiz", "All")}${fila("Cris Gil", "2")}</table>`;
    const r = inscritosDeHtml(html);
    expect(Object.values(r).map(x => [x.nombre, x.rondas])).toEqual([["Ana Pérez", [1, 2, 3]], ["Bea Ruiz", "todas"], ["Cris Gil", [2]]]);
  });

  it("con la cabecera en dos filas y dos pilotos por celda, como F1", () => {
    const html = `<table class="wikitable">
      <tr><th rowspan="2">Entrant</th><th colspan="2">Race drivers</th></tr>
      <tr><th>Driver name</th><th>Rounds</th></tr>
      <tr><td>Haas</td><td>Esteban Ocon<br>Ryo Hirakawa</td><td>1–19<br>19</td></tr>
      <tr><td>Alpine</td><td>Pierre Gasly<br>Franco Colapinto</td><td>1–20<br>1–20</td></tr>
      <tr><td>Audi</td><td>Nico Hülkenberg<br>Gabriel Bortoleto</td><td>1–20<br>1–20</td></tr></table>`;
    const r = inscritosDeHtml(html);
    expect(r.ryohirakawa.rondas).toEqual([19]);
    expect(r.estebanocon.rondas.at(-1)).toBe(19);
    expect(r.francocolapinto.rondas).toHaveLength(20);
  });

  it("quien cambió de equipo junta sus rondas", () => {
    const html = `<table class="wikitable"><tr><th>Team</th><th>Driver</th><th>Rounds</th></tr>
      ${fila("Ana Pérez", "1–2")}${fila("Bea Ruiz", "1–4")}${fila("Ana Pérez", "4")}${fila("Cris Gil", "1")}</table>`;
    expect(inscritosDeHtml(html).anaperez.rondas).toEqual([1, 2, 4]);
  });

  it("sin tabla de inscritos devuelve null", () => {
    expect(inscritosDeHtml(`<table class="wikitable"><tr><th>Pos</th><th>Driver</th><th>Pts</th></tr></table>`)).toBeNull();
  });
});

describe("ficheroInscritos", () => {
  it("es un módulo con una serie por línea", () => {
    const s = ficheroInscritos({ f1: { anaperez: { nombre: "Ana Pérez", rondas: [1, 2] } } });
    expect(s).toContain(`  "f1": {"Ana Pérez":[1,2]},`);
    expect(s).toContain("export const INSCRITOS");
  });
});
