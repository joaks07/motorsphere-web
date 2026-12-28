// @vitest-environment jsdom
// La pantalla de una liga con mercado con un Supabase de mentira: lo que pinta
// a partir de lo que devuelve el servidor y qué le pide al pulsar. Las reglas
// de verdad (saldo, plantilla, ley del mercado) se prueban contra Postgres en
// supabase/probar-migracion.mjs.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { codigoPiloto, codigoEscuderia } from "../../data/codigosFantasy.js";

const MAX = codigoPiloto("Max Verstappen");
const LANDO = codigoPiloto("Lando Norris");
const FERRARI = codigoEscuderia("f1", "Ferrari");
const rpc = vi.fn();

vi.mock("../../services/supabase.js", () => {
  const tabla = () => {
    const q = { select: () => q, eq: () => q, in: () => q,
      maybeSingle: async () => ({ data: { saldo: 142.5 } }),
      then: (ok) => ok({ data: [] }) };
    return q;
  };
  return { supabase: { rpc: (...a) => rpc(...a), from: tabla } };
});
vi.mock("../useAuth.js", () => ({ useAuth: () => ({ user: { id: "u-yo" }, status: "authed" }) }));
vi.mock("../useLeagues.js", async (orig) => ({
  ...(await orig()),
  useLigaMiembros: () => ({ clasificacion: [], temporadas: [2026], cargando: false, error: null }),
}));

const { default: FantasyMercado } = await import("../screens/FantasyMercado.jsx");
const { I18nProvider } = await import("../../i18n/index.jsx");

const liga = { codigo: "ABCDEF", nombre: "Amigos", creador: "u-yo", modalidad: "l_0123456789ab", categorias: ["f1"],
  mercado: true, max_miembros: null, formato: "mercado" };

beforeEach(() => {
  localStorage.setItem("ms_lang", "es");
  rpc.mockReset();
  rpc.mockImplementation(async (fn) => fn === "mercado_liga" ? { data: [
    // Mío, comprado a 18 y ahora a 20: gana 2.
    { codigo: MAX, tipo: "piloto", precio: 20, base: 20, duenos: 1, normal: 0.9, mio: true, precio_compra: 18, mi_capitan: true },
    // Lo llevaban 3: la popularidad lo encarece un 50 %.
    { codigo: LANDO, tipo: "piloto", precio: 27, base: 18, duenos: 3, normal: 0.9, mio: false, precio_compra: null, mi_capitan: false },
    { codigo: FERRARI, tipo: "escuderia", precio: 15, base: 15, duenos: 0, normal: 0.9, mio: false, precio_compra: null, mi_capitan: false },
  ] } : { data: null, error: null });
});
afterEach(cleanup);

const pintar = () => render(<I18nProvider><FantasyMercado liga={liga} lg={{ yo: "u-yo" }} onSalir={() => {}} /></I18nProvider>);

describe("liga con mercado", () => {
  it("enseña saldo (puede pasar de 100), valor del equipo y la ganancia de cada piloto", async () => {
    pintar();
    expect(await screen.findByText(/142,5 cr/)).toBeTruthy();
    expect(screen.getByText(/20,0 cr/)).toBeTruthy();          // valor: solo Max es mío
    expect(screen.getByText("Max Verstappen")).toBeTruthy();
    expect(screen.getByText("C ×2")).toBeTruthy();
    expect(screen.getByText(/pagaste 18,0 · \+2,0/)).toBeTruthy();
    expect(screen.getByText(/faltan 4 pilotos/)).toBeTruthy();
  });

  it("en el mercado se ve lo que encarece la popularidad y se ficha", async () => {
    pintar();
    await screen.findByText(/142,5 cr/);
    fireEvent.click(screen.getByRole("tab", { name: "Mercado" }));
    expect(screen.getByText("Lando Norris")).toBeTruthy();
    expect(screen.getByText("+50 % · lo llevaban 3")).toBeTruthy();
    expect(screen.getByText("En tu equipo")).toBeTruthy();       // Max
    fireEvent.click(screen.getByRole("button", { name: "Fichar" }));
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledWith("fichar", { p_liga: "ABCDEF", p_codigo: LANDO }));
    fireEvent.click(screen.getByRole("button", { name: "Equipos" }));
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Fichar" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Fichar" }));
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledWith("fichar", { p_liga: "ABCDEF", p_codigo: FERRARI }));
  });

  it("un error del servidor se explica", async () => {
    pintar();
    await screen.findByText(/142,5 cr/);
    rpc.mockImplementation(async (fn) => fn === "vender" ? { error: { message: "saldo_insuficiente" } } : { data: [] });
    fireEvent.click(screen.getByRole("button", { name: /Vender/ }));
    expect(await screen.findByText("No tienes saldo suficiente.")).toBeTruthy();
  });
});
