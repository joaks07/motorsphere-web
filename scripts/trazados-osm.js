// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/trazados-osm.js — dibujar un circuito desde OpenStreetMap
//
//  Un diagrama de Commons es tan limpio como su autor: varios estaban calcados
//  de los planos de formula1.com. OpenStreetMap da la geometría con una licencia
//  clara (ODbL) y el dibujo es nuestro, así que se usa donde Commons no sirve.
//
//  OSM guarda el circuito como un grafo: tramos, variantes, boxes, karting. Aquí
//  se busca la vuelta cerrada que mide lo mismo que el trazado oficial, porque
//  esa longitud es lo único que distingue la vuelta buena de sus variantes.
// ════════════════════════════════════════════════════════════════════════════

const NO_ES_PISTA = /karting|motocross|rc_car|cycling|bmx|horse/i;
const ES_BOXES = /\bpit\b|pitlane|boxes/i;

/**
 * Circuitos que se dibujan aquí. Los de abajo sustituyen a diagramas de Commons
 * que declaraban partir de un plano oficial o de un mapa comercial; los tres de
 * arriba no tenían ninguno. `km` es la longitud oficial del trazado actual.
 */
export const TRAZADOS_OSM = {
  okayama: { km: 3.703 },
  rudskogen: { km: 3.254 },
  ales: { km: 2.5, nombre: "Circuit d'Alès" }, // el de rallye comparte el recinto
  monza: { km: 5.793 },
  fuji: { km: 4.563 },
  "hermanos-rodriguez": { km: 4.304 },
  miami: { km: 5.412 },
  barber: { km: 3.83 },
  taupo: { km: 3.321 },
};

/** ODbL pide atribución visible; el dibujo no se puede dar por propio sin ella. */
export const creditoOsm = (id, circuito) => ({
  src: `/trazados/${id}.svg`,
  title: `${circuito.name} (OpenStreetMap)`,
  autor: "OpenStreetMap contributors",
  licencia: "ODbL",
  licenciaUrl: "https://www.openstreetmap.org/copyright",
  page: `https://www.openstreetmap.org/#map=15/${circuito.lat}/${circuito.lon}`,
});

const radio = 6371;
const rad = (g) => (g * Math.PI) / 180;

/** Distancia en km entre dos puntos {lat, lon}. */
export function distanciaKm(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * radio * Math.asin(Math.sqrt(h));
}

const longitudDe = (puntos) => {
  let km = 0;
  for (let i = 1; i < puntos.length; i++) km += distanciaKm(puntos[i - 1], puntos[i]);
  return km;
};

/** ¿Forma parte de la pista? Fuera ruinas, áreas y lo que no es para coches o motos. */
function esPista(via) {
  const t = via.tags || {};
  if (t.highway !== "raceway" || t.area === "yes" || t.historic || t.abandoned) return false;
  return !NO_ES_PISTA.test(t.sport || "") && !NO_ES_PISTA.test(t.name || "") && !ES_BOXES.test(t["name:en"] || t.name || "");
}

const esBoxes = (via) => via.tags?.highway === "raceway" && ES_BOXES.test(via.tags["name:en"] || via.tags.name || "");

/**
 * Parte las vías por sus cruces: un tramo va de un cruce al siguiente.
 * @param {Array<object>} elementos  respuesta de la API de OSM
 * @param {{nombre?: string}} [opciones]  `nombre`: solo las vías que se llaman así
 * @returns {{tramos: Array<{via:number, de:number, a:number, puntos:object[], km:number, unico:boolean}>, boxes: object[][]}}
 */
export function tramosDe(elementos, { nombre } = {}) {
  const nodos = new Map(elementos.filter((e) => e.type === "node").map((e) => [e.id, e]));
  const vias = elementos.filter((e) => e.type === "way" && esPista(e) && (!nombre || e.tags.name === nombre)
    && e.nodes.every((n) => nodos.has(n)));

  const usos = new Map();
  for (const v of vias) for (const n of new Set(v.nodes)) usos.set(n, (usos.get(n) || 0) + 1);

  const tramos = [];
  for (const v of vias) {
    let desde = 0;
    for (let i = 1; i < v.nodes.length; i++) {
      if (usos.get(v.nodes[i]) < 2 && i < v.nodes.length - 1) continue;
      const puntos = v.nodes.slice(desde, i + 1).map((n) => nodos.get(n));
      tramos.push({ via: v.id, de: v.nodes[desde], a: v.nodes[i], puntos, km: longitudDe(puntos), unico: v.tags.oneway === "yes" });
      desde = i;
    }
  }
  const boxes = elementos.filter((e) => e.type === "way" && esBoxes(e) && e.nodes.every((n) => nodos.has(n)))
    .map((e) => e.nodes.map((n) => nodos.get(n)));
  return { tramos, boxes };
}

