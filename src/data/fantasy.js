// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/fantasy.js — motor del Fantasy de F1
//
//  Plantilla con tramos de precio, presupuesto cerrado, capitán y puntuación
//  derivada de resultados reales, jugado por JORNADAS: cada Gran Premio tiene
//  un cierre y lo que cuenta en él es la alineación que había entonces.
//
//  POR QUÉ JORNADAS: la versión anterior puntuaba la alineación de hoy sobre
//  toda la temporada. Un equipo hecho en noviembre se llevaba los puntos de
//  marzo, y en una liga bastaba con fichar a toro pasado a los que ya habían
//  ganado. Ahora una alineación solo puntúa en los Grandes Premios cuyo cierre
//  es posterior a cuando se guardó.
//
//  FUENTES DE DATOS — nada aquí está inventado:
//   · Pilotos, equipos y puntos     → STANDINGS_DATA.f1 (standings.js)
//   · Código de 3 letras del piloto → SEARCH_DATA (searchData.js)
//   · Resultados carrera a carrera  → RACE_RESULTS_2026.F1 (raceResults.js)
//   · Grandes Premios por disputar  → UPCOMING_RACES (calendar.js)
//   · Quién corre el siguiente      → data/inscritos.js
//
//  PRECIOS: no son un dato real. Se recalculan en cada jornada con los puntos
//  Fantasy que cada piloto ha hecho hasta entonces (ver preciosPorJornada) y
//  se mueven como mucho FANTASY_PRECIOS.pasoMax de una jornada a otra.
//
//  TEMPORADAS: se juega la temporada de la próxima carrera de F1 que aún no ha
//  cerrado (temporadaF1). Cuando cierra la última de 2026, el juego pasa solo
//  a 2027 con el calendario de calendario.auto.js. Mientras la nueva no tenga
//  resultados, los precios salen de cómo rindió cada uno en la anterior: la
//  clasificación final de una es la semilla de la siguiente.
//
//  LIMITACIÓN CONOCIDA: raceResults.js guarda la posición final, pero no la
//  parrilla de salida ni la clasificación. Las reglas que dependen de eso
//  quedan en REGLAS_INACTIVAS y NO puntúan. No se estiman.
// ════════════════════════════════════════════════════════════════════════════
import { STANDINGS_DATA } from "./standings.js";
import { SEARCH_DATA } from "./searchData.js";
import { RACE_RESULTS_2026 } from "./raceResults.js";
import { UPCOMING_RACES } from "./calendar.js";
import { filtroDeInscritos } from "./inscritos.js";
import { cierreDe, domingoDe } from "./weekendFantasy.js";
import { codigoPiloto, codigoEscuderia } from "./codigosFantasy.js";
import { plantillaDeTemporada } from "./parrillas.js";
import { claveNombre, codigoDeFila } from "./nombres.js";

// ── Reglas de plantilla ─────────────────────────────────────────────────────
// Los topes de tramo dejan opciones en cada tramo con los precios de la
// jornada, y el presupuesto se agota antes de poder alinear a los dos mejores
// pilotos junto al mejor constructor. Ese es el punto de tensión que se busca.
export const FANTASY_RULES = {
  presupuesto: 100,
  maxPorEscuderia: 2,
  // Cambios de una jornada a la siguiente: estos son gratis, cada uno de más
  // cuesta puntos. No se acumulan de una jornada a otra.
  cambiosGratis: 2,
  penalizacionCambio: -10,
  plazas: [
    { id:"P1", tipo:"driver",      max:null, etiqueta:"libre" },
    { id:"P2", tipo:"driver",      max:null, etiqueta:"libre" },
    { id:"P3", tipo:"driver",      max:14,   etiqueta:"media parrilla" },
    { id:"P4", tipo:"driver",      max:14,   etiqueta:"media parrilla" },
    { id:"P5", tipo:"driver",      max:7,    etiqueta:"cantera" },
    { id:"E1", tipo:"constructor", max:null, etiqueta:"libre" },
    { id:"E2", tipo:"constructor", max:12,   etiqueta:"presupuesto" },
  ],
};

export const PLAZAS_PILOTO = FANTASY_RULES.plazas.filter(p => p.tipo === "driver").map(p => p.id);
export const PLAZAS_ESCUDERIA = FANTASY_RULES.plazas.filter(p => p.tipo === "constructor").map(p => p.id);
const PLAZAS = FANTASY_RULES.plazas.map(p => p.id);

