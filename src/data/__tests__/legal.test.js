// Los textos legales los importa el panel de cuenta, así que TODO lo que haya
// en legal.js acaba en un chunk de JavaScript público. Eso no se ve mirando la
// pantalla, así que lo comprueban estos tests.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CONTACTO_PUBLICO, LEGAL, LEGAL_KEYS, ULTIMA_REVISION } from "../legal.js";

const fuente = readFileSync(resolve(import.meta.dirname, "../legal.js"), "utf8");
/** Todo el texto que se publica, de las tres políticas juntas. */
const textoPublico = JSON.stringify(LEGAL);

describe("ningún dato personal llega al público", () => {
  it("no hay NIF ni DNI en el fichero", () => {
    // El fichero entero, no solo los textos: lo que esté aquí se empaqueta.
    expect(fuente, "hay algo con forma de DNI en legal.js").not.toMatch(/\b\d{8}[A-HJ-NP-TV-Z]\b/);
  });

  it("no hay correos personales", () => {
    // Un gmail/hotmail delata a una persona; un buzón de rol, no.
    expect(fuente).not.toMatch(/[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook|yahoo|icloud)\.[a-z]{2,}/i);
  });

  it("no hay domicilio postal", () => {
    expect(fuente).not.toMatch(/\b(calle|avenida|avda|plaza|paseo)\s[^"'`\n]{3,40}\b\d{5}\b/i);
  });

  it("el responsable que se publica no es una persona con apellidos", () => {
    // Dos o más palabras capitalizadas seguidas es, casi siempre, nombre y
    // apellidos. «Motorsphere» pasa; «María López García» no.
    //
    // El ejemplo es inventado a propósito.
    expect(CONTACTO_PUBLICO.responsable).not.toMatch(/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/);
    expect(CONTACTO_PUBLICO.responsable).toBe("Motorsphere");
  });

  it("no hay un objeto TITULAR con datos de una persona", () => {
    expect(fuente).not.toMatch(/export const TITULAR/);
  });
});

describe("el contacto publicado sigue siendo utilizable", () => {
  it("hay un correo de contacto con forma válida", () => {
    // Sin contacto, la política incumple el art. 13 y además deja al usuario
    // sin forma de ejercer sus derechos.
    expect(CONTACTO_PUBLICO.email).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i);
  });

  it("el apartado de derechos dice a dónde escribir", () => {
    const derechos = LEGAL.privacidad.secciones.find(s => /derechos/i.test(s.h));
    expect(derechos, "falta el apartado de derechos").toBeTruthy();
    expect(JSON.stringify(derechos)).toContain(CONTACTO_PUBLICO.email);
  });

  it("el apartado de responsable identifica a alguien y cómo contactarlo", () => {
    const resp = LEGAL.privacidad.secciones.find(s => /responsable/i.test(s.h));
    expect(JSON.stringify(resp)).toContain(CONTACTO_PUBLICO.responsable);
    expect(JSON.stringify(resp)).toContain(CONTACTO_PUBLICO.email);
  });

  it("se menciona a la AEPD como vía de reclamación", () => {
    expect(textoPublico).toMatch(/aepd/i);
  });
});

describe("integridad de los documentos", () => {
  it("están las tres políticas", () => {
    for (const k of ["privacidad", "terminos", "cookies"]) {
      expect(LEGAL[k], `falta ${k}`).toBeTruthy();
      expect(LEGAL[k].secciones.length).toBeGreaterThan(2);
    }
  });

  it("LEGAL_KEYS coincide con lo que hay", () => {
    expect([...LEGAL_KEYS].sort()).toEqual(Object.keys(LEGAL).sort());
  });

  it("ninguna sección se quedó vacía", () => {
    for (const [k, doc] of Object.entries(LEGAL)) {
      for (const s of doc.secciones) {
        expect(s.h, `sección sin título en ${k}`).toBeTruthy();
        expect(s.p?.length || s.lista?.length, `sección «${s.h}» de ${k} sin contenido`).toBeTruthy();
      }
    }
  });

  it("la fecha de revisión tiene forma de fecha o dice que es borrador", () => {
    expect(ULTIMA_REVISION === "por publicar" || /^\d{4}-\d{2}-\d{2}$/.test(ULTIMA_REVISION)).toBe(true);
  });
});
