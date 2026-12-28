// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · titulo — ¿está ya decidido el campeonato?
//
//  Proclamar un campeón equivocado es de los errores más caros que puede
//  cometer esta app: es el titular del año y lo ve todo el mundo. Así que este
//  módulo está construido para equivocarse SOLO por el lado seguro.
//
//  LA REGLA: se proclama campeón únicamente cuando la ventaja del líder es
//  MAYOR que todo lo que queda por repartir. Nunca «va a ganar seguro», nunca
//  «es prácticamente imposible». Matemático o nada.
//
//  ── Por qué los topes están inflados ───────────────────────────────────────
//  El dato que hacía falta —cuántos puntos caben en una ronda— no existía en
//  forma de número: vivía como prosa dentro de scoring.note y scoring.extras
//  («Puntuación de carrera × 2», «Pole position = 3 pts»). Convertirlo exige
//  conocer el formato de cada campeonato, y 28 formatos son 28 ocasiones de
//  equivocarse.
//
//  La salida es asimétrica: si el tope se queda CORTO, se proclama a alguien
//  antes de tiempo y podemos quedar en ridículo. Si se pasa de LARGO, solo se
//  tarda más en proclamar. Por eso cada valor es una COTA SUPERIOR generosa —
//  carreras por ronda al máximo, poles, vueltas rápidas y dobles incluidos—
//  y no el reparto exacto de un fin de semana normal.
//
//  Consecuencia asumida: en series con carrera de puntos dobles (IndyCar con
//  las 500 Millas, WEC con Le Mans) el título se proclamará bastante después
//  de estar decidido. Preferimos tarde que falso.
// ════════════════════════════════════════════════════════════════════════════

/**
 * Cota superior de puntos que un piloto puede sumar en UNA ronda pendiente.
 * No es el reparto de un fin de semana típico: es el techo.
 */
export const TOPE_POR_RONDA = {
  // Una carrera por ronda, con sprint
  f1:            33,   // 25 carrera + 8 sprint
  motogp:        37,   // 25 + 12 sprint
  moto2:         37,   // la tabla declara sprint; se respeta aunque sobre
  moto3:         37,
  f2:            38,   // 25 feature + 10 sprint + 2 pole + 1 vuelta rápida
  f3:            37,   // 25 + 10 + 2 pole
  formula_e:     29,   // 25 + 3 pole + 1 vuelta rápida

  // Varias carreras por ronda: el tope multiplica
  worldsbk:      65,   // Race 1 (25) + Superpole Race (12+3) + Race 2 (25)
  bsb:           84,   // tres carreras por ronda
  super_formula: 48,   // hasta dos carreras (20+3+1 cada una)
  f1_academy:    56,   // dos carreras de 25 + poles
  frec:          52,   // dos carreras de 25 + pole
  rookies_cup:   50,   // dos carreras de 25
  dtm:           56,   // dos carreras de 25 + pole de 3
  gtws:          54,
  porsche_cup:   52,
  motoamerica:   50,
  indynxt:      108,   // dos carreras de 50 + extras
  supergt:       21,   // una carrera de 20 + pole
  elms:          26,
  asian_lms:     26,

  // Escalas propias y carreras de puntuación doble
  indycar:      110,   // 50 + extras, y las 500 Millas puntúan ×2
  wec:           52,   // 25 + pole, y Le Mans puntúa ×2
  imsa:         355,   // escala de 350 + pole
  supercars:    495,   // escala de 150, hasta tres carreras por ronda
  wrc:           35,   // 25 del rally + 5 Super Sunday + 5 Power Stage
  mxgp:          60,   // dos mangas de 25 + 10 de la carrera clasificatoria
  btcc:          23,   // por carrera (las rondas cuentan carreras): 20 + pole + vuelta rápida + liderar

  // ── Subcampeonatos: las CLASES y los campeonatos nacionales ───────────────
  //  Faltaban los 23. No fallaba nada de forma visible: `estadoTitulo` devolvía
  //  «sin-tope» y la tabla se quedaba sin líder y sin campeón, en silencio. Así
  //  que casi la mitad de las 51 clasificaciones —WEC y ELMS por clases, las
  //  diez F4 nacionales, las ocho Carrera Cup— no decían nunca quién iba
  //  ganando. Un valor que falta no se ve; de ahí el test de cobertura.
  //
  //  Cada clase puntúa con la misma escala que su serie madre, así que heredan
  //  su tope. Siguen siendo cotas superiores generosas.
  wec_hypercar:  52,   // como wec
  wec_gt3:       52,
  elms_lmp2:     26,   // como elms
  elms_lmp3:     26,
  elms_gt3:      26,
  asian_hypercar: 26,  // como asian_lms; sus rondas son carreras
  asian_lmp2:    26,
  asian_gt3:     26,

  // F4 nacionales: 25 + pole (1) + vuelta rápida (1) = 27 por carrera, y el
  // formato habitual son tres carreras por fin de semana. 84 deja margen.
  f4_italy:     110,   // cuatro carreras por fin de semana
  f4_spain:      84,
  f4_france:     84,
  f4_gb:         84,
  f4_uae:        84,
  f4_usa:        84,
  f4_japan:      84,
  f4_brazil:     84,
  f4_australia:  84,

  // Carrera Cup nacionales: 25 + pole = 27 por carrera, dos por ronda.
  // Australia NO usa esta escala: puntúa sobre 150, como Supercars, y asumir
  // que todas las Carrera Cup puntuaban igual dejaba su tope en 54 cuando
  // ganar una sola carrera ya vale 150. Lo cazó el test de cotas: un tope
  // corto proclama campeones antes de tiempo, el único error que este modulo
  // no se puede permitir.
  porsche_germany:      54,
  porsche_france:       54,
  porsche_gb:           54,
  porsche_italy:        54,
  porsche_asia:         54,
  porsche_scandinavia:  54,
  porsche_northamerica: 81,   // algún fin de semana tiene tres carreras
  porsche_australia:   330,   // escala de 150 + pole de 10, dos carreras
};