// ── Baremo ──────────────────────────────────────────────────────────────────
export const FANTASY_SCORING = {
  posicion: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], // P1…P10
  clasificado: 2,
  abandono: -12,
  capitan: 2,
  // La escudería hereda una fracción de los puntos de posición de sus pilotos:
  // correlación parcial deliberada, para que elegir escudería no sea repetir
  // la elección de piloto.
  factorEscuderia: 0.6,
  ambosPuntuan: 12,
  doblePodio: 20,
  abandonoEscuderia: -10,
  // Del fin de semana, más allá de la carrera: salen de la misma parrilla de
  // Wikipedia que las posiciones («1 5 P F»: ganó, 5º en la sprint, pole y
  // vuelta rápida). La sprint queda comprobada, porque sus puntos van dentro
  // del total oficial que se cuadra.
  sprint: [8, 7, 6, 5, 4, 3, 2, 1],                // S1…S8
  pole: 10,
  vueltaRapida: 5,
};

// Reglas de la especificación que aún no puntúan por falta de datos de origen.
// Se muestran en la interfaz para que quede claro qué falta, no para adornar.
export const REGLAS_INACTIVAS = [
  { regla:"Puestos ganados / perdidos", falta:"parrilla de salida" },
  { regla:"Progreso en Q (Q1→Q3)",      falta:"clasificación completa" },
  { regla:"Sanciones y descalificación",falta:"parte de comisarios" },
];

// ── Precios ─────────────────────────────────────────────────────────────────
//  precio = base + rango × fuerza, con fuerza entre 0 y 1: la mitad es la media
//  de puntos Fantasy de la temporada y la otra mitad la de las últimas
//  `ventanaForma` carreras, ambas relativas al mejor. Entre una jornada y la
//  siguiente el precio se mueve como mucho `pasoMax`, para que fichar barato a
//  quien acaba de ganar no sea gratis y el mercado tenga memoria.
//
//  La primera jornada no tiene carreras previas. Su precio sale de las
//  `rondasSemilla` primeras: es la única concesión al resultado conocido y no
//  afecta al juego, porque esa jornada ya está cerrada para todo el mundo. La
//  temporada que viene la semilla será la clasificación final de esta.
export const FANTASY_PRECIOS = {
  piloto:    { base: 4, rango: 22 },
  escuderia: { base: 6, rango: 18 },
  pasoMax: 0.6,
  ventanaForma: 3,
  rondasSemilla: 3,
};

const DNF = 99;
const redondea = (n) => Math.round(n * 10) / 10;

/** Resultados de F1 de cada temporada. La que aún no tiene, ninguno. */
export const RESULTADOS_F1 = { 2026: RACE_RESULTS_2026.F1 };
const SIN_RESULTADOS = { rounds: [], drivers: {} };
const anioDe = (ts) => new Date(ts).getUTCFullYear();

/**
 * La temporada que se juega: la de la próxima carrera de F1 que aún no ha
 * cerrado. Con todas cerradas, la de la última.
 */
export function temporadaF1(ahora = Date.now(), calendario = UPCOMING_RACES) {
  const f1 = calendario.filter(e => e.series === "F1").sort((a, b) => a.ts - b.ts);
  const proxima = f1.find(e => cierreDe([e.ts]) > ahora);
  return proxima ? anioDe(proxima.ts) : f1.length ? anioDe(f1.at(-1).ts) : 2026;
}
const sinTildes = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const media = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

// ── Jornadas ────────────────────────────────────────────────────────────────
// El calendario dice «EEUU» y «Brasil»; los resultados, «Estados Unidos» y
// «São Paulo» (el nombre oficial del GP de Brasil). También dice «Qatar», y la
// Wikipedia en español a veces «Catar». Y «Abu Dhabi» del calendario es
// «Abu Dabi» en los resultados.
const nombreDeEvento = (n) => sinTildes(n).replace(/\beeuu\b/, "estados unidos")
  .replace(/\bbrasil\b/, "brasil sao paulo").replace(/\bqatar\b/, "qatar catar")
  .replace(/\babu dhabi\b/, "abu dhabi abu dabi");

/**
 * Grandes Premios de la temporada, los disputados y los que faltan, cada uno
 * con su cierre. `resultado` es el índice en RACE_RESULTS (null si aún no hay).
 * Un GP ya corrido sin resultados cargados queda cerrado y pendiente.
 */
