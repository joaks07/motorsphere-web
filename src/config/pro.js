// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Motorsphere Pro — límites y el interruptor que lo enciende
//
//  QUÉ ES ESTO. El plan de pago está construido pero APAGADO: se desarrolla
//  ahora y se activa cuando haya audiencia que lo justifique. Montar el cobro
//  con tres visitas al mes es ponerle caja a una tienda vacía — el trabajo de
//  impuestos, reembolsos y soporte llega igual y los ingresos no.
//
//  CÓMO SE COMPORTA APAGADO. Con VITE_PRO_ACTIVO distinto de "true":
//    · nadie ve la palabra «Pro» en ninguna pantalla,
//    · nadie choca con ningún límite — TODO el mundo tiene los límites de Pro.
//  Esa segunda parte es deliberada. La alternativa (aplicar los límites sin
//  ofrecer forma de pagar) dejaría al usuario contra un muro sin puerta, que
//  es la peor versión posible de las dos.
//
//  ENCENDERLO es poner VITE_PRO_ACTIVO=true en el panel del hosting. No hay
//  que tocar código, y requiere además las claves de Stripe (ver STRIPE.md):
//  sin ellas el botón de pago avisa de que no está configurado.
//
//  POR QUÉ UNA TABLA Y NO `if (isPro)` REPARTIDO. Con las condiciones sueltas
//  por las pantallas, cambiar de idea sobre qué es gratis obliga a buscarlas
//  todas y alguna se queda atrás —y una que se quede atrás es una función de
//  pago regalada o, peor, una gratuita cobrada. Aquí se lee el reparto entero
//  de una vez y un test comprueba que ninguna pantalla se lo salte.
//
//  EL REPARTO (decidido el 24/10/2026):
//
//  | Función                  | Gratis            | Pro                      |
//  |--------------------------|-------------------|--------------------------|
//  | Clasificaciones, mapa,   | todo              | todo                     |
//  | calendario, noticias,    |                   |                          |
//  | Lab, juegos              |                   |                          |
//  | Calendario .ics          | sí                | sí                       |
//  | Detector de solapes      | sí                | sí                       |
//  | Avisos de carrera        | 1 serie, carrera  | ilimitadas, toda sesión  |
//  | Ligas privadas           | 1                 | ilimitadas + puntuación  |
//  | Fantasy                  | F1                | todas las series         |
//  | Publicidad               | sí                | sin anuncios             |
//  | Personalización          | no                | sí                       |
//
//  Nunca se cobra por VER datos: de las visitas salen el posicionamiento y los
//  ingresos por publicidad, y cerrar las tablas mataría las dos cosas. Se cobra
//  por que te avisen y por jugar en serio.
// ════════════════════════════════════════════════════════════════════════════

/** ¿Está el plan de pago encendido? Ver cabecera: apagado = todos tienen Pro. */
export const PRO_ACTIVO = import.meta.env.VITE_PRO_ACTIVO === "true";

/** Sesiones a las que se puede poner aviso en el plan gratuito. */
export const SESIONES_GRATIS = ["race"];

/** Series con Fantasy en el plan gratuito. */
export const FANTASY_GRATIS = ["F1"];

const GRATIS = {
  avisosSeries: 1,
  avisosSesiones: SESIONES_GRATIS,
  avisosAntelacionFija: 60,      // minutos; en Pro se elige
  ligas: 1,
  ligasPuntuacionPropia: false,
  fantasySeries: FANTASY_GRATIS,
  sinAnuncios: false,
  personalizacion: false,
};

const PRO = {
  avisosSeries: Infinity,
  avisosSesiones: null,          // null = sin restricción
  avisosAntelacionFija: null,    // null = la elige el usuario
  ligas: Infinity,
  ligasPuntuacionPropia: true,
  fantasySeries: null,           // null = todas
  sinAnuncios: true,
  personalizacion: true,
};

/** Los nombres de límite válidos, para que un test detecte una errata. */
export const LIMITES = Object.keys(GRATIS);

/**
 * Qué puede hacer este usuario.
 *
 * Con el plan apagado devuelve los límites de Pro para todo el mundo: no hay
 * plan que vender todavía, así que no hay a quién limitar.
 *
 * SALVO LA PUBLICIDAD, que es la excepción y conviene entender por qué. Los
 * demás límites restringen una función; «sin anuncios» no restringe nada, es
 * el modelo de negocio del plan gratuito, y hoy es el ÚNICO ingreso que tiene
 * el sitio. Si siguiera la regla general, encender este fichero apagaría la
 * publicidad para todos los visitantes de golpe y en silencio.
 *
 * @param {boolean} esPro  ¿tiene suscripción activa? (de useSubscription)
 * @returns {typeof PRO}
 */
export function permisos(esPro) {
  if (!PRO_ACTIVO) return { ...PRO, sinAnuncios: false };
  return esPro ? PRO : GRATIS;
}

/**
 * ¿Se le puede enseñar a este usuario algo que diga «Pro» —un distintivo, un
 * botón de pago, un aviso de límite alcanzado—? Apagado, nunca.
 */
export const proEsVisible = () => PRO_ACTIVO;

/** ¿Entra esta sesión en el plan? @param {string} tipo @param {any} p permisos() */
export const sesionPermitida = (tipo, p) =>
  p.avisosSesiones === null || p.avisosSesiones.includes(tipo);

/** ¿Entra esta serie en el Fantasy del plan? @param {string} serie @param {any} p */
export const fantasyPermitido = (serie, p) =>
  p.fantasySeries === null || p.fantasySeries.includes(serie);
