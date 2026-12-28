// @vitest-environment jsdom
// ════════════════════════════════════════════════════════════════════════════
//  NewsCard · el pie de la noticia y su idioma
//
//  ESTE FICHERO EXISTE POR UN FALLO CONCRETO. El servicio de noticias componía
//  la antigüedad en español fijo ("Hace 3 días") y la etiqueta también
//  ("ACTUALIDAD"). En producción, con la interfaz en inglés, cada tarjeta
//  llevaba debajo un texto en español. No lo veía ningún test porque el
//  proveedor de i18n arranca en español: en español el fallo es invisible.
//
//  De ahí que la prueba que importa sea la de abajo del todo, la que cambia el
//  idioma a inglés y mira el pie. Si alguien vuelve a fijar el idioma en el
//  servicio, esa es la que falla.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { I18nProvider } from "../../../i18n/index.jsx";
import { CLAVE_IDIOMA } from "../../../i18n/contexto.js";
import { desfase } from "../../../services/newsService.js";
import NewsCard from "../NewsCard.jsx";

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const HORA = 3600000;
const noticia = (extra) => ({ id: 1, cat: "Motor", flag: "📰", title: "Titular", ...extra });

describe("desfase", () => {
  it("devuelve la unidad que corresponde a cada tramo", () => {
    expect(desfase(new Date(Date.now() - 10 * 60000).toISOString()))
      .toEqual({ valor: -10, unidad: "minute" });
    expect(desfase(new Date(Date.now() - 5 * HORA).toISOString()))
      .toEqual({ valor: -5, unidad: "hour" });
    expect(desfase(new Date(Date.now() - 3 * 24 * HORA).toISOString()))
      .toEqual({ valor: -3, unidad: "day" });
  });

  it("nunca devuelve cero minutos", () => {
    // Una noticia de hace 20 segundos daba "hace 0 minutos", que se lee como si
    // el dato estuviera roto. El suelo es 1.
    expect(desfase(new Date(Date.now() - 20000).toISOString()).valor).toBe(-1);
  });

  it("el valor es negativo, que es lo que espera Intl para el pasado", () => {
    for (const ms of [60000, 5 * HORA, 40 * HORA]) {
      expect(desfase(new Date(Date.now() - ms).toISOString()).valor).toBeLessThan(0);
    }
  });
});

describe("pie de la tarjeta", () => {
  it("el archivo de temporada conserva su texto ya escrito", () => {
    // Las noticias del archivo son texto fijo en español y traen `time` hecho;
    // no pasan por Intl. Si esta deja de verse, es que `ts` ha dejado de ser
    // opcional y el archivo se ha quedado sin pie.
    render(<I18nProvider><NewsCard n={noticia({ time: "Hace 3 horas", badge: "RESULTADO" })} /></I18nProvider>);
    expect(screen.getByText("Hace 3 horas")).toBeTruthy();
  });

  it("separa el medio de la hora", () => {
    render(<I18nProvider><NewsCard n={noticia({ time: "Hace 1 hora", fuente: "Motorsport" })} /></I18nProvider>);
    // Dos nodos distintos: el medio lleva su propio peso visual. Si alguien los
    // vuelve a pegar en una cadena, este `getByText` exacto deja de encontrarlo.
    expect(screen.getByText("Motorsport")).toBeTruthy();
    expect(screen.getByText("Hace 1 hora")).toBeTruthy();
  });
});

describe("el idioma del pie sigue al de la interfaz", () => {
  it("en inglés no aparece nada en español", async () => {
    localStorage.setItem(CLAVE_IDIOMA, "en");
    const n = noticia({ ts: new Date(Date.now() - 3 * 24 * HORA).toISOString(),
                        badgeKey: "feed.badgeLive" });
    render(<I18nProvider><NewsCard n={n} /></I18nProvider>);

    // El diccionario inglés se carga de forma asíncrona.
    expect(await screen.findByText("Latest")).toBeTruthy();
    expect(screen.getByText("3 days ago")).toBeTruthy();
    expect(screen.queryByText(/Hace|días|ACTUALIDAD/i)).toBeNull();
  });

  it("en alemán tampoco", async () => {
    localStorage.setItem(CLAVE_IDIOMA, "de");
    const n = noticia({ ts: new Date(Date.now() - 2 * HORA).toISOString(),
                        badgeKey: "feed.badgeLangs", badgeN: 4 });
    render(<I18nProvider><NewsCard n={n} /></I18nProvider>);
    expect(await screen.findByText("In 4 Sprachen")).toBeTruthy();
    expect(screen.getByText("vor 2 Stunden")).toBeTruthy();
  });

  it("el servicio no construye texto para el usuario", () => {
    // La raíz del fallo: componer frases dentro del servicio. Mientras no haya
    // literales de ese tipo ahí, no puede repetirse.
    // Ruta desde la raiz del proyecto: bajo jsdom, import.meta.url no es file://
    const src = readFileSync(resolve("src/services/newsService.js"), "utf8");
    const cuerpo = src.split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
    for (const literal of ["Hace ", "Ayer", "IDIOMAS", "ACTUALIDAD"]) {
      expect(cuerpo.includes(literal), `newsService.js todavía escribe "${literal}"`).toBe(false);
    }
  });
});