export function jornadasF1({ anio = 2026, resultados = RESULTADOS_F1[anio] || SIN_RESULTADOS, calendario = UPCOMING_RACES,
  total = anio === 2026 ? STANDINGS_DATA.f1?.rounds : null } = {}) {
  // Solo las carreras de esa temporada: el «Australia» de 2026 no puede
  // casar con el de 2027.
  const eventos = calendario.filter(e => e.series === "F1" && anioDe(e.ts) === anio).sort((a, b) => a.ts - b.ts);
  const casa = (gp) => eventos.findIndex(e => nombreDeEvento(e.name).includes(sinTildes(gp)));

  const jornadas = resultados.rounds.map((r, i) => {
    const ev = eventos[casa(r.gp)];
    // Sin fecha conocida se da por cerrada desde siempre: es una carrera de
    // antes del calendario que guardamos y nadie pudo alinear para ella.
    return { ronda: i + 1, key: r.key, gp: r.gp, flag: r.flag, resultado: i, cierre: ev ? cierreDe([ev.ts]) : 0, finde: ev ? isoDia(domingoDe(ev.ts)) : null };
  });

  const ultima = resultados.rounds.length ? casa(resultados.rounds.at(-1).gp) : -1;
  const pendientes = ultima >= 0 ? eventos.slice(ultima + 1) : eventos.filter(e => e.ts > Date.now());
  for (const ev of pendientes) {
    if (total && jornadas.length >= total) break;
    jornadas.push({
      ronda: jornadas.length + 1, key: ev.key, gp: ev.name.replace(/^GP\s+/, "").replace(/\s*\(.*\)$/, ""),
      flag: "🏁", resultado: null, cierre: cierreDe([ev.ts]), finde: isoDia(domingoDe(ev.ts)),
    });
  }
  return jornadas;
}

/** Fecha AAAA-MM-DD: identifica el fin de semana, aquí y en la base de datos. */
const isoDia = (ts) => new Date(ts).toISOString().slice(0, 10);

/** Índice de la jornada en la que se puede alinear ahora, o -1 si ya no queda ninguna. */
export const jornadaAbierta = (jornadas, ahora = Date.now()) => jornadas.findIndex(j => j.cierre > ahora);

// ── Puntuación ──────────────────────────────────────────────────────────────
const puntosPorPosicion = (pos) =>
  pos === DNF || pos == null ? 0 : (FANTASY_SCORING.posicion[pos - 1] ?? 0);

/** Puntos de un activo en una ronda de resultados (índice), con desglose. */
export function scoreAsset(asset, ronda, assets) {
  const detalle = [];
  let total = 0;
  const add = (concepto, pts) => { if (pts) { detalle.push({ concepto, pts }); total += pts; } };

  if (asset.tipo === "driver") {
    const pos = asset.posiciones[ronda];
    if (pos == null) return { total: 0, detalle, ausente: true };
    if (pos === DNF) {
      add("Abandono", FANTASY_SCORING.abandono);
    } else {
      add(`Posición ${pos}º`, puntosPorPosicion(pos));
      add("Clasificado", FANTASY_SCORING.clasificado);
    }
    const sprint = asset.sprints?.[ronda];
    if (sprint && sprint !== DNF) add(`Sprint ${sprint}º`, FANTASY_SCORING.sprint[sprint - 1] || 0);
    if (asset.poles?.[ronda]) add("Pole", FANTASY_SCORING.pole);
    if (asset.vueltas?.[ronda]) add("Vuelta rápida", FANTASY_SCORING.vueltaRapida);
    return { total: redondea(total), detalle };
  }

  // Escudería: se apoya en las posiciones de sus dos pilotos.
  const suyos = asset.pilotos.map(id => assets.porId.get(id)).filter(Boolean);
  const posiciones = suyos.map(d => d.posiciones[ronda]).filter(p => p != null);
  if (!posiciones.length) return { total: 0, detalle, ausente: true };

  const puntosSprint = (d) => { const s = d.sprints?.[ronda]; return s && s !== DNF ? FANTASY_SCORING.sprint[s - 1] || 0 : 0; };
  const base = posiciones.reduce((s, p) => s + puntosPorPosicion(p), 0) + suyos.reduce((s, d) => s + puntosSprint(d), 0);
  add("Puntos de sus pilotos", redondea(base * FANTASY_SCORING.factorEscuderia));

  const terminados = posiciones.filter(p => p !== DNF);
  if (terminados.length === 2 && terminados.every(p => p <= 10)) add("Ambos puntúan", FANTASY_SCORING.ambosPuntuan);
  if (terminados.length === 2 && terminados.every(p => p <= 3)) add("Doble podio", FANTASY_SCORING.doblePodio);
  const abandonos = posiciones.filter(p => p === DNF).length;
  if (abandonos) add(`${abandonos} abandono${abandonos > 1 ? "s" : ""}`, FANTASY_SCORING.abandonoEscuderia * abandonos);

  return { total: redondea(total), detalle };
}

