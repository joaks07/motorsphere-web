// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · fetchConTimeout — una petición que siempre termina
//
//  Un `fetch` sin plazo no falla: se queda colgado. Si el servidor acepta la
//  conexión y no contesta, la promesa no se resuelve nunca y la pantalla que
//  esperaba se queda girando para siempre, que es peor que un error — del
//  error se puede salir.
//
//  El patrón (AbortController + setTimeout + clearTimeout) estaba repetido en
//  tres servicios y faltaba justo en el de noticias. Aquí vive una sola vez.
//
//  NO captura errores a propósito: cada servicio decide qué hacer con el fallo
//  (caché, datos curados, lista vacía) y tragárselo aquí les quitaría esa
//  decisión.
// ════════════════════════════════════════════════════════════════════════════

export const TIMEOUT_POR_DEFECTO = 8000;

/** Error de plazo agotado, distinguible de un fallo de red o de un 500. */
export class TiempoAgotado extends Error {
  constructor(url, ms) {
    super(`La petición a ${url} pasó de ${ms} ms`);
    this.name = "TiempoAgotado";
    this.url = url;
    this.ms = ms;
  }
}

/**
 * `fetch` con plazo máximo. Si vence, la petición se aborta y se lanza
 * TiempoAgotado.
 *
 * @param {string} url
 * @param {RequestInit & {timeoutMs?:number}} [opciones]
 * @returns {Promise<Response>}
 */
export async function fetchConTimeout(url, { timeoutMs = TIMEOUT_POR_DEFECTO, signal, ...resto } = {}) {
  // Si quien llama ya canceló antes de empezar, se corta aquí en vez de
  // confiar en que fetch rechace con una señal muerta: ahorra la petición y
  // no depende de cómo la implemente cada entorno.
  if (signal?.aborted) {
    const e = new Error("Cancelado antes de empezar");
    e.name = "AbortError";
    throw e;
  }

  const ctrl = new AbortController();
  // Si quien llama traía su propio signal (desmontar un componente, por
  // ejemplo), se encadena: aborta lo que ocurra primero.
  const alAbortar = () => ctrl.abort();
  if (signal) signal.addEventListener("abort", alAbortar, { once: true });

  let vencido = false;
  const temporizador = setTimeout(() => { vencido = true; ctrl.abort(); }, timeoutMs);

  try {
    return await fetch(url, { ...resto, signal: ctrl.signal });
  } catch (e) {
    // Se traduce el AbortError del plazo a un error propio; un abort pedido
    // por quien llama se deja pasar tal cual, que no es lo mismo.
    if (vencido) throw new TiempoAgotado(url, timeoutMs);
    throw e;
  } finally {
    clearTimeout(temporizador);
    if (signal) signal.removeEventListener("abort", alAbortar);
  }
}

/**
 * Lo mismo pero devolviendo ya el JSON, que es lo que hacen los cuatro
 * servicios. Un estado HTTP que no sea 2xx se trata como error.
 */
export async function getJSON(url, opciones = {}) {
  const res = await fetchConTimeout(url, {
    ...opciones,
    headers: { Accept: "application/json", ...(opciones.headers || {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  return res.json();
}