/**
 * La vuelta cerrada que más se acerca a `km`.
 * @returns {{km:number, tramos:Array<object>, vias:number[]}|null}
 */
export function mejorVuelta(tramos, km) {
  const salidas = new Map();
  const anade = (nodo, paso) => { if (!salidas.has(nodo)) salidas.set(nodo, []); salidas.get(nodo).push(paso); };
  tramos.forEach((t, indice) => {
    anade(t.de, { indice, a: t.a, puntos: t.puntos, km: t.km });
    if (!t.unico) anade(t.a, { indice, a: t.de, puntos: [...t.puntos].reverse(), km: t.km });
  });

  const tope = km * 1.25;
  let mejor = null;
  for (const inicio of salidas.keys()) {
    const recorrido = [], usados = new Set(), visitados = new Set([inicio]);
    let intentos = 0;
    const paso = (nodo, largo) => {
      if (++intentos > 200000) return;
      for (const s of salidas.get(nodo) || []) {
        if (usados.has(s.indice) || largo + s.km > tope) continue;
        if (s.a === inicio) {
          const total = largo + s.km;
          if (!mejor || Math.abs(total - km) < Math.abs(mejor.km - km)) mejor = { km: total, tramos: [...recorrido, s] };
          continue;
        }
        if (visitados.has(s.a)) continue;
        usados.add(s.indice); visitados.add(s.a); recorrido.push(s);
        paso(s.a, largo + s.km);
        recorrido.pop(); visitados.delete(s.a); usados.delete(s.indice);
      }
    };
    paso(inicio, 0);
  }
  if (!mejor) return null;
  return { km: mejor.km, tramos: mejor.tramos, vias: [...new Set(mejor.tramos.map((t) => tramos[t.indice].via))] };
}

const ANCHO = 800, MARGEN = 44;
const redondea = (n) => Math.round(n * 10) / 10;

/**
 * Proyecta la vuelta sobre un lienzo con el norte arriba. La escala de la
 * longitud se corrige con la latitud: sin eso, un circuito lejos del ecuador
 * sale ensanchado.
 * @param {{tramos:Array<{puntos:object[]}>}} vuelta
 * @param {object[][]} [boxes]
 * @returns {string} el SVG
 */
export function svgDeVuelta(vuelta, boxes = []) {
  const puntos = vuelta.tramos.flatMap((t) => t.puntos);
  const lats = puntos.map((p) => p.lat), lons = puntos.map((p) => p.lon);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLon = Math.min(...lons), maxLon = Math.max(...lons);
  const k = Math.cos(rad((minLat + maxLat) / 2));
  const anchoReal = (maxLon - minLon) * k, altoReal = maxLat - minLat;
  const util = ANCHO - MARGEN * 2;
  const escala = util / Math.max(anchoReal, altoReal);
  const alto = Math.round(altoReal * escala + MARGEN * 2);
  const ancho = Math.round(anchoReal * escala + MARGEN * 2);
  const x = (p) => redondea(MARGEN + (p.lon - minLon) * k * escala);
  const y = (p) => redondea(MARGEN + (maxLat - p.lat) * escala);
  const linea = (lista) => lista.map((p, i) => `${i ? "L" : "M"}${x(p)} ${y(p)}`).join("");

  const pista = `${vuelta.tramos.map((t, i) => (i ? t.puntos.slice(1) : t.puntos)).flat().map((p, i) => `${i ? "L" : "M"}${x(p)} ${y(p)}`).join("")}Z`;
  const dibujoBoxes = boxes.length
    ? `<path d="${boxes.map(linea).join("")}" stroke="#9a9aa2" stroke-width="4"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" fill="none" stroke-linecap="round" stroke-linejoin="round">${dibujoBoxes}<path d="${pista}" stroke="#15151e" stroke-width="11"/></svg>\n`;
}