/**
 * Precio de cada activo en cada jornada.
 * @param {Array<{puntos:(number|null)[]}>} pool  puntos Fantasy por ronda de resultados (null = no corrió)
 * @param {Array<{resultado:number|null}>} jornadas
 * @param {number} [previas]  rondas de la temporada anterior al principio de
 *   cada `puntos`: con ellas se fija el precio antes de la primera carrera
 * @returns {number[][]} pool[i] → precio en cada jornada
 */
export function preciosPorJornada(pool, jornadas, { base, rango }, previas = 0) {
  const { pasoMax, ventanaForma, rondasSemilla } = FANTASY_PRECIOS;
  const fuerzas = (hasta) => {
    const temporada = [], forma = [];
    for (const a of pool) {
      const corridas = a.puntos.slice(0, hasta).filter(p => p != null);
      temporada.push(Math.max(0, media(corridas)));
      forma.push(Math.max(0, media(corridas.slice(-ventanaForma))));
    }
    const maxT = Math.max(...temporada, 0), maxF = Math.max(...forma, 0);
    return pool.map((_, i) => 0.5 * (maxT ? temporada[i] / maxT : 0) + 0.5 * (maxF ? forma[i] / maxF : 0));
  };

  const precios = pool.map(() => []);
  let disputadas = previas;
  jornadas.forEach((j, n) => {
    // Lo que se sabía al cerrar esta jornada: las carreras anteriores con
    // resultado. La primera de la temporada, sin ninguna: la anterior entera
    // o, sin anterior, las primeras rondas.
    const hasta = n === 0 ? (previas || rondasSemilla) : disputadas;
    const f = fuerzas(hasta);
    pool.forEach((_, i) => {
      const objetivo = base + rango * f[i];
      const previo = precios[i][n - 1];
      const p = previo == null ? objetivo : Math.min(previo + pasoMax, Math.max(previo - pasoMax, objetivo));
      precios[i].push(redondea(Math.max(base, p)));
    });
    if (j.resultado != null) disputadas = previas + j.resultado + 1;
  });
  return precios;
}

// ── Construcción del catálogo de activos ────────────────────────────────────
let _cache = null;

/**
 * Catálogo de activos seleccionables, derivado de los datos reales de la app.
 * Un piloto sin código de 3 letras conocido se descarta: sin él no se le puede
 * casar con sus resultados, y es preferible que no aparezca a que aparezca sin
 * puntuar nunca.
 *
 * `precio` es el de la jornada abierta (o el de la última, si la temporada
 * terminó) y `precios` el de cada jornada. `corre` dice si está inscrito en la
 * próxima: quien no corre no se puede fichar.
 */
export function buildFantasyAssets(ahora = Date.now()) {
  if (!_cache) _cache = crearAssets(ahora);
  return _cache;
}

