// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · viajeMapa — llevar el mapa a un circuito, aunque no pueda animar
//
//  flyTo es un adorno: lo que importa es llegar y abrir la ficha. Separado del
//  componente para poder probarlo sin montar Leaflet, que en jsdom no mide nada.
// ════════════════════════════════════════════════════════════════════════════

export const ZOOM_CIRCUITO = 9;
const DURACION_VUELO = 1.1;
/** Margen para dar por llegado un vuelo que acaba a mitad de nivel de zoom. */
const TOLERANCIA_ZOOM = 0.5;

/**
 * Sale hacia el circuito.
 *
 * Sin tamaño no se puede volar: Leaflet divide por el ancho del mapa, le sale
 * NaN y lanza «Invalid LatLng». Como ocurre dentro de un efecto, se llevaba por
 * delante la pantalla entera. Pasa si el enlace se abre con la ventana oculta.
 */
export function salirHacia(mapa, destino) {
  const { x, y } = mapa.getSize();
  if (!x || !y) {
    mapa.setView(destino, ZOOM_CIRCUITO, { animate: false });
    return;
  }
  mapa.flyTo(destino, ZOOM_CIRCUITO, { duration: DURACION_VUELO });
}

/**
 * Remata el viaje si la animación no llegó a ninguna parte.
 *
 * Con la página sin pintar, el navegador detiene requestAnimationFrame y flyTo
 * se queda quieto sin avisar. Peor: el grupo de marcadores pide entonces un zoom
 * que Leaflet también anima si la distancia es de 4 niveles o menos, y el mapa no
 * se mueve nunca. Por eso fallaba Mónaco, que se pide en el zoom 6 desde el 2,
 * y no Silverstone, que se pide en el 8 y salta sin animar.
 *
 * @returns {boolean} true si ha tenido que saltar
 */
export function rematarViaje(mapa, destino) {
  if (Math.abs(mapa.getZoom() - ZOOM_CIRCUITO) < TOLERANCIA_ZOOM) return false;
  mapa.stop();
  mapa.setView(destino, ZOOM_CIRCUITO, { animate: false });
  return true;
}
