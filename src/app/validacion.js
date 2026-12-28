// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Validación de los formularios de cuenta
//
//  Funciones puras que devuelven una CLAVE de traducción, no un texto: el
//  mensaje lo resuelve la pantalla en el idioma del usuario. Devolver null
//  significa que el campo está bien.
//
//  Esto no sustituye a la validación del servidor. Supabase vuelve a comprobar
//  formato, unicidad y longitud, y es quien manda; lo de aquí sirve para que el
//  usuario sepa qué pasa sin esperar a una respuesta de red.
// ════════════════════════════════════════════════════════════════════════════

export const MIN_PASSWORD = 8;
const MAX_EMAIL = 254;          // RFC 5321
const MAX_NOMBRE = 30;

// Deliberadamente permisiva. Las expresiones "completas" de RFC 5322 rechazan
// direcciones válidas y dan falsos negativos que el usuario no entiende; quien
// decide de verdad si existe es el correo de verificación.
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** @returns {string|null} clave de i18n del error, o null si es válido */
export function validaEmail(valor) {
  const v = (valor || "").trim();
  if (!v) return "valida.emailVacio";
  if (v.length > MAX_EMAIL) return "valida.emailLargo";
  if (!EMAIL.test(v)) return "valida.emailFormato";
  return null;
}

export function validaPassword(valor, { nueva = true } = {}) {
  const v = valor || "";
  if (!v) return "valida.passVacia";
  // Al iniciar sesión no se exige longitud: la contraseña ya existe y rechazarla
  // aquí solo confundiría a quien la creó cuando el mínimo era otro.
  if (!nueva) return null;
  if (v.length < MIN_PASSWORD) return "valida.passCorta";
  if (/^\s|\s$/.test(v)) return "valida.passEspacios";
  return null;
}

export function validaNombre(valor, { obligatorio = false } = {}) {
  const v = (valor || "").trim();
  if (!v) return obligatorio ? "valida.nombreVacio" : null;
  if (v.length > MAX_NOMBRE) return "valida.nombreLargo";
  return null;
}

/**
 * Valida un formulario entero.
 * @param {"login"|"register"|"reset"} modo
 * @returns {{ok:boolean, errores:Record<string,string>}}
 */
export function validaFormulario(modo, { email, pass, nombre } = {}) {
  const errores = {};
  const e = validaEmail(email);
  if (e) errores.email = e;

  if (modo !== "reset") {
    const p = validaPassword(pass, { nueva: modo === "register" });
    if (p) errores.pass = p;
  }
  if (modo === "register") {
    const n = validaNombre(nombre);
    if (n) errores.nombre = n;
  }
  return { ok: Object.keys(errores).length === 0, errores };
}

// ── Protección contra envíos automáticos ────────────────────────────────────
//
//  QUÉ FRENA Y QUÉ NO: esto para bots simples —los que rellenan todo lo que
//  encuentran y envían al instante—, que son la mayoría del ruido. No para a
//  alguien decidido, porque corre en el navegador y se puede saltar. La defensa
//  real son el límite de peticiones de Supabase y la verificación por correo;
//  esto solo evita llegar hasta ahí.

export const CLAVE_INTENTOS = "ms_auth_intentos";
export const MAX_INTENTOS = 5;
export const VENTANA_MS = 10 * 60 * 1000;   // 10 minutos
export const MINIMO_RELLENO_MS = 1500;      // nadie teclea un alta en 1,5 s

/** true si el campo trampa trae algo: solo lo rellena un bot, está oculto. */
export const pareceBot = (trampa) => !!(trampa || "").trim();

/** true si el formulario se envió antes de que diera tiempo a escribirlo. */
export const demasiadoRapido = (abiertoEn, ahora = Date.now()) =>
  !!abiertoEn && ahora - abiertoEn < MINIMO_RELLENO_MS;

function leeIntentos() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_INTENTOS) || "[]");
    return Array.isArray(v) ? v.filter(n => typeof n === "number") : [];
  } catch { return []; }
}

/** Intentos dentro de la ventana, descartando los ya caducados. */
export function intentosRecientes(ahora = Date.now()) {
  return leeIntentos().filter(t => ahora - t < VENTANA_MS);
}

export function anotaIntento(ahora = Date.now()) {
  const lista = [...intentosRecientes(ahora), ahora];
  try { localStorage.setItem(CLAVE_INTENTOS, JSON.stringify(lista)); } catch { /* modo privado */ }
  return lista.length;
}

export function limpiaIntentos() {
  try { localStorage.removeItem(CLAVE_INTENTOS); } catch { /* ignore */ }
}

/** @returns {{bloqueado:boolean, restanMs:number, restanIntentos:number}} */
export function estadoLimite(ahora = Date.now()) {
  const lista = intentosRecientes(ahora);
  if (lista.length < MAX_INTENTOS) {
    return { bloqueado: false, restanMs: 0, restanIntentos: MAX_INTENTOS - lista.length };
  }
  const masAntiguo = Math.min(...lista);
  return {
    bloqueado: true,
    restanMs: Math.max(0, VENTANA_MS - (ahora - masAntiguo)),
    restanIntentos: 0,
  };
}