/** Lo mismo sin caché: para probar otro momento (por ejemplo, la pretemporada). */
export function crearAssets(ahora = Date.now()) {

  const f1 = STANDINGS_DATA.f1;
  const anio = temporadaF1(ahora);
  const resultados = RESULTADOS_F1[anio] || SIN_RESULTADOS;
  // Sin resultados aún de esta temporada, los de la anterior fijan los precios.
  const previos = resultados.rounds.length ? null : RESULTADOS_F1[anio - 1] || null;
  const rondas = resultados.rounds;
  const jornadas = jornadasF1({ anio, resultados });
  const abierta = jornadaAbierta(jornadas, ahora);
  const actual = abierta >= 0 ? abierta : jornadas.length - 1;
  // La temporada siguiente, con su parrilla publicada, se juega con ella: entra
  // el novato, sale quien deja la F1. Sin ella, con la tabla en curso.
  const plantilla = plantillaDeTemporada("f1", f1, anio);
  const siguiente = plantilla.siguiente;
  const corre = siguiente ? null : filtroDeInscritos("f1");

  const codigoPorNombre = new Map(
    SEARCH_DATA
      .filter(e => e.type === "piloto" && e.cat === "F1" && e.code)
      .map(e => [claveNombre(e.name), e.code])
  );
  const colorPorEquipo = new Map(plantilla.teams.map(t => [t.name, t.color]));

  const drivers = plantilla.drivers
    .map(d => {
      // Un novato aún no tiene código de F1: el generado lo distingue de los
      // escritos a mano hasta que se le ponga el suyo.
      const code = codigoPorNombre.get(claveNombre(d.name)) || (siguiente ? codigoDeFila("f1", d.name) : null);
      const posiciones = code ? resultados.drivers[code] : null;
      const anteriores = code ? previos?.drivers[code] : null;
      // En la temporada en curso, sin resultados no se le puede puntuar. En la
      // siguiente, la parrilla ya dice que corre: sale sin historial.
      if (!code || !(siguiente || posiciones || anteriores)) return null;
      return {
        id: code, tipo: "driver", nombre: d.name, equipo: d.team, bandera: d.flag, codigo: codigoPiloto(d.name),
        color: colorPorEquipo.get(d.team) || "var(--c-textMuted)",
        puntosReales: siguiente ? 0 : d.pts, posiciones: posiciones || [], posicionesPrevias: anteriores || [],
        sprints: resultados.sprint?.[code] || [], poles: resultados.pole?.[code] || [], vueltas: resultados.vuelta?.[code] || [],
        sprintsPrevios: previos?.sprint?.[code] || [], polesPrevios: previos?.pole?.[code] || [], vueltasPrevias: previos?.vuelta?.[code] || [],
        corre: corre ? corre(d.name) : true,
      };
    })
    .filter(Boolean);

  const pilotosPorEquipo = new Map();
  for (const d of drivers) {
    if (!pilotosPorEquipo.has(d.equipo)) pilotosPorEquipo.set(d.equipo, []);
    pilotosPorEquipo.get(d.equipo).push(d);
  }

  const constructors = plantilla.teams
    .map(t => ({
      id: `T_${t.name}`, tipo: "constructor", nombre: t.name, equipo: t.name, bandera: t.flag, codigo: codigoEscuderia("f1", t.name),
      color: t.color || "var(--c-textMuted)", puntosReales: siguiente ? 0 : t.pts, corre: true,
      pilotos: (pilotosPorEquipo.get(t.name) || []).map(d => d.id),
    }))
    .filter(t => t.pilotos.length > 0);

  const porId = new Map([...drivers, ...constructors].map(a => [a.id, a]));
  const assets = { anio, drivers, constructors, rondas, jornadas, abierta, porId };

  // Lo que hizo cada uno la temporada anterior, para los precios de salida.
  const nPrevias = previos?.rounds.length || 0;
  const sombra = { porId: new Map([...porId].map(([id, a]) => [id, { ...a, posiciones: a.posicionesPrevias || [],
    sprints: a.sprintsPrevios || [], poles: a.polesPrevios || [], vueltas: a.vueltasPrevias || [] }])) };
  for (const a of [...drivers, ...constructors]) {
    a.puntosPrevios = Array.from({ length: nPrevias }, (_, i) => {
      const s = scoreAsset(sombra.porId.get(a.id), i, sombra);
      return s.ausente ? null : s.total;
    });
  }

  // Puntos Fantasy de cada ronda, que alimentan los precios y la forma.
  for (const a of [...drivers, ...constructors]) {
    a.puntos = rondas.map((_, i) => {
      const s = scoreAsset(a, i, assets);
      return s.ausente ? null : s.total;
    });
    const corridas = a.puntos.filter(p => p != null);
    a.puntosTemporada = redondea(corridas.reduce((s, p) => s + p, 0));
    // En pretemporada, la forma es la del final de la anterior.
    const conPrevias = [...a.puntosPrevios, ...a.puntos].filter(p => p != null);
    a.forma = redondea(media(conPrevias.slice(-FANTASY_PRECIOS.ventanaForma)));
  }
  for (const [pool, escala] of [[drivers, FANTASY_PRECIOS.piloto], [constructors, FANTASY_PRECIOS.escuderia]]) {
    const conPrevias = pool.map(a => ({ puntos: [...a.puntosPrevios, ...a.puntos] }));
    const precios = preciosPorJornada(conPrevias, jornadas, escala, nPrevias);
    pool.forEach((a, i) => {
      a.precios = precios[i];
      a.precio = a.precios[actual] ?? escala.base;
      a.precioAnterior = a.precios[actual - 1] ?? a.precio;
    });
  }
  return assets;
}

// ── Validación ──────────────────────────────────────────────────────────────
/**
 * @param {number} [jornada]  índice de la jornada cuyos precios se aplican;
 *                            sin él, los de la jornada abierta
 */
