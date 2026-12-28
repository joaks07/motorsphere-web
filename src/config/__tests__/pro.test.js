// El plan de pago está construido y APAGADO. Lo que más puede doler aquí no
// es un límite mal puesto, es encenderlo sin querer o, peor, que el fichero
// apague la publicidad para todo el mundo en silencio — hoy es el único
// ingreso del sitio. Eso es lo que vigilan estos tests.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  PRO_ACTIVO, permisos, proEsVisible, sesionPermitida, fantasyPermitido, LIMITES,
} from "../pro.js";

describe("el plan nace apagado", () => {
  it("sin VITE_PRO_ACTIVO=true, Pro está apagado", () => {
    // Si esto falla en local es que alguien puso la variable en su .env.
    expect(PRO_ACTIVO).toBe(false);
  });

  it("apagado, la palabra «Pro» no se le enseña a nadie", () => {
    expect(proEsVisible()).toBe(false);
  });

  it("apagado, nadie choca con un límite: todos tienen lo de Pro", () => {
    // La alternativa —aplicar límites sin ofrecer cómo pagar— deja al usuario
    // contra un muro sin puerta.
    const p = permisos(false);
    expect(p.avisosSeries).toBe(Infinity);
    expect(p.ligas).toBe(Infinity);
    expect(p.fantasySeries).toBe(null);
    expect(p.ligasPuntuacionPropia).toBe(true);
  });

  it("APAGADO NO QUITA LA PUBLICIDAD, que es la excepción", () => {
    // Si sinAnuncios siguiera la regla general, el día que este fichero entró
    // en producción la publicidad habría desaparecido del sitio entero sin
    // que nadie lo notara hasta ver la factura de AdSense a cero.
    expect(permisos(false).sinAnuncios).toBe(false);
    expect(permisos(true).sinAnuncios).toBe(false);
  });
});

describe("el reparto cuando se encienda", () => {
  // No se puede cambiar PRO_ACTIVO en caliente (se lee al importar), así que
  // se comprueba la tabla del fichero tal y como está escrita.
  const fuente = readFileSync(resolve(import.meta.dirname, "../pro.js"), "utf8");

  it("el gratuito limita avisos, ligas y fantasy", () => {
    // «const PRO» casaría antes con «const PRO_ACTIVO», que está más arriba.
    const gratis = fuente.slice(fuente.indexOf("const GRATIS"), fuente.indexOf("const PRO = {"));
    expect(gratis).toMatch(/avisosSeries:\s*1\b/);
    expect(gratis).toMatch(/ligas:\s*1\b/);
    expect(gratis).toMatch(/fantasySeries:\s*FANTASY_GRATIS/);
    expect(gratis).toMatch(/sinAnuncios:\s*false/);
  });

  it("el gratuito NO limita ver datos", () => {
    // Nunca se cobra por mirar: de las visitas salen el posicionamiento y los
    // ingresos por publicidad. Si algún día aparece aquí un límite de
    // clasificaciones, mapa, calendario o noticias, es que se cruzó la línea.
    const prohibidas = ["standings", "calendario", "mapa", "noticias", "circuitos", "pilotos"];
    for (const nombre of prohibidas) {
      expect(LIMITES, `«${nombre}» no debe ser un límite de plan`).not.toContain(nombre);
    }
  });

  it("gratis y Pro declaran exactamente los mismos límites", () => {
    // Uno que falte en un lado es `undefined` al leerlo, y undefined se cuela
    // como permitido o como prohibido según quien lo mire.
    const pro = permisos(true);
    for (const k of LIMITES) expect(pro, `falta ${k} en PRO`).toHaveProperty(k);
  });
});

describe("ayudantes", () => {
  it("null significa «sin restricción», no «nada permitido»", () => {
    // El error clásico: tratar null como lista vacía y bloquearlo todo.
    expect(sesionPermitida("qualifying", { avisosSesiones: null })).toBe(true);
    expect(fantasyPermitido("MotoGP", { fantasySeries: null })).toBe(true);
  });

  it("una lista restringe de verdad", () => {
    expect(sesionPermitida("race", { avisosSesiones: ["race"] })).toBe(true);
    expect(sesionPermitida("fp1", { avisosSesiones: ["race"] })).toBe(false);
    expect(fantasyPermitido("F1", { fantasySeries: ["F1"] })).toBe(true);
    expect(fantasyPermitido("WEC", { fantasySeries: ["F1"] })).toBe(false);
  });
});

describe("ninguna pantalla se salta la tabla", () => {
  it("fuera de config/pro.js nadie decide con isPro a pelo", () => {
    // Con las condiciones repartidas, cambiar de idea sobre qué es gratis
    // obliga a encontrarlas todas, y la que se quede atrás es una función de
    // pago regalada o una gratuita cobrada.
    const { readdirSync, statSync } = require("node:fs");
    const raiz = resolve(import.meta.dirname, "../../");
    const culpables = [];
    const mirar = (dir) => {
      for (const n of readdirSync(dir)) {
        const p = resolve(dir, n);
        if (statSync(p).isDirectory()) { if (n !== "__tests__") mirar(p); continue; }
        if (!/\.jsx?$/.test(n)) continue;
        if (p.includes("useSubscription")) continue;   // de ahí sale isPro
        if (p.endsWith("pro.js")) continue;            // aquí se define el reparto
        const txt = readFileSync(p, "utf8");
        // Vale leer isPro para pasárselo a permisos(); no vale ramificar con él.
        if (/\bisPro\s*(\?|&&|\|\||===|!==)/.test(txt) || /if\s*\(\s*!?isPro\s*\)/.test(txt)) {
          culpables.push(n);
        }
      }
    };
    mirar(raiz);
    expect(culpables, `deciden con isPro en vez de permisos(): ${culpables}`).toEqual([]);
  });
});
