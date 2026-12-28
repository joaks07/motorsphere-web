// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Feature flags
//  Controlados por variables de entorno VITE_* (ver .env.example).
//  Modificar en .env.local (desarrollo) o en el panel de deploy (producción).
//  NUNCA subir .env.local ni .env.production con claves reales al repositorio.
// ════════════════════════════════════════════════════════════════════════════

// Fuentes cuya licencia NO permite un despliegue monetizado. Se activan solo si
// el despliegue lo declara de forma explícita y consciente:
//
//   VITE_LICENCIAS_OK=true   → "tengo acuerdo firmado con estas fuentes"
//
// Sin esa declaración quedan apagadas en producción aunque su flag esté a true,
// porque el riesgo de publicar con ellas encendidas por descuido es real: basta
// copiar el .env.local de desarrollo al panel del hosting.
const licenciasDeclaradas = import.meta.env.VITE_LICENCIAS_OK === "true";
const permitidoNoComercial = import.meta.env.DEV || licenciasDeclaradas;

const pedido = {
  standings: import.meta.env.VITE_STANDINGS_LIVE === "true",
};

if (import.meta.env.PROD && !licenciasDeclaradas && pedido.standings) {
  console.warn(
    "[Motorsphere] Se pidió activar clasificaciones en vivo de MotoGP sin " +
    "licencia comercial en un build de producción. Queda DESACTIVADA. " +
    "Si tienes acuerdo con la fuente, declara VITE_LICENCIAS_OK=true. Ver LANZAMIENTO.md."
  );
}

export const FLAGS = {
  // Noticias en tiempo real. En producción la clave la guarda /api/news, así que
  // este flag solo gobierna la llamada directa de desarrollo. La comprobación va
  // detrás de DEV para que el valor de la clave no se incruste en el bundle.
  NEWS_API: import.meta.env.DEV &&
            import.meta.env.VITE_NEWS_API === "true" &&
            !!import.meta.env.VITE_NEWS_API_KEY,

  // Clasificaciones en vivo de MotoGP/Moto2/Moto3 (motogp.com — API no oficial,
  // sin licencia ni condiciones de uso publicadas). Requiere acuerdo con Dorna.
  STANDINGS_LIVE: pedido.standings && permitidoNoComercial,

  // Publicidad (Google AdSense, modo no personalizado). Sin licencia que
  // declarar: simplemente no hay nada que mostrar hasta tener una cuenta de
  // AdSense aprobada. Ver MONETIZACION.md.
  ADSENSE_CLIENT_ID: import.meta.env.VITE_ADSENSE_CLIENT_ID || null,
};