export function validateLineup(lineup, assets, jornada) {
  const precioDe = (a) => (jornada != null ? a.precios?.[jornada] : null) ?? a.precio;
  const errores = [];
  let gastado = 0;
  const porEquipo = new Map();

  for (const plaza of FANTASY_RULES.plazas) {
    const id = lineup[plaza.id];
    if (!id) { errores.push({ plaza: plaza.id, msg: "vacía" }); continue; }
    const a = assets.porId.get(id);
    if (!a) { errores.push({ plaza: plaza.id, msg: "activo desconocido" }); continue; }
    if (a.tipo !== plaza.tipo) { errores.push({ plaza: plaza.id, msg: "tipo incorrecto" }); continue; }
    if (plaza.max != null && precioDe(a) > plaza.max) {
      errores.push({ plaza: plaza.id, msg: `supera el tope de ${plaza.max} cr` });
    }
    gastado = redondea(gastado + precioDe(a));
    if (a.tipo === "driver") porEquipo.set(a.equipo, (porEquipo.get(a.equipo) || 0) + 1);
  }

  const ids = PLAZAS.map(p => lineup[p]).filter(Boolean);
  if (new Set(ids).size !== ids.length) errores.push({ plaza: null, msg: "hay un activo repetido" });

  for (const [equipo, n] of porEquipo) {
    if (n > FANTASY_RULES.maxPorEscuderia) {
      errores.push({ plaza: null, msg: `más de ${FANTASY_RULES.maxPorEscuderia} pilotos de ${equipo}` });
    }
  }

  if (gastado > FANTASY_RULES.presupuesto) {
    errores.push({ plaza: null, msg: `presupuesto excedido en ${redondea(gastado - FANTASY_RULES.presupuesto)} cr` });
  }

  const pilotos = PLAZAS_PILOTO.map(p => lineup[p]).filter(Boolean);
  if (pilotos.length === PLAZAS_PILOTO.length && !pilotos.includes(lineup.capitan)) {
    errores.push({ plaza: null, msg: "falta elegir capitán" });
  }

  return {
    ok: errores.length === 0,
    errores,
    gastado,
    restante: redondea(FANTASY_RULES.presupuesto - gastado),
  };
}

/** Plazas donde encaja un activo dado (para el selector). */
export function plazasValidasPara(asset) {
  return FANTASY_RULES.plazas
    .filter(p => p.tipo === asset.tipo && (p.max == null || asset.precio <= p.max))
    .map(p => p.id);
}

// ── Historial de alineaciones ───────────────────────────────────────────────
//  Lo que se guarda es una lista de alineaciones con la hora a la que se
//  guardaron: [{ desde, lineup, valida }]. En cada jornada cuenta la última
//  válida guardada antes de su cierre. Así cambiar el equipo hoy no toca lo
//  que ya se jugó, y no hace falta que la app esté abierta al cerrar.

/**
 * Vuelve a validar cada entrada con los precios de la jornada en la que se
 * guardó. Para los rivales de una liga no vale la marca «valida» que trae el
 * historial: la escribe su propio dispositivo y se puede falsificar.
 */
export function revalidarHistorial(historial, assets) {
  return (historial || []).map(e => {
    const jornada = assets.jornadas.findIndex(j => j.cierre > e.desde);
    return { ...e, valida: jornada >= 0 && validateLineup(e.lineup, assets, jornada).ok };
  });
}

/** Alineación con la que se juega una jornada, o null si no había ninguna. */
export function alineacionEnJornada(historial, jornada) {
  let elegida = null;
  for (const e of historial || []) {
    if (e.valida && e.desde < jornada.cierre && (!elegida || e.desde >= elegida.desde)) elegida = e;
  }
  return elegida?.lineup || null;
}

/** Cierre de la última jornada ya cerrada (-Infinity si aún no se cerró ninguna). */
function ultimoCierre(jornadas, ahora) {
  let c = -Infinity;
  for (const j of jornadas) if (j.cierre <= ahora && j.cierre > c) c = j.cierre;
  return c;
}

/**
 * Apunta una alineación en el historial. Dentro de una misma jornada abierta
 * no se acumula una entrada por cada clic: se queda la última y, si esa no es
 * válida, también la última válida, que es la que jugaría si nadie la arregla.
 */
export function anotarAlineacion(historial, lineup, valida, ahora, jornadas) {
  const corte = ultimoCierre(jornadas, ahora);
  const antes = (historial || []).filter(e => e.desde <= corte);
  const nueva = { desde: ahora, lineup: { ...lineup }, valida };
  if (valida) return [...antes, nueva];
  const ultimaValida = (historial || []).filter(e => e.desde > corte && e.valida).at(-1);
  return [...antes, ...(ultimaValida ? [ultimaValida] : []), nueva];
}

