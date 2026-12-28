// Proclamar un campeón equivocado es el error más caro que puede cometer esta
// app: es el titular del año. Así que la mayoría de estos tests comprueban que
// NO proclama — en empates, con puntos aún en juego, en campeonatos que no se
// deciden por puntos y cuando faltan datos.
import { describe, it, expect } from "vitest";
import { estadoTitulo, estadoTituloEquipos, TOPE_POR_RONDA, SIN_TITULO_POR_PUNTOS } from "../titulo.js";
import { STANDINGS_DATA } from "../standings.js";

/** Serie de mentira con los puntos que se quieran. */
const serie = (lider, segundo, { rounds = 10, done = 5 } = {}) => ({
  rounds, done,
  drivers: [{ name: "Líder", pts: lider }, { name: "Segundo", pts: segundo }],
});

describe("solo proclama cuando es matemático", () => {
  it("no proclama si aún caben puntos para alcanzarle", () => {
    // 5 rondas × 33 = 165 en juego, ventaja 100: alcanzable.
    const e = estadoTitulo("f1", serie(300, 200));
    expect(e.campeon).toBe(null);
    expect(e.enJuego).toBe(165);
  });

  it("no proclama si la ventaja IGUALA lo que queda", () => {
    // Justo en el límite: con 165 en juego y 165 de ventaja, el segundo aún
    // puede empatar, y un empate lo decide el desempate. No es campeón.
    const e = estadoTitulo("f1", serie(365, 200));
    expect(e.ventaja).toBe(165);
    expect(e.enJuego).toBe(165);
    expect(e.campeon, "empatar a puntos no es ganar").toBe(null);
  });

  it("proclama en cuanto la ventaja supera lo que queda, aunque sea por uno", () => {
    const e = estadoTitulo("f1", serie(366, 200));
    expect(e.campeon?.name).toBe("Líder");
  });

  it("proclama al acabar la temporada", () => {
    const e = estadoTitulo("f1", serie(210, 200, { rounds: 10, done: 10 }));
    expect(e.temporadaAcabada).toBe(true);
    expect(e.campeon?.name).toBe("Líder");
  });
});

describe("empates: no se inventa un ganador", () => {
  it("empate a puntos con la temporada acabada NO da campeón", () => {
    // Lo resuelve el desempate del campeonato (victorias, segundos puestos…)
    // y eso no lo modelamos. Mejor callar que acertar por suerte.
    const e = estadoTitulo("f1", serie(200, 200, { rounds: 10, done: 10 }));
    expect(e.campeon).toBe(null);
    expect(e.empateEnCabeza, "debe marcarse para resolverlo a mano").toBe(true);
  });

  it("empate con temporada en curso es simplemente «abierto»", () => {
    const e = estadoTitulo("f1", serie(200, 200, { rounds: 10, done: 5 }));
    expect(e.campeon).toBe(null);
    expect(e.empateEnCabeza).toBe(false);
  });
});

describe("resistencia: el título es de la tripulación", () => {
  const coches = (rounds, done, ...filas) => ({ rounds, done, drivers: filas.map(([pos, name, pts]) => ({ pos, name, pts })) });

  it("los del coche campeón ganan juntos, y el rival es el siguiente coche", () => {
    // WEC y GT World 2026 acababan sin campeón: el segundo de la tabla era su
    // compañero, empatado a puntos con él.
    const e = estadoTitulo("wec", coches(8, 8, [1, "Ana", 115], [1, "Bea", 115], [1, "Caro", 115], [2, "Dani", 98]));
    expect(e.campeon?.name).toBe("Ana / Bea / Caro");
    expect(e.ventaja).toBe(17);
    expect(e.empateEnCabeza).toBe(false);
  });

  it("dos coches empatados siguen sin campeón", () => {
    const e = estadoTitulo("wec", coches(8, 8, [1, "Ana", 115], [1, "Bea", 115], [2, "Caro", 115]));
    expect(e.campeon).toBe(null);
    expect(e.empateEnCabeza).toBe(true);
  });

  it("con un solo coche no hay con quién compararlo", () => {
    expect(estadoTitulo("wec", coches(8, 8, [1, "Ana", 115], [1, "Bea", 115])).campeon).toBe(null);
  });
});

describe("campeonatos que no se deciden por puntos", () => {
  it("NASCAR y sus series satélite nunca proclaman", () => {
    // Playoffs con eliminación: el campeón es el mejor de cuatro finalistas en
    // la última carrera, da igual la tabla. Leerla sería mentir.
    for (const k of ["nascar", "xfinity", "trucks"]) {
      const e = estadoTitulo(k, serie(5000, 100, { rounds: 36, done: 36 }));
      expect(e.aplica, `${k} no debe aplicar`).toBe(false);
      expect(e.campeon, `${k} no debe proclamar ni con la temporada acabada`).toBe(null);
      expect(e.motivo).toBe("playoffs");
    }
  });

  it("están declarados como tales", () => {
    expect(SIN_TITULO_POR_PUNTOS.has("nascar")).toBe(true);
    for (const k of SIN_TITULO_POR_PUNTOS) {
      expect(TOPE_POR_RONDA[k], `${k} no debería tener tope: no aplica`).toBeUndefined();
    }
  });
});

