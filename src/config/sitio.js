// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · sitio — dónde vive la app y cómo se la contacta
//
//  ESTE ES EL ÚNICO SITIO DONDE SE ESCRIBE EL DOMINIO. Estaba repetido en once
//  puntos de seis ficheros —canonical, Open Graph, Twitter, los tres bloques
//  JSON-LD, el sitemap, robots.txt, el feed .ics y los textos legales— y la
//  mitad eran invisibles desde la interfaz. Cambiar de dominio con eso era
//  garantizar que alguno se quedaba atrás apuntando al viejo.
//
//  CÓMO SE CAMBIA DE DOMINIO: se toca DOMINIO aquí, se ejecuta `npm test` y
//  los tests dicen exactamente qué más queda (lo que no se puede derivar en
//  tiempo de compilación, como robots.txt). La lista completa, incluidos los
//  pasos que no son de código —Supabase, AdSense, Search Console—, está en
//  LANZAMIENTO.md.
// ════════════════════════════════════════════════════════════════════════════

/** Dominio sin protocolo. ← ESTA ES LA LÍNEA QUE SE CAMBIA. */
export const DOMINIO = "motorsphere.vercel.app";

/** URL base, sin barra final. */
export const SITIO = `https://${DOMINIO}`;

/**
 * Buzón de contacto que aparece en la política de privacidad, para ejercer los
 * derechos del RGPD.
 *
 * ⚠️ PENDIENTE: todavía NO EXISTE. Hoy la política ofrece un contacto muerto,
 * lo cual es un problema real — sin él nadie puede ejercer sus derechos.
 *
 * No se deriva de DOMINIO a propósito: `vercel.app` no es nuestro y no puede
 * alojar correo, así que generarlo automáticamente crearía una dirección
 * imposible y daría la falsa impresión de que funciona. Al comprar el dominio,
 * se crea el alias y se cambia esta línea.
 */
export const CONTACTO_EMAIL = "privacidad@motorsphere.app";

/**
 * ¿Funciona ya ese buzón? Mientras sea false, la página /contacto no se publica
 * ni se enlaza: mejor sin página que con una dirección que rebota.
 */
export const CONTACTO_ACTIVO = false;

/** Nombre público del responsable. Nunca una persona — ver data/legal.js. */
export const RESPONSABLE = "Motorsphere";