const idsDe = (lineup) => PLAZAS.map(p => lineup?.[p]).filter(Boolean);

// ── Ida y vuelta con el servidor ────────────────────────────────────────────
//  En la base de datos una alineación es una fila por fin de semana con los
//  códigos de sus pilotos y escuderías (vista alineacion_detalle). Aquí, una
//  entrada del historial con sus plazas.

/** Lo que se manda a guardar_alineacion(), o null si no hay nada que mandar. */
export function alineacionParaServidor(lineup, assets) {
  const pilotos = PLAZAS_PILOTO.map(p => assets.porId.get(lineup[p])?.codigo);
  const escuderias = PLAZAS_ESCUDERIA.map(p => assets.porId.get(lineup[p])?.codigo);
  const capitan = assets.porId.get(lineup.capitan)?.codigo;
  if ([...pilotos, ...escuderias, capitan].some(c => !c)) return null;
  return { pilotos, escuderias, capitan };
}

/**
 * Plazas a partir de los códigos. El servidor no guarda en qué plaza iba cada
 * uno: se reparten de más caro a más barato, que es el único orden que cumple
 * los topes de tramo si la alineación los cumplía.
 */
export function lineupDesdeCodigos({ pilotos = [], escuderias = [], capitan }, assets) {
  const porCodigo = new Map([...assets.drivers, ...assets.constructors].map(a => [a.codigo, a]));
  const ordena = (codigos) => codigos.map(c => porCodigo.get(c)).filter(Boolean).sort((a, b) => b.precio - a.precio);
  const lineup = Object.fromEntries([...PLAZAS.map(p => [p, null]), ["capitan", null]]);
  ordena(pilotos).forEach((a, i) => { lineup[PLAZAS_PILOTO[i]] = a.id; });
  ordena(escuderias).forEach((a, i) => { lineup[PLAZAS_ESCUDERIA[i]] = a.id; });
  lineup.capitan = porCodigo.get(capitan)?.id ?? null;
  return lineup;
}

/**
 * Historial a partir de las filas del servidor. Cada fila es la alineación de
 * una jornada concreta, así que se fecha justo después del cierre anterior:
 * cuenta en su jornada y en las siguientes, hasta que haya otra.
 */
export function historialDesdeServidor(filas, assets) {
  const historial = [];
  for (const f of filas || []) {
    const j = assets.jornadas.findIndex(x => x.finde === String(f.fecha_domingo).slice(0, 10));
    if (j < 0) continue;
    const anterior = j > 0 ? assets.jornadas[j - 1].cierre : 0;
    historial.push({ desde: anterior + 1, lineup: lineupDesdeCodigos(f, assets), valida: true });
  }
  return historial.sort((a, b) => a.desde - b.desde);
}

/**
 * Junta lo que había en el dispositivo con lo del servidor. En cada jornada
 * que el servidor conoce manda él: es la versión con la hora buena. Lo local
 * de jornadas que el servidor no tiene se conserva (cambios sin subir aún).
 */
export function mezclarHistorial(local, remoto, assets) {
  const jornadaDe = (e) => assets.jornadas.findIndex(j => j.cierre > e.desde);
  const conocidas = new Set(remoto.map(jornadaDe));
  return [...(local || []).filter(e => !conocidas.has(jornadaDe(e))), ...remoto].sort((a, b) => a.desde - b.desde);
}

/** Activos que entran en `nueva` respecto a `anterior`. El capitán no cuenta. */
export function contarCambios(anterior, nueva) {
  if (!anterior) return 0;
  const antes = new Set(idsDe(anterior));
  return idsDe(nueva).filter(id => !antes.has(id)).length;
}

// El «|| 0» evita un −0 (0 × −10), que se pintaría como «-0».
const penalizacion = (cambios) =>
  Math.max(0, cambios - FANTASY_RULES.cambiosGratis) * FANTASY_RULES.penalizacionCambio || 0;

/**
 * Cambios que lleva el borrador frente al equipo con el que se jugó la última
 * jornada cerrada, y lo que costarán si se queda así.
 */
export function cambiosPendientes(historial, borrador, assets, ahora = Date.now()) {
  const cerradas = assets.jornadas.filter(j => j.cierre <= ahora);
  const anterior = cerradas.length ? alineacionEnJornada(historial, cerradas.at(-1)) : null;
  const cambios = contarCambios(anterior, borrador);
  return { cambios, gratis: FANTASY_RULES.cambiosGratis, coste: penalizacion(cambios), primera: !anterior };
}

