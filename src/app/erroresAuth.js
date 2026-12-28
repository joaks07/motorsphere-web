// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · erroresAuth — traducir lo que devuelve Supabase
//
//  useAuth devolvía `error.message` tal cual y el panel lo pintaba sin más, así
//  que un italiano que se equivocaba de contraseña leía «Invalid login
//  credentials» en una app traducida a seis idiomas. Aquí se convierte el error
//  en una CLAVE de i18n y es la interfaz quien decide el idioma.
//
//  SE MIRA EL CÓDIGO ANTES QUE EL TEXTO. supabase-js expone `error.code` desde
//  la v2.39 y es estable; el mensaje en inglés cambia de redacción entre
//  versiones y compararlo es construir sobre arena. El texto queda solo como
//  red de seguridad para errores antiguos o sin código.
//
//  SIEMPRE HAY RESPUESTA. Un error que no reconocemos devuelve la clave
//  genérica, nunca una cadena vacía ni el texto en inglés: quedarse sin mensaje
//  es peor que un mensaje impreciso, porque el usuario no sabe si pulsó o no.
// ════════════════════════════════════════════════════════════════════════════

/** Código de Supabase → clave de i18n. */
const POR_CODIGO = {
  invalid_credentials:          "authError.credenciales",
  email_not_confirmed:          "authError.sinConfirmar",
  user_already_exists:          "authError.yaRegistrado",
  email_exists:                 "authError.yaRegistrado",
  weak_password:                "authError.passDebil",
  email_address_invalid:        "authError.emailInvalido",
  validation_failed:            "authError.datosInvalidos",
  over_request_rate_limit:      "authError.demasiadosIntentos",
  over_email_send_rate_limit:   "authError.demasiadosCorreos",
  same_password:                "authError.mismaPass",
  signup_disabled:              "authError.registroCerrado",
  email_provider_disabled:      "authError.registroCerrado",
  session_expired:              "authError.sesionCaducada",
  user_not_found:               "authError.credenciales",
  provider_disabled:            "authError.proveedorNoDisponible",
};

/**
 * Red de seguridad por texto, para versiones que no mandan código. El orden
 * importa: lo más específico primero.
 * @type {Array<[RegExp, string]>}
 */
const POR_TEXTO = [
  [/invalid login credentials/i,        "authError.credenciales"],
  [/email not confirmed/i,              "authError.sinConfirmar"],
  [/already registered|already exists/i,"authError.yaRegistrado"],
  [/password should be at least/i,      "authError.passDebil"],
  [/unable to validate email|invalid format/i, "authError.emailInvalido"],
  [/only request this after|rate limit|too many requests/i, "authError.demasiadosIntentos"],
  [/should be different from the old/i, "authError.mismaPass"],
  [/signups? not allowed|disabled/i,    "authError.registroCerrado"],
  // Sin red: es lo que sale si el proyecto de Supabase no existe o está caído,
  // y conviene distinguirlo de «te has equivocado de contraseña».
  [/failed to fetch|networkerror|network request failed|load failed/i, "authError.sinConexion"],
];

/**
 * @param {{code?: string, message?: string, name?: string}|string|null} error
 * @returns {string|null} clave de i18n, o null si no había error
 */
export function claveDeError(error) {
  if (!error) return null;

  // Una cadena que ya es una clave nuestra se deja pasar (useProfile manda
  // «valida.nombreVacio», por ejemplo).
  if (typeof error === "string") {
    return /^[a-zA-Z]+\.[a-zA-Z]/.test(error) ? error : "authError.generico";
  }

  if (error.code && POR_CODIGO[error.code]) return POR_CODIGO[error.code];

  const txt = `${error.message || ""} ${error.name || ""}`;
  for (const [re, clave] of POR_TEXTO) if (re.test(txt)) return clave;

  return "authError.generico";
}

/** Clave para cuando no hay Supabase configurado. */
export const SIN_CONFIGURAR = "authError.sinConfigurar";
