// @vitest-environment jsdom
// Explorar es la puerta a las fichas: que se abran no se puede dar por hecho.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { I18nProvider } from "../../i18n/index.jsx";
import Explore from "../screens/Explore.jsx";
import { SEARCH_DATA } from "../../data/searchData.js";
import { CIRCUITS } from "../../data/circuits.js";
import { DRIVER_PROFILES } from "../../data/driverProfiles.js";

window.matchMedia = window.matchMedia || ((query) => ({
  matches: false, media: query,
  addEventListener() {}, removeEventListener() {},
  addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false,
}));

beforeEach(() => localStorage.setItem("ms_lang", "es"));
afterEach(cleanup);

const pintar = (series) => render(<I18nProvider><Explore series={series} /></I18nProvider>);
const pestana = (nombre) => fireEvent.click(screen.getByRole("tab", { name: nombre }));

describe("circuitos en Explorar", () => {
  it("lista todos los de la categoría, no solo los del catálogo", () => {
    pintar("F1");
    pestana("Circuitos");
    const esperados = CIRCUITS.filter((c) => c.categories.includes("F1"));
    expect(esperados.length).toBeGreaterThan(18);
    for (const c of esperados.slice(0, 3)) expect(screen.getByText(c.name)).toBeTruthy();
  });

  it("abre la ficha técnica", async () => {
    pintar("F1");
    pestana("Circuitos");
    const c = CIRCUITS.find((x) => x.id === "silverstone");
    fireEvent.click(screen.getByText(c.name));
    const ficha = await screen.findByRole("dialog", { name: c.name });
    expect(await within(ficha).findByText("Longitud")).toBeTruthy();
    expect(await within(ficha).findByText(/Calendario 2026/)).toBeTruthy();
  });

  it("las series de apoyo enseñan los circuitos del catálogo", () => {
    const delCatalogo = SEARCH_DATA.find((d) => d.type === "circuito" && !CIRCUITS.some((c) => c.categories.includes(d.cat)));
    if (!delCatalogo) return;
    pintar(delCatalogo.cat);
    pestana("Circuitos");
    expect(screen.getByText(delCatalogo.name)).toBeTruthy();
  });
});

describe("pilotos en Explorar", () => {
  it("todo piloto se puede abrir, tenga biografía o no", () => {
    const sinPerfil = SEARCH_DATA.find((d) => d.type === "piloto" && d.cat === "FREC" && !DRIVER_PROFILES[d.code]
      && !Object.values(DRIVER_PROFILES).some((p) => p.full === d.name));
    expect(sinPerfil).toBeTruthy();
    pintar("FREC");
    fireEvent.click(screen.getByText(sinPerfil.name));
    const ficha = screen.getByRole("dialog", { name: sinPerfil.name });
    expect(within(ficha).getByText("Puesto 2026")).toBeTruthy();
  });

  it("se encuentra escribiendo sin acentos", () => {
    const conAcento = SEARCH_DATA.find((d) => d.type === "piloto" && d.cat === "F1" && /[áéíóúäöü]/.test(d.name.split(" ").at(-1)));
    expect(conAcento).toBeTruthy();
    pintar("F1");
    const tecleado = conAcento.name.split(" ").at(-1).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: tecleado } });
    expect(screen.getByText(conAcento.name)).toBeTruthy();
  });

  it("no enseña los códigos internos de las fichas generadas", () => {
    pintar("F2");
    expect(screen.queryByText(/~/)).toBeNull();
  });
});

describe("equipos desde la búsqueda global", () => {
  it("abre la ficha del equipo pedido", () => {
    render(<I18nProvider><Explore series="WEC" openTeam="Ferrari AF Corse" /></I18nProvider>);
    expect(screen.getByRole("dialog", { name: "Ferrari AF Corse" })).toBeTruthy();
  });
});