/**
 * Campeonatos cuyo título NO se decide por la tabla de puntos.
 *
 * NASCAR y sus series satélite usan playoffs con eliminación: tras la ronda
 * 26 se clasifican 16 pilotos y el campeón es el mejor clasificado de los
 * cuatro finalistas en la última carrera, sin importar los puntos acumulados.
 * Leer la tabla y proclamar al primero sería sencillamente falso.
 *
 * Para estos, el campeón se sigue registrando a mano en CHAMPIONS_HISTORY.
 */
export const SIN_TITULO_POR_PUNTOS = new Set(["nascar", "xfinity", "trucks"]);

/**
 * Coches que puntúan a la vez por equipo.
 *
 * El tope de arriba es de UN piloto. Un equipo suma varios coches en la misma
 * ronda: en F1 son hasta 58 puntos en un domingo con tope de 33, y usar el mismo
 * tope proclamaba campeón de equipos antes de tiempo. Cuatro cubre las
 * escuderías más grandes de estas tablas; es una cota, como todo en este módulo.
 */
const COCHES_POR_EQUIPO = 4;

/** Valor devuelto cuando no se puede decir nada. */
const NO_APLICA = { aplica: false, campeon: null, ventaja: 0, enJuego: 0, rondasRestantes: 0 };

/**
 * Estado del título de una serie.
 *
 * @param {string} clave  clave de la serie (f1, motogp…)
 * @param {{rounds?:number, done?:number, drivers?:Array, teams?:Array}} datos
 * @param {{tabla?: "drivers"|"teams"}} [opciones]
 * @returns {{aplica:boolean, campeon:object|null, lider:object|null,
 *            ventaja:number, enJuego:number, rondasRestantes:number,
 *            temporadaAcabada?:boolean, motivo?:string}}
 */