describe("datos incompletos: callar, no adivinar", () => {
  it("sin tope definido para la serie, no aplica", () => {
    const e = estadoTitulo("serie_inventada", serie(500, 1));
    expect(e.aplica).toBe(false);
    expect(e.motivo).toBe("sin-tope");
  });

  it("sin puntos publicados, no aplica", () => {
    // Pasa de verdad: en algunas series la fuente dio el orden pero no la
    // puntuación, y esas filas llevan pts: null.
    const e = estadoTitulo("f1", { rounds: 10, done: 10,
      drivers: [{ name: "A", pts: null }, { name: "B", pts: null }] });
    expect(e.aplica).toBe(false);
    expect(e.motivo).toBe("sin-puntos");
  });

  it("con un solo piloto con puntos, tampoco", () => {
    const e = estadoTitulo("f1", { rounds: 10, done: 10,
      drivers: [{ name: "A", pts: 100 }, { name: "B", pts: null }] });
    expect(e.aplica).toBe(false);
  });

  it("sin datos de serie, no revienta", () => {
    expect(estadoTitulo("f1", null).aplica).toBe(false);
    expect(estadoTitulo("f1", {}).aplica).toBe(false);
  });

  it("no se fía del orden de la tabla: ordena por puntos", () => {
    // Si la fuente trae las filas desordenadas, el líder es el de más puntos,
    // no el primero del array.
    const e = estadoTitulo("f1", { rounds: 10, done: 10,
      drivers: [{ name: "B", pts: 100 }, { name: "A", pts: 300 }] });
    expect(e.campeon?.name).toBe("A");
  });
});

describe("los topes son cotas superiores, no repartos típicos", () => {
  it("cada serie con tope lo tiene por encima de su puntuación de victoria", () => {
    for (const [k, tope] of Object.entries(TOPE_POR_RONDA)) {
      const d = STANDINGS_DATA[k];
      if (!d?.scoring?.rows?.length) continue;
      const victoria = Math.max(...d.scoring.rows.map(r => r.pts || 0));
      expect(tope, `${k}: el tope (${tope}) debe cubrir al menos una victoria (${victoria})`)
        .toBeGreaterThanOrEqual(victoria);
    }
  });

  it("toda serie real tiene tope o está declarada sin título por puntos", () => {
    // Si entra una serie nueva y nadie le pone tope, este test lo dice en vez
    // de que la función calle en silencio para siempre.
    const huerfanas = Object.keys(STANDINGS_DATA)
      .filter(k => !TOPE_POR_RONDA[k] && !SIN_TITULO_POR_PUNTOS.has(k));
    expect(huerfanas, `series sin tope ni declaración: ${huerfanas}`).toEqual([]);
  });
});

describe("contra los datos reales", () => {
  it("ninguna serie abierta proclama campeón", () => {
    const falsos = [];
    for (const [k, d] of Object.entries(STANDINGS_DATA)) {
      const e = estadoTitulo(k, d);
      if (e.campeon && !e.temporadaAcabada && e.ventaja <= e.enJuego) falsos.push(k);
    }
    expect(falsos, `proclaman sin ser matemático: ${falsos}`).toEqual([]);
  });

  it("la Fórmula E, con la temporada cerrada, sí tiene campeón", () => {
    const e = estadoTitulo("formula_e", STANDINGS_DATA.formula_e);
    expect(e.temporadaAcabada).toBe(true);
    expect(e.campeon).toBeTruthy();
  });

  it("un equipo puntúa con varios coches: no se le corona con el tope de un piloto", () => {
    // Dos rondas por correr: 66 puntos para un piloto, pero un equipo de F1 suma
    // más de 100. Con 80 de ventaja, el título de equipos sigue abierto.
    const datos = {
      rounds: 10, done: 8,
      drivers: [{ pos: 1, name: "A", pts: 300 }, { pos: 2, name: "B", pts: 220 }],
      teams: [{ pos: 1, name: "Rojo", pts: 300 }, { pos: 2, name: "Azul", pts: 220 }],
    };
    expect(estadoTitulo("f1", datos).campeon?.name).toBe("A");
    expect(estadoTituloEquipos("f1", datos).campeon).toBeNull();
  });

  it("con la temporada acabada, el de equipos también se decide", () => {
    const datos = {
      rounds: 10, done: 10,
      drivers: [{ pos: 1, name: "A", pts: 300 }, { pos: 2, name: "B", pts: 220 }],
      teams: [{ pos: 1, name: "Rojo", pts: 300 }, { pos: 2, name: "Azul", pts: 220 }],
    };
    expect(estadoTituloEquipos("f1", datos).campeon?.name).toBe("Rojo");
  });

  it("también calcula el título de equipos", () => {
    const e = estadoTituloEquipos("f1", STANDINGS_DATA.f1);
    expect(e.aplica).toBe(true);
    // El de equipos se decide por separado del de pilotos.
    expect(typeof e.ventaja).toBe("number");
  });
});
