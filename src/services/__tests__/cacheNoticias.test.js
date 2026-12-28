// @vitest-environment jsdom
// ════════════════════════════════════════════════════════════════════════════
//  Caché de noticias · la versión del prefijo
//
//  ESTE FICHERO TAMBIÉN EXISTE POR UN FALLO CONCRETO, y además por uno que se
//  escapó de la red la primera vez. Al separar la hora del medio, los artículos
//  dejaron de llevar el texto ya escrito. El código nuevo se desplegó bien y los
//  tests pasaban, pero en producción las tarjetas seguían en español: lo que se
//  estaba pintando no venía de la API, venía de la caché de localStorage, que
//  guardaba el payload con la forma antigua.
//
//  Cambiar la forma de lo que se guarda obliga a subir la versión del prefijo.
//  Esto lo comprueba.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { purgarCacheVieja } from "../newsService.js";

const FUENTE = readFileSync(resolve("src/services/newsService.js"), "utf8");

beforeEach(() => localStorage.clear());

describe("versión de la caché", () => {
  it("el prefijo lleva versión", () => {
    // Sin versión en el prefijo no hay forma de invalidar por cambio de forma,
    // solo por tiempo — y el TTL no basta: ante un fallo de la API se sirve la
    // caché aunque haya caducado.
    const m = FUENTE.match(/NEWS_CACHE_PREFIX = "([^"]+)"/);
    expect(m, "no se encuentra NEWS_CACHE_PREFIX").toBeTruthy();
    expect(m[1], `prefijo sin versión: "${m[1]}"`).toMatch(/_v\d+_$/);
  });

  it("cada prefijo retirado queda listado para purgar", () => {
    const viejos = FUENTE.match(/NEWS_CACHE_PREFIJOS_VIEJOS = \[([^\]]*)\]/);
    expect(viejos, "falta la lista de prefijos retirados").toBeTruthy();
    expect(viejos[1].trim().length, "la lista está vacía").toBeGreaterThan(0);
  });
});

describe("purga", () => {
  it("borra las entradas de la versión anterior", () => {
    localStorage.setItem("ms_news_es:Todo:", JSON.stringify({ ts: Date.now(), payload: {} }));
    purgarCacheVieja();
    expect(localStorage.getItem("ms_news_es:Todo:")).toBeNull();
  });

  it("no toca las de la versión actual, aunque el prefijo nuevo empiece por el viejo", () => {
    // "ms_news_v2_" empieza por "ms_news_": sin el guardia explícito, la purga
    // se borraría a sí misma en cada arranque y la caché no serviría de nada.
    localStorage.setItem("ms_news_v2_es:Todo:", "vale");
    purgarCacheVieja();
    expect(localStorage.getItem("ms_news_v2_es:Todo:")).toBe("vale");
  });

  it("no toca lo que no es suyo", () => {
    localStorage.setItem("ms_lang", "en");
    localStorage.setItem("ms_favoritos", "[]");
    purgarCacheVieja();
    expect(localStorage.getItem("ms_lang")).toBe("en");
    expect(localStorage.getItem("ms_favoritos")).toBe("[]");
  });
});
