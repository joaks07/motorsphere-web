// Una petición sin plazo no falla: se cuelga, y la pantalla que la espera se
// queda girando para siempre. Estos tests comprueban que siempre termina y que
// el motivo del fallo se distingue, que es lo que permite a cada servicio
// decidir si sirve caché, datos curados o una lista vacía.
import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchConTimeout, getJSON, TiempoAgotado, TIMEOUT_POR_DEFECTO } from "../fetchConTimeout.js";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

/** fetch que respeta el AbortSignal y nunca responde por su cuenta. */
const fetchColgado = () => vi.fn((_url, { signal } = {}) => new Promise((_res, rej) => {
  const cortar = () => { const e = new Error("abortado"); e.name = "AbortError"; rej(e); };
  if (signal?.aborted) return cortar();   // como hace un fetch de verdad
  signal?.addEventListener("abort", cortar);
}));

describe("plazo máximo", () => {
  it("aborta y lanza TiempoAgotado si el servidor no responde", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    await expect(fetchConTimeout("https://x.test/a", { timeoutMs: 20 }))
      .rejects.toBeInstanceOf(TiempoAgotado);
  });

  it("el error dice qué URL y cuánto esperó", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    const e = await fetchConTimeout("https://x.test/b", { timeoutMs: 15 }).catch(x => x);
    expect(e.name).toBe("TiempoAgotado");
    expect(e.url).toBe("https://x.test/b");
    expect(e.ms).toBe(15);
    expect(e.message).toContain("15");
  });

  it("devuelve la respuesta si llega a tiempo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("ok", { status: 200 })));
    const r = await fetchConTimeout("https://x.test/c", { timeoutMs: 500 });
    expect(r.ok).toBe(true);
  });

  it("el plazo por defecto es finito", () => {
    expect(TIMEOUT_POR_DEFECTO).toBeGreaterThan(0);
    expect(Number.isFinite(TIMEOUT_POR_DEFECTO)).toBe(true);
  });

  it("limpia el temporizador al terminar bien, para no abortar de más", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("ok")));
    const limpiar = vi.spyOn(globalThis, "clearTimeout");
    await fetchConTimeout("https://x.test/d", { timeoutMs: 1000 });
    expect(limpiar).toHaveBeenCalled();
  });
});

describe("señal de quien llama", () => {
  it("un abort externo se propaga tal cual, no como TiempoAgotado", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    const ctrl = new AbortController();
    const p = fetchConTimeout("https://x.test/e", { timeoutMs: 5000, signal: ctrl.signal });
    ctrl.abort();
    const e = await p.catch(x => x);
    // Distinguirlos importa: desmontar un componente no es un fallo de red.
    expect(e).not.toBeInstanceOf(TiempoAgotado);
    expect(e.name).toBe("AbortError");
  });

  it("una señal ya abortada corta sin llegar a pedir nada", async () => {
    const espia = fetchColgado();
    vi.stubGlobal("fetch", espia);
    const ctrl = new AbortController();
    ctrl.abort();
    const e = await fetchConTimeout("https://x.test/f", { signal: ctrl.signal }).catch(x => x);
    expect(e.name).toBe("AbortError");
    expect(espia, "no debe salir la petición").not.toHaveBeenCalled();
  });
});

describe("getJSON", () => {
  it("devuelve el JSON y pide Accept: application/json", async () => {
    const espia = vi.fn(async () => new Response(JSON.stringify({ a: 1 }),
      { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", espia);
    await expect(getJSON("https://x.test/g")).resolves.toEqual({ a: 1 });
    expect(espia.mock.calls[0][1].headers.Accept).toBe("application/json");
  });

  it("trata cualquier estado que no sea 2xx como error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 503 })));
    await expect(getJSON("https://x.test/h")).rejects.toThrow(/503/);
  });

  it("deja pasar las cabeceras propias sin perder Accept", async () => {
    const espia = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", espia);
    await getJSON("https://x.test/i", { headers: { "X-Mío": "1" } });
    const h = espia.mock.calls[0][1].headers;
    expect(h.Accept).toBe("application/json");
    expect(h["X-Mío"]).toBe("1");
  });

  it("también se le puede poner plazo", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    await expect(getJSON("https://x.test/j", { timeoutMs: 20 }))
      .rejects.toBeInstanceOf(TiempoAgotado);
  });
});

describe("ningún servicio se queda sin plazo", () => {
  it("no queda ningún fetch crudo en src/services", async () => {
    // Es la regresión que importa: añadir un servicio nuevo y olvidar el
    // plazo deja esa pantalla girando para siempre si la API se cuelga.
    const { readdirSync, readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const dir = resolve(import.meta.dirname, "..");
    const culpables = [];
    for (const f of readdirSync(dir).filter(n => n.endsWith(".js"))) {
      if (f === "fetchConTimeout.js") continue;      // aquí vive el fetch bueno
      const txt = readFileSync(resolve(dir, f), "utf8");
      if (/\bfetch\s*\(/.test(txt)) culpables.push(f);
    }
    expect(culpables, `usan fetch directo en vez de fetchConTimeout: ${culpables}`).toEqual([]);
  });
});
