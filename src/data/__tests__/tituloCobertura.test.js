// ════════════════════════════════════════════════════════════════════════════
//  Cobertura del título · que ninguna clasificación se quede muda
//
//  ESTE FICHERO EXISTE POR UN FALLO QUE NO SE VEÍA. Faltaban los topes de los
//  23 subcampeonatos —las clases de WEC y ELMS, las diez F4 nacionales, las
//  ocho Carrera Cup—, así que casi la mitad de las 51 clasificaciones no decía
//  nunca quién iba líder ni quién era campeón. No había error, ni aviso, ni
//  nada en pantalla: `estadoTitulo` devolvía "sin-tope" y la tabla salía igual
//  que siempre, solo que sin marca. Un valor que falta no se ve.
//
//  Por eso la prueba que importa no comprueba un caso: recorre TODAS las
//  clasificaciones que existen y exige que cada una esté resuelta a propósito.
//  Añadir una serie nueva sin su tope rompe el test, que es justo lo que no
//  pasó la primera vez.
// ════════════════════════════════════════════════════════════════════════════
import { describe, it, expect } from "vitest";
import { estadoTitulo, estadoTituloEquipos, TOPE_POR_RONDA, SIN_TITULO_POR_PUNTOS } from "../titulo.js";
import { STANDINGS_DATA } from "../standings.js";
import { SUB_STANDINGS_DATA } from "../subChampionships.js";

const TODAS = { ...STANDINGS_DATA, ...SUB_STANDINGS_DATA };
const claves = Object.keys(TODAS);

describe("cobertura", () => {
  it("hay clasificaciones de sobra que comprobar", () => {
    expect(claves.length).toBeGreaterThan(40);
  });

  it("cada clasificación tiene tope o está excluida a propósito", () => {
    const huerfanas = claves.filter(k => !TOPE_POR_RONDA[k] && !SIN_TITULO_POR_PUNTOS.has(k));
    expect(huerfanas,
      "sin tope en titulo.js: no dirán nunca quién va líder ni quién es campeón.\n  " +
      huerfanas.join("\n  ")).toEqual([]);
  });

  it("toda clasificación nombra a alguien, salvo las de playoffs", () => {
    const mudas = claves.filter(k => {
      const e = estadoTitulo(k, TODAS[k]);
      return !e.campeon && !e.lider && !SIN_TITULO_POR_PUNTOS.has(k);
    });
    expect(mudas, "ni líder ni campeón:\n  " + mudas.join("\n  ")).toEqual([]);
  });

  it("las de playoffs no nombran a nadie, y eso es lo correcto", () => {
    // Ir primero en la tabla regular de NASCAR no es ir ganando el título.
    // Marcarlo sería decir algo falso, así que aquí el silencio es la respuesta.
    for (const k of SIN_TITULO_POR_PUNTOS) {
      if (!TODAS[k]) continue;
      const e = estadoTitulo(k, TODAS[k]);
      expect(e.lider, `${k} no debería nombrar líder`).toBeFalsy();
      expect(e.campeon, `${k} no debería nombrar campeón`).toBeFalsy();
    }
  });
});

describe("resistencia: la tabla es de coches, no de pilotos", () => {
  // Las clases de ELMS traen `cars` y no `drivers`. Mirar solo `drivers` las
  // dejaba en "sin-tabla" teniendo los puntos delante.
  const porCoches = claves.filter(k => TODAS[k].cars && !TODAS[k].drivers);

  it("hay clases que solo traen coches", () => {
    expect(porCoches.length).toBeGreaterThan(0);
  });

  it("todas nombran líder pese a no tener tabla de pilotos", () => {
    for (const k of porCoches) {
      expect(estadoTitulo(k, TODAS[k]).lider, `${k}`).toBeTruthy();
    }
  });
});

describe("sin puntos publicados", () => {
  // Hay fuentes que publican el orden pero no la puntuación. Ahí no se puede
  // calcular nada, pero el primero de la tabla SÍ se sabe.
  const sinPuntos = claves.filter(k => {
    const filas = TODAS[k].drivers || TODAS[k].cars || [];
    return filas.length > 1 && filas.filter(f => typeof f.pts === "number").length < 2
      && !SIN_TITULO_POR_PUNTOS.has(k);
  });

  it("hay campeonatos así", () => {
    expect(sinPuntos.length).toBeGreaterThan(0);
  });

  it("nombran líder pero nunca campeón", () => {
    for (const k of sinPuntos) {
      const e = estadoTitulo(k, TODAS[k]);
      expect(e.lider, `${k} debería nombrar líder`).toBeTruthy();
      // Sin puntos no hay forma de demostrar que el título está decidido.
      expect(e.campeon, `${k} no puede proclamar campeón sin puntos`).toBeNull();
      expect(e.aplica).toBe(false);
    }
  });
});

describe("los topes siguen siendo cotas superiores", () => {
  it("ningún tope es menor que la mayor subida vista en una ronda", () => {
    // Un tope corto proclama campeones antes de tiempo, que es el único error
    // que este módulo no se puede permitir. Esto no lo demuestra, pero sí caza
    // el caso descarado: un tope por debajo de lo que vale ganar una carrera.
    for (const k of Object.keys(TOPE_POR_RONDA)) {
      const d = TODAS[k];
      if (!d?.scoring?.rows?.length) continue;
      const ganar = Math.max(...d.scoring.rows.map(r => Number(r.pts) || 0));
      expect(TOPE_POR_RONDA[k], `${k}: tope ${TOPE_POR_RONDA[k]} < ganar una carrera (${ganar})`)
        .toBeGreaterThanOrEqual(ganar);
    }
  });
});
