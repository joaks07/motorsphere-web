// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { I18nProvider } from "../../../i18n/index.jsx";
import FichaCircuito from "../FichaCircuito.jsx";
import { CIRCUITS } from "../../../data/circuits.js";
import { FICHAS_CIRCUITOS } from "../../../data/fichasCircuitos.js";

beforeEach(() => localStorage.setItem("ms_lang", "es"));
afterEach(cleanup);

const pintar = (id) => render(<I18nProvider><FichaCircuito circuito={CIRCUITS.find((c) => c.id === id)} onClose={vi.fn()} /></I18nProvider>);

describe("ficha técnica de circuito", () => {
  it("enseña trazado, datos, calendario y variantes", async () => {
    pintar("silverstone");
    expect(await screen.findByRole("img", { name: /Silverstone/ })).toBeTruthy();
    expect(screen.getByText("Longitud")).toBeTruthy();
    expect(screen.getByText("1948")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Web oficial/ }).getAttribute("href")).toBe(FICHAS_CIRCUITOS.silverstone.web);
    expect(screen.getAllByText("Formula 1").length).toBeGreaterThan(0);
    expect(screen.getByText(/Calendario 2026/)).toBeTruthy();
  });

  it("acredita el diagrama: la licencia lo exige", async () => {
    pintar("silverstone");
    const { autor, licencia } = FICHAS_CIRCUITOS.silverstone.trazado;
    expect(await screen.findByRole("link", { name: autor })).toBeTruthy();
    expect(screen.getByRole("link", { name: licencia })).toBeTruthy();
  });

  it("sin diagrama, lo dice en vez de dejar un hueco", async () => {
    // Hoy todos tienen trazado: esto cubre el circuito que entre sin él.
    const nuevo = { ...CIRCUITS.find((c) => c.id === "silverstone"), id: "circuito-nuevo" };
    render(<I18nProvider><FichaCircuito circuito={nuevo} onClose={vi.fn()} /></I18nProvider>);
    expect(await screen.findByText("Trazado no disponible")).toBeTruthy();
  });

  it("sin carreras este año, lo dice", async () => {
    const sin = Object.keys(FICHAS_CIRCUITOS).find((k) => !FICHAS_CIRCUITOS[k].carreras);
    pintar(sin);
    expect(await screen.findByText("Sin carreras registradas esta temporada.")).toBeTruthy();
  });
});
