// Un error sin traducir no rompe nada, y por eso se cuela: la app funciona,
// pasa los tests, y solo lo nota quien se equivoca de contraseña teniendo la
// app en italiano. Estos tests fijan que todo error salga como clave y que
// las seis traducciones existan.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { claveDeError, SIN_CONFIGURAR } from "../erroresAuth.js";

const raiz = resolve(import.meta.dirname, "../..");

describe("se mira el código antes que el texto", () => {
  it("un código conocido manda sobre el mensaje", () => {
    // El mensaje dice una cosa y el código otra: gana el código, porque el
    // texto en inglés cambia de redacción entre versiones de supabase-js.
    expect(claveDeError({ code: "invalid_credentials", message: "whatever" }))
      .toBe("authError.credenciales");
  });

  it("traduce los códigos que de verdad devuelve Supabase", () => {
    const esperado = {
      invalid_credentials:        "authError.credenciales",
      email_not_confirmed:        "authError.sinConfirmar",
      user_already_exists:        "authError.yaRegistrado",
      weak_password:              "authError.passDebil",
      over_request_rate_limit:    "authError.demasiadosIntentos",
      same_password:              "authError.mismaPass",
      signup_disabled:            "authError.registroCerrado",
    };
    for (const [code, clave] of Object.entries(esperado)) {
      expect(claveDeError({ code }), code).toBe(clave);
    }
  });
});

describe("red de seguridad por texto", () => {
  it("reconoce los mensajes sin código", () => {
    expect(claveDeError({ message: "Invalid login credentials" })).toBe("authError.credenciales");
    expect(claveDeError({ message: "Email not confirmed" })).toBe("authError.sinConfirmar");
    expect(claveDeError({ message: "User already registered" })).toBe("authError.yaRegistrado");
    expect(claveDeError({ message: "Password should be at least 6 characters" })).toBe("authError.passDebil");
  });

  it("distingue «sin conexión» de «contraseña mal»", () => {
    // Importa: el proyecto de Supabase puede estar caído o no existir, y
    // decirle al usuario que su contraseña es incorrecta sería mentirle.
    expect(claveDeError({ message: "Failed to fetch", name: "TypeError" }))
      .toBe("authError.sinConexion");
    expect(claveDeError({ message: "NetworkError when attempting to fetch resource" }))
      .toBe("authError.sinConexion");
  });
});

describe("nunca se queda sin respuesta", () => {
  it("un error desconocido da la clave genérica, no texto en inglés", () => {
    const r = claveDeError({ code: "algo_nuevo_de_2027", message: "Something exploded" });
    expect(r).toBe("authError.generico");
    expect(r).not.toContain(" ");          // es una clave, no una frase
  });

  it("sin error, null", () => {
    expect(claveDeError(null)).toBe(null);
    expect(claveDeError(undefined)).toBe(null);
  });

  it("una clave nuestra pasa tal cual", () => {
    // useProfile devuelve «valida.nombreVacio» directamente.
    expect(claveDeError("valida.nombreVacio")).toBe("valida.nombreVacio");
    expect(claveDeError(SIN_CONFIGURAR)).toBe(SIN_CONFIGURAR);
  });

  it("una cadena suelta que no es clave no se enseña cruda", () => {
    expect(claveDeError("Boom")).toBe("authError.generico");
  });
});

describe("las seis traducciones existen", () => {
  const locales = readdirSync(resolve(raiz, "i18n/locales")).filter(f => f.endsWith(".js"));

  it("hay seis idiomas", () => {
    expect(locales.length).toBe(6);
  });

  it("cada idioma traduce todas las claves de error", () => {
    const fuente = readFileSync(resolve(raiz, "app/erroresAuth.js"), "utf8");
    const usadas = [...new Set([...fuente.matchAll(/"(authError\.[a-zA-Z]+)"/g)].map(m => m[1]))];
    expect(usadas.length).toBeGreaterThan(10);

    for (const f of locales) {
      const txt = readFileSync(resolve(raiz, "i18n/locales", f), "utf8");
      const faltan = usadas.filter(k => !txt.includes(`"${k}"`));
      expect(faltan, `${f} no traduce: ${faltan}`).toEqual([]);
    }
  });

  it("ninguna traducción se quedó en español copiada en los otros idiomas", () => {
    const en = readFileSync(resolve(raiz, "i18n/locales/en.js"), "utf8");
    // Si en.js contiene estas palabras dentro de authError, es copia-pega.
    // Solo el VALOR: los nombres de clave están en español a propósito
    // («demasiadosCorreos») y mirarlos daría un falso positivo.
    const valores = en.split("\n")
      .filter(l => l.includes('"authError.'))
      .map(l => (l.match(/:\s*"(.*)"\s*,?\s*$/) || [, ""])[1]);
    expect(valores.length).toBeGreaterThan(10);
    const sospechosas = valores.filter(v => /contraseña|correo|vuelve a|inténtalo|palavra|passe/i.test(v));
    expect(sospechosas, `en.js tiene texto sin traducir: ${sospechosas}`).toEqual([]);
  });
});

describe("no queda ningún mensaje crudo en la interfaz", () => {
  it("nadie devuelve error.message directamente", () => {
    // Es la regresión: añadir una llamada nueva a Supabase y devolver su
    // mensaje tal cual vuelve a meter inglés en una app de seis idiomas.
    const culpables = [];
    const mirar = (dir) => {
      for (const n of readdirSync(dir)) {
        const p = resolve(dir, n);
        if (statSync(p).isDirectory()) { if (n !== "__tests__") mirar(p); continue; }
        if (!/\.jsx?$/.test(n)) continue;
        const txt = readFileSync(p, "utf8");
        if (/error\s*\?\.\s*message|error:\s*\w*[eE]rror\.message/.test(txt)) culpables.push(n);
      }
    };
    mirar(resolve(raiz, "app"));
    expect(culpables, `devuelven el mensaje de Supabase sin traducir: ${culpables}`).toEqual([]);
  });
});
