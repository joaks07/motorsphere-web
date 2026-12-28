// @vitest-environment jsdom
// ════════════════════════════════════════════════════════════════════════════
//  Recuperación de chunks caducados tras un despliegue
//
//  Vite pone un hash en el nombre de cada trozo, así que al desplegar cambian
//  todos. Una pestaña abierta desde ANTES del despliegue sigue pidiendo los
//  nombres de su build, que el servidor ya no tiene: entrar en cualquier vista
//  perezosa moría con "Failed to fetch dynamically imported module" y se
//  quedaba ahí. Pasó de verdad, con cinco pantallas a la vez, y el usuario no
//  tenía forma de saber que bastaba con recargar.
//
//  Lo delicado no es detectarlo, es el freno: sin él, una vista que falle de
//  verdad al montarse deja la página recargándose en bucle.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { esChunkCaducado, recargarUnaVez } from "../shell.jsx";

// jsdom no deja redefinir location.reload (no es configurable) ni recargar de
// verdad, así que se sustituye el objeto entero: basta con saber si se pidió.
let recargar;
beforeEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  recargar = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload: recargar });
});
afterEach(() => vi.unstubAllGlobals());

describe("detección", () => {
  it("reconoce los mensajes que usan los navegadores", () => {
    // Cada motor lo dice a su manera, y la cadena es lo único que llega.
    for (const msg of [
      "Failed to fetch dynamically imported module: https://x/assets/TV-C4Jw5UQ_.js",
      "error loading dynamically imported module",
      "Importing a module script failed.",
    ]) {
      expect(esChunkCaducado(new Error(msg)), msg).toBe(true);
    }
  });

  it("no confunde un fallo de la vista con uno de red", () => {
    // Si esto diera true, un error de programación acabaría en recarga y el
    // fallo real quedaría escondido detrás de una página que se reinicia sola.
    for (const msg of [
      "Cannot read properties of undefined (reading 'map')",
      "r.pts is not a function",
      "Minified React error #310",
    ]) {
      expect(esChunkCaducado(new Error(msg)), msg).toBe(false);
    }
  });

  it("aguanta un error sin message", () => {
    expect(esChunkCaducado(undefined)).toBe(false);
    expect(esChunkCaducado("Failed to fetch dynamically imported module")).toBe(true);
  });
});

describe("freno", () => {
  it("recarga la primera vez", () => {
    expect(recargarUnaVez()).toBe(true);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it("no recarga dos veces seguidas", () => {
    recargarUnaVez();
    expect(recargarUnaVez()).toBe(false);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it("vuelve a permitirlo pasada la ventana, para el siguiente despliegue", () => {
    // La marca es un instante, no un "ya está hecho": si fuera permanente,
    // habría que acordarse de limpiarla y el siguiente despliegue dejaría al
    // usuario otra vez con el error a la vista.
    recargarUnaVez();
    sessionStorage.setItem("ms_recarga_chunk", String(Date.now() - 60000));
    expect(recargarUnaVez()).toBe(true);
    expect(recargar).toHaveBeenCalledTimes(2);
  });

  it("sin sessionStorage no recarga, porque no habría freno", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("bloqueado"); });
    expect(recargarUnaVez()).toBe(false);
    expect(recargar).not.toHaveBeenCalled();
  });
});