/**
 * Puntuación de la temporada jugada: cada jornada con la alineación que tenía
 * al cerrar. Las jornadas sin alineación no cuentan; las cerradas sin
 * resultados todavía salen como pendientes.
 */
export function puntuarTemporada(historial, assets, ahora = Date.now()) {
  const porJornada = [];
  const porActivo = {};
  let anterior = null;

  for (const jornada of assets.jornadas) {
    if (jornada.cierre > ahora) break;
    const lineup = alineacionEnJornada(historial, jornada);
    if (!lineup) continue;
    const cambios = contarCambios(anterior, lineup);
    const coste = penalizacion(cambios);
    anterior = lineup;

    if (jornada.resultado == null) {
      porJornada.push({ jornada, lineup, pendiente: true, cambios, coste, activos: [], total: coste });
      continue;
    }
    const activos = idsDe(lineup).map(id => {
      const a = assets.porId.get(id);
      if (!a) return null;
      const s = scoreAsset(a, jornada.resultado, assets);
      const esCapitan = id === lineup.capitan;
      return { asset: a, ...s, esCapitan, total: esCapitan ? redondea(s.total * FANTASY_SCORING.capitan) : s.total };
    }).filter(Boolean);
    for (const a of activos) porActivo[a.asset.id] = redondea((porActivo[a.asset.id] || 0) + a.total);
    porJornada.push({
      jornada, lineup, cambios, coste, activos,
      total: redondea(activos.reduce((s, a) => s + a.total, 0) + coste),
    });
  }

  return {
    total: redondea(porJornada.reduce((s, j) => s + j.total, 0)),
    jugadas: porJornada.filter(j => !j.pendiente).length,
    porJornada,
    porActivo,
  };
}

// ── Equipo sugerido ─────────────────────────────────────────────────────────
//  El botón «Rellenar» antes montaba el equipo más barato, que puntuaba en
//  negativo. Ahora busca la mejor alineación por FORMA (media de las últimas
//  carreras) con los precios de la jornada abierta y solo entre quien corre:
//  usa lo que ya ha pasado, nunca los resultados que vienen.
let _sugerida = null;

export function sugerirAlineacion(assets) {
  if (_sugerida) return _sugerida;
  const valor = (a) => a.forma;
  const disponibles = (arr) => arr.filter(a => a.corre);
  const top = (arr, filtro, n) =>
    disponibles(arr).filter(filtro).sort((a, b) => (valor(b) / b.precio) - (valor(a) / a.precio) || valor(b) - valor(a)).slice(0, n);

  const libres  = top(assets.drivers, () => true, 9);
  const medios  = top(assets.drivers, d => d.precio <= 14, 9);
  const cantera = top(assets.drivers, d => d.precio <= 7, 7);
  const consL   = top(assets.constructors, () => true, 6);
  const consB   = top(assets.constructors, c => c.precio <= 12, 6);

  let mejor = null;
  const evalua = (sel) => {
    const ids = sel.map(a => a.id);
    if (new Set(ids).size !== ids.length) return;
    if (sel.reduce((s, a) => s + a.precio, 0) > FANTASY_RULES.presupuesto) return;
    const equipos = {};
    for (const a of sel) if (a.tipo === "driver") {
      equipos[a.equipo] = (equipos[a.equipo] || 0) + 1;
      if (equipos[a.equipo] > FANTASY_RULES.maxPorEscuderia) return;
    }
    const pilotos = sel.filter(a => a.tipo === "driver");
    const cap = pilotos.reduce((m, a) => (valor(a) > valor(m) ? a : m), pilotos[0]);
    const total = sel.reduce((s, a) => s + valor(a), 0) + valor(cap);
    if (!mejor || total > mejor.total) {
      mejor = { total, lineup: {
        P1: sel[0].id, P2: sel[1].id, P3: sel[2].id, P4: sel[3].id, P5: sel[4].id,
        E1: sel[5].id, E2: sel[6].id, capitan: cap.id,
      } };
    }
  };

  for (let a = 0; a < libres.length; a++)
  for (let b = a + 1; b < libres.length; b++)
  for (let c = 0; c < medios.length; c++)
  for (let d = c + 1; d < medios.length; d++)
  for (const e of cantera)
  for (const f of consL)
  for (const g of consB) {
    if (f.id === g.id) continue;
    evalua([libres[a], libres[b], medios[c], medios[d], e, f, g]);
  }

  _sugerida = mejor?.lineup || null;
  return _sugerida;
}
