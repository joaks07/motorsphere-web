// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · rutas — correspondencia entre pantalla y dirección
//
//  Hasta ahora la pantalla activa era solo estado de React y la URL nunca
//  cambiaba. Eso costaba tres cosas: el botón atrás del navegador salía de la
//  app, no se podía enlazar a una sección, y la analítica de Vercel —que
//  cuenta una página vista por cada cambio de *pathname*— registraba una sola
//  fila, «/», para todo el sitio.
//
//  ESTE FICHERO ES LA ÚNICA FUENTE DE VERDAD. De aquí salen:
//    · la navegación de la app (useRuta)
//    · las reescrituras de vercel.json, que son las que permiten recargar en
//      /standings sin recibir un 404
//    · las URLs del sitemap
//  Un test comprueba que las tres listas coinciden, porque desincronizarlas no
//  rompe nada en desarrollo y sí en producción: añadir una pantalla y olvidar
//  la reescritura hace que recargar esa sección devuelva el 404.
//
//  POR QUÉ UNA LISTA EXPLÍCITA Y NO UN COMODÍN: la reescritura «/(.*)» hacia
//  index.html devolvería la app con un 200 para cualquier dirección inventada,
//  y entonces 404.html no se serviría nunca. Enumerando las rutas reales, lo
//  que no está en la lista sigue dando un 404 de verdad.
// ════════════════════════════════════════════════════════════════════════════

/**
 * Pantalla (id de NAV en shell.jsx) → camino de la URL.
 *
 * El camino no siempre es el id: «feed» se publica como /news porque es la
 * palabra que ve el usuario en el menú, y una URL es texto de cara al público.
 */
export const RUTAS = {
  calendar:  "/",
  fantasy:   "/fantasy",
  standings: "/standings",
  explore:   "/explore",
  map:       "/map",
  tv:        "/tv",
  feed:      "/news",
  games:     "/games",
  lab:       "/lab",
};

/** Pantalla que se muestra cuando la dirección no corresponde a ninguna. */
export const PANTALLA_POR_DEFECTO = "calendar";

/** Caminos distintos de «/», que son los que necesitan reescritura. */
export const CAMINOS = Object.values(RUTAS).filter(p => p !== "/");

/**
 * ¿Es `id` una pantalla de verdad? Con `RUTAS[id]` no basta: para id
 * "__proto__" o "constructor" devuelve algo heredado de Object.prototype, que
 * es verdadero, y una pantalla inventada se colaría desde la URL.
 * @param {string} id
 */
const esPantalla = (id) => Object.prototype.hasOwnProperty.call(RUTAS, id);

/** @param {string} id @returns {string} camino para esa pantalla */
export function rutaDe(id) {
  return esPantalla(id) ? RUTAS[id] : "/";
}

/**
 * Dirección → pantalla. Acepta barra final («/map/» y «/map» son la misma) y
 * sigue entendiendo el formato antiguo «?screen=map», que se repartió en los
 * enlaces de circuito compartidos antes de que existieran las rutas.
 *
 * @param {string} pathname
 * @param {string} [search]
 * @returns {string|null} id de pantalla, o null si la dirección no es de la app
 */
export function pantallaDe(pathname, search = "") {
  const limpio = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  // El formato antiguo se mira PRIMERO, y solo en la portada: «/» ya casa con
  // el calendario, así que comprobarlo después haría que «/?screen=map» —los
  // enlaces de circuito que se compartieron antes de existir las rutas— fuera
  // a parar al calendario en vez de al mapa.
  if (limpio === "/" || limpio === "") {
    const viejo = new URLSearchParams(search).get("screen");
    if (viejo && esPantalla(viejo)) return viejo;
  }

  const porCamino = Object.keys(RUTAS).find(id => RUTAS[id] === limpio);
  return porCamino || null;
}
