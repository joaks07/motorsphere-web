// @vitest-environment jsdom
// El crédito es condición de la licencia, no un adorno: autor, licencia y enlaces
// al original tienen que verse, también con atribuciones largas.
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { I18nProvider } from "../../../i18n/index.jsx";
import CreditoFoto from "../CreditoFoto.jsx";

afterEach(cleanup);

const pintar = (wiki) => render(<I18nProvider><CreditoFoto wiki={wiki} /></I18nProvider>);
const FOTO = {
  title: "Foto.jpg", autor: "Ana Pérez", licencia: "CC BY-SA 4.0",
  licenciaUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  page: "https://commons.wikimedia.org/wiki/File:Foto.jpg",
};

describe("crédito de foto", () => {
  it("enlaza al original desde el autor", () => {
    pintar(FOTO);
    expect(screen.getByRole("link", { name: "Ana Pérez" }).getAttribute("href")).toBe(FOTO.page);
  });

  it("enlaza el texto de la licencia", () => {
    pintar(FOTO);
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" }).getAttribute("href")).toBe(FOTO.licenciaUrl);
  });

  it("sin URL de licencia, la nombra igualmente", () => {
    pintar({ ...FOTO, licencia: "Public domain", licenciaUrl: undefined });
    expect(screen.getByText(/Public domain/)).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("no recorta las atribuciones largas", () => {
    const autor = "Copyright © National Land Image Information (Color Aerial Photographs), Ministry of Land, Infrastructure, Transport and Tourism";
    const { container } = pintar({ ...FOTO, autor });
    expect(screen.getByRole("link", { name: autor })).toBeTruthy();
    expect(container.querySelector(".ms-truncate")).toBeNull();
  });

  it("sin autor, dice de dónde sale", () => {
    pintar({ ...FOTO, autor: null, licencia: null });
    expect(screen.getByRole("link", { name: "Wikimedia Commons" })).toBeTruthy();
  });

  it("sin página no pinta nada", () => {
    const { container } = pintar({ ...FOTO, page: undefined });
    expect(container.textContent).toBe("");
  });
});
