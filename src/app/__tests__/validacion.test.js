// La validación decide si una petición llega a Supabase, así que conviene que
// sea aburrida y esté cubierta. Los límites viven en localStorage, que en node
// no existe: se simula abajo con un objeto.
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  validaEmail, validaPassword, validaNombre, validaFormulario,
  pareceBot, demasiadoRapido, anotaIntento, limpiaIntentos,
  estadoLimite, intentosRecientes,
  MIN_PASSWORD, MAX_INTENTOS, VENTANA_MS, MINIMO_RELLENO_MS,
} from "../validacion.js";

beforeEach(() => {
  const almacen = new Map();
  vi.stubGlobal("localStorage", {
    getItem: k => (almacen.has(k) ? almacen.get(k) : null),
    setItem: (k, v) => almacen.set(k, String(v)),
    removeItem: k => almacen.delete(k),
    clear: () => almacen.clear(),
  });
});

describe("correo", () => {
  it.each([
    // Dominios reservados para ejemplos (RFC 2606). Usar uno real hace saltar
    // el escáner de datos personales de check-bundle, y con razón: desde fuera
    // no se distingue un correo inventado de uno de verdad.
    "a@b.co", "persona@example.com", "nombre.apellido@sub.dominio.es",
    "con+etiqueta@example.org", "guion-medio@mi-dominio.org",
  ])("acepta %s", (v) => expect(validaEmail(v)).toBeNull());

  it.each([
    ["", "valida.emailVacio"],
    ["   ", "valida.emailVacio"],
    ["sinarroba.com", "valida.emailFormato"],
    ["@sindominio.com", "valida.emailFormato"],
    ["sin@dominio", "valida.emailFormato"],
    ["dos@@arrobas.com", "valida.emailFormato"],
    ["con espacio@dominio.com", "valida.emailFormato"],
  ])("rechaza %s", (v, clave) => expect(validaEmail(v)).toBe(clave));

  it("rechaza un correo más largo que el máximo de la RFC", () => {
    expect(validaEmail("a".repeat(250) + "@b.co")).toBe("valida.emailLargo");
  });

  it("ignora los espacios de los extremos", () => {
    expect(validaEmail("  hola@ejemplo.com  ")).toBeNull();
  });
});

describe("contraseña", () => {
  it("exige el mínimo al crear la cuenta", () => {
    expect(validaPassword("a".repeat(MIN_PASSWORD - 1))).toBe("valida.passCorta");
    expect(validaPassword("a".repeat(MIN_PASSWORD))).toBeNull();
  });

  it("no exige longitud al iniciar sesión", () => {
    // Quien creó la cuenta con el mínimo anterior tiene que poder entrar.
    expect(validaPassword("corta", { nueva: false })).toBeNull();
  });

  it("rechaza vacía en los dos casos", () => {
    expect(validaPassword("")).toBe("valida.passVacia");
    expect(validaPassword("", { nueva: false })).toBe("valida.passVacia");
  });

  it("rechaza espacios al principio o al final", () => {
    expect(validaPassword(" contraseña1")).toBe("valida.passEspacios");
    expect(validaPassword("contraseña1 ")).toBe("valida.passEspacios");
    expect(validaPassword("con espacio dentro")).toBeNull();
  });
});

describe("nombre", () => {
  it("es opcional salvo que se pida", () => {
    expect(validaNombre("")).toBeNull();
    expect(validaNombre("", { obligatorio: true })).toBe("valida.nombreVacio");
  });
  it("limita la longitud", () => {
    expect(validaNombre("x".repeat(31))).toBe("valida.nombreLargo");
    expect(validaNombre("x".repeat(30))).toBeNull();
  });
});

describe("formulario completo", () => {
  it("al entrar solo mira correo y contraseña", () => {
    const r = validaFormulario("login", { email: "a@b.co", pass: "x" });
    expect(r.ok).toBe(true);
  });

  it("al registrarse exige el mínimo de contraseña", () => {
    const r = validaFormulario("register", { email: "a@b.co", pass: "corta" });
    expect(r.ok).toBe(false);
    expect(r.errores.pass).toBe("valida.passCorta");
  });

  it("al recuperar la contraseña no pide contraseña", () => {
    const r = validaFormulario("reset", { email: "a@b.co" });
    expect(r.ok).toBe(true);
    expect(r.errores.pass).toBeUndefined();
  });

  it("junta todos los errores de una vez, no solo el primero", () => {
    const r = validaFormulario("register", { email: "mal", pass: "", nombre: "x".repeat(40) });
    expect(Object.keys(r.errores).sort()).toEqual(["email", "nombre", "pass"]);
  });
});

describe("filtros antibot", () => {
  it("el campo trampa delata al bot solo si trae algo", () => {
    expect(pareceBot("")).toBe(false);
    expect(pareceBot("   ")).toBe(false);
    expect(pareceBot("http://spam")).toBe(true);
  });

  it("un envío instantáneo se descarta y uno con pausa no", () => {
    const ahora = 1_000_000;
    expect(demasiadoRapido(ahora - 200, ahora)).toBe(true);
    expect(demasiadoRapido(ahora - MINIMO_RELLENO_MS - 1, ahora)).toBe(false);
  });

  it("sin marca de apertura no bloquea nada", () => {
    expect(demasiadoRapido(0)).toBe(false);
    expect(demasiadoRapido(undefined)).toBe(false);
  });
});

describe("límite de intentos", () => {
  it("deja pasar hasta el máximo y luego bloquea", () => {
    const t0 = 5_000_000;
    for (let i = 0; i < MAX_INTENTOS; i++) {
      expect(estadoLimite(t0).bloqueado, `intento ${i + 1}`).toBe(false);
      anotaIntento(t0);
    }
    expect(estadoLimite(t0).bloqueado).toBe(true);
    expect(estadoLimite(t0).restanIntentos).toBe(0);
  });

  it("va descontando los intentos que quedan", () => {
    const t0 = 5_000_000;
    anotaIntento(t0);
    expect(estadoLimite(t0).restanIntentos).toBe(MAX_INTENTOS - 1);
  });

  it("los intentos caducan al pasar la ventana", () => {
    const t0 = 5_000_000;
    for (let i = 0; i < MAX_INTENTOS; i++) anotaIntento(t0);
    expect(estadoLimite(t0).bloqueado).toBe(true);
    const despues = t0 + VENTANA_MS + 1;
    expect(intentosRecientes(despues)).toHaveLength(0);
    expect(estadoLimite(despues).bloqueado).toBe(false);
  });

  it("acertar borra el contador", () => {
    const t0 = 5_000_000;
    for (let i = 0; i < MAX_INTENTOS; i++) anotaIntento(t0);
    limpiaIntentos();
    expect(estadoLimite(t0).bloqueado).toBe(false);
  });

  it("sobrevive a un localStorage con basura", () => {
    localStorage.setItem("ms_auth_intentos", "{no es json");
    expect(() => estadoLimite()).not.toThrow();
    expect(intentosRecientes()).toEqual([]);
  });

  it("sobrevive a un localStorage que lanza (modo privado)", () => {
    vi.stubGlobal("localStorage", {
      getItem() { throw new Error("denegado"); },
      setItem() { throw new Error("denegado"); },
      removeItem() { throw new Error("denegado"); },
    });
    expect(() => anotaIntento()).not.toThrow();
    expect(() => limpiaIntentos()).not.toThrow();
    expect(estadoLimite().bloqueado).toBe(false);
  });
});
