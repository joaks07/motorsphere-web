import { describe, it, expect, vi } from "vitest";
import { salirHacia, rematarViaje, ZOOM_CIRCUITO } from "../viajeMapa.js";

const DESTINO = [43.7347, 7.4206];
const mapaFalso = ({ ancho = 854, alto = 506, zoom = 2 } = {}) => ({
  getSize: () => ({ x: ancho, y: alto }),
  getZoom: () => zoom,
  flyTo: vi.fn(), setView: vi.fn(), stop: vi.fn(),
});

describe("salir hacia un circuito", () => {
  it("con el mapa visible, vuela", () => {
    const mapa = mapaFalso();
    salirHacia(mapa, DESTINO);
    expect(mapa.flyTo).toHaveBeenCalledOnce();
    expect(mapa.setView).not.toHaveBeenCalled();
  });

  it.each([[0, 0], [0, 506], [854, 0]])("con el mapa a %dx%d no vuela: daría NaN y tiraría la pantalla", (ancho, alto) => {
    const mapa = mapaFalso({ ancho, alto });
    salirHacia(mapa, DESTINO);
    expect(mapa.flyTo).not.toHaveBeenCalled();
    expect(mapa.setView).toHaveBeenCalledWith(DESTINO, ZOOM_CIRCUITO, { animate: false });
  });
});

describe("rematar el viaje", () => {
  it("si el vuelo llegó, no toca nada", () => {
    const mapa = mapaFalso({ zoom: ZOOM_CIRCUITO });
    expect(rematarViaje(mapa, DESTINO)).toBe(false);
    expect(mapa.setView).not.toHaveBeenCalled();
  });

  it("acepta un vuelo que acaba a mitad de nivel", () => {
    expect(rematarViaje(mapaFalso({ zoom: ZOOM_CIRCUITO - 0.3 }), DESTINO)).toBe(false);
  });

  it("si la animación no avanzó, para el vuelo y salta sin animar", () => {
    const mapa = mapaFalso({ zoom: 2 });
    expect(rematarViaje(mapa, DESTINO)).toBe(true);
    expect(mapa.stop).toHaveBeenCalledOnce();
    expect(mapa.setView).toHaveBeenCalledWith(DESTINO, ZOOM_CIRCUITO, { animate: false });
  });
});