export function estadoTitulo(clave, datos, { tabla = "drivers" } = {}) {
  if (!datos) return NO_APLICA;

  // Los playoffs se cortan ANTES que nada y no devuelven ni líder: en NASCAR,
  // ir primero en la tabla regular no es ir ganando el campeonato.
  if (SIN_TITULO_POR_PUNTOS.has(clave)) {
    return { ...NO_APLICA, motivo: "playoffs" };
  }

  // En resistencia la clasificación es POR COCHE, no por piloto: las clases de
  // ELMS traen `cars` y no `drivers`. Mirar solo `drivers` las dejaba en
  // «sin-tabla» y, por tanto, sin líder y sin campeón, teniendo los puntos
  // delante.
  const filas = tabla === "drivers" ? (datos.drivers || datos.cars) : datos[tabla];
  if (!Array.isArray(filas) || filas.length < 2) return { ...NO_APLICA, motivo: "sin-tabla" };

  // ── Quién va primero, que no es lo mismo que quién va a ganar ─────────────
  //  Esto NO necesita las matemáticas del título: la tabla viene ordenada por
  //  la fuente, así que el primero es el líder y punto. Separarlo importa
  //  porque hay campeonatos cuya fuente publica el orden pero no los puntos
  //  (F4 España, Carrera Cup Francia, Asian Le Mans...), y ahí antes no se
  //  decía nada en absoluto cuando sí se sabe perfectamente quién va delante.
  const liderPorOrden = filas.find(f => f.pos === 1) || filas[0];
  const SOLO_LIDER = { ...NO_APLICA, lider: liderPorOrden };

  const topeDePiloto = TOPE_POR_RONDA[clave];
  if (!topeDePiloto) return { ...SOLO_LIDER, motivo: "sin-tope" };
  const tope = tabla === "teams" ? topeDePiloto * COCHES_POR_EQUIPO : topeDePiloto;

  // Las filas pueden traer pts a null («la fuente publicó el orden pero no la
  // puntuación»). Sin puntos del líder o del segundo no hay nada que CALCULAR,
  // pero el líder sigue siendo el primero de la tabla.
  const conPuntos = filas.filter(f => typeof f.pts === "number");
  if (conPuntos.length < 2) return { ...SOLO_LIDER, motivo: "sin-puntos" };

  const orden = [...conPuntos].sort((a, b) => b.pts - a.pts);
  // En resistencia los pilotos de un coche comparten puesto y puntos: el rival
  // es el siguiente coche, y el título, si llega, es de la tripulación entera.
  const suyos = orden.filter((f) => f === orden[0] || (f.pos != null && f.pos === orden[0].pos));
  const segundo = orden[suyos.length];
  if (!segundo) return { ...SOLO_LIDER, motivo: "sin-puntos" };
  const lider = suyos.length > 1 ? { ...suyos[0], name: suyos.map((f) => f.name).join(" / ") } : suyos[0];
  const ventaja = lider.pts - segundo.pts;

  const rondas = Number(datos.rounds) || 0;
  const hechas = Number(datos.done) || 0;
  const rondasRestantes = Math.max(0, rondas - hechas);
  const enJuego = rondasRestantes * tope;

  const temporadaAcabada = rondasRestantes === 0 && rondas > 0;

  // Un empate a puntos NO es un campeón. Lo resuelve el desempate de cada
  // campeonato —casi siempre por número de victorias, luego segundos puestos—
  // y eso no lo modelamos. Con la temporada acabada y empate en cabeza, esto
  // devuelve «sin campeón» y lo marca: es un caso para meter a mano.
  const empatados = ventaja === 0;

  const campeon = !empatados && (temporadaAcabada || ventaja > enJuego) ? lider : null;

  return {
    aplica: true, campeon, lider, ventaja, enJuego, rondasRestantes, temporadaAcabada,
    // true = hay que resolverlo a mano, no es que esté abierto
    empateEnCabeza: empatados && temporadaAcabada,
  };
}

/**
 * Lo mismo para la tabla de equipos/marcas, que es la otra mitad de la
 * pregunta: un campeonato tiene dos títulos y se deciden por separado.
 */
export function estadoTituloEquipos(clave, datos) {
  return estadoTitulo(clave, datos, { tabla: "teams" });
}
