// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · proponer-standings — de «la fuente dice otra cosa» a un cambio
//
//  El comprobador detecta; esto convierte lo detectado en una propuesta que una
//  persona pueda revisar en un PR. No publica nada: escribe
//  src/data/standings.auto.js, y ese fichero solo llega a la app cuando alguien
//  aprueba el diff.
//
//  POR QUÉ HAY BLOQUEOS Y NO SOLO AVISOS. Una propuesta con 40 tablas no se
//  revisa fila a fila, así que lo que pueda delatar una mala lectura no puede
//  depender de que alguien lo vea: la tabla simplemente no se propone.
//
//  Un bloqueo depende de si la tabla ya se cargó desde la fuente alguna vez. En
//  la primera carga, que un piloto «pierda» puntos suele significar que el dato
//  manual estaba mal, y justo eso hay que corregir. A partir de ahí, unos puntos
//  que bajan son sospechosos: casi siempre, una mala lectura.
// ════════════════════════════════════════════════════════════════════════════
import { banderaDe, clave, claveDeFila, FILAS_NO_EQUIPO, normalizaEquipo, UNIDAD_CARRERAS } from "./standings-fuentes.js";
import { estadoTitulo } from "../src/data/titulo.js";

/**
 * Filas que se proponen: la fuente manda el orden; lo nuestro aporta lo que ella
 * no trae.
 *
 * GT World e IMSA publican por tripulación y nuestras tablas van por piloto, así
 * que una fila «A / B» se abre en dos. Asian LMS da una fila a cada piloto y
 * comparte el puesto: el lector los deja en `companeros`. Si un piloto corrió en
 * dos tripulaciones, se queda en la mejor. Super GT, en cambio, guarda la pareja
 * y se respeta.
 */
export function filasDe(tipo, lectura, nuestras) {
  if (tipo === "teams") {
    return lectura.filas
      .filter((f) => !FILAS_NO_EQUIPO.has(f.nombre.trim().toLowerCase()))
      .map((f) => ({ ...f, nombre: normalizaEquipo(f.nombre) }));
  }
  if (tipo !== "drivers") return lectura.filas;
  const porCoche = lectura.filas.map(({ companeros = [], ...f }) => ({
    ...f, nombre: [f.nombre, ...companeros.map((c) => c.nombre)].join(" / "),
    ...(companeros.length ? { paises: [...(f.paises || [f.pais]), ...companeros.map((c) => c.pais)] } : {}),
  }));
  if (nuestras.some((n) => n.name?.includes(" / "))) return porCoche;

  const vistos = new Set();
  return porCoche.flatMap((f, coche) => f.nombre.split(" / ").flatMap((nombre, i) => {
    if (vistos.has(clave(nombre))) return [];
    vistos.add(clave(nombre));
    return [{ ...f, coche_: coche, nombre, pais: f.paises?.[i] ?? f.pais }];
  }));
}

/**
 * Puesto de cada piloto: el que imprime la fuente, porque la tripulación de un
 * coche lo comparte (WEC: 1, 1, 1, 2, 2…). Numerarlos por fila dejaba 2.º y 3.º
 * a dos de los tres campeones. Si los impresos no van en orden (una tabla por
 * clases, una errata), se numeran los coches, no los pilotos. Por clases, el
 * puesto impreso es el de cada clase: dos 6.º con los mismos puntos no van en
 * el mismo coche.
 */
function puestosDe(tipo, fuente, porClases) {
  if (tipo !== "drivers") return fuente.map((_, i) => i + 1);
  const enOrden = !porClases && fuente[0]?.pos === 1 && fuente.every((f, i) => i === 0 || f.pos > fuente[i - 1].pos
    || (f.pos === fuente[i - 1].pos && f.pts === fuente[i - 1].pts));
  if (enOrden) return fuente.map((f) => f.pos);
  let puesto = 0;
  return fuente.map((f, i) => {
    const a = fuente[i - 1];
    const mismoCoche = a && ((f.coche_ != null && a.coche_ === f.coche_) || (!porClases && f.pos === a.pos && f.pts === a.pts && f.equipo === a.equipo));
    return mismoCoche ? puesto : ++puesto;
  });
}

/** Saltos en los puestos impresos: del 3 al 6, falta alguna fila sin leer (y no
 *  es que el 3.º esté empatado). Se cuentan filas de la fuente, no pilotos. */
function saltosDePuesto(filas) {
  return filas.flatMap((f, i) => (i > 0 && f.pos > filas[i - 1].pos + 1 && f.pos !== i + 1
    ? [`del ${filas[i - 1].pos} al ${f.pos}`] : []));
}

const ultimaPalabra = (s) => clave((s || "").trim().split(/\s+/).at(-1));

/**
 * ¿Podrían ser la misma persona? «Nico Varrone» y «Nicolás Varrone», «"Juju"» y
 * «Juju Noda». Con el apellido solo no basta: al entrar los compañeros de coche
 * en la tabla, Laurens Vanthoor se quedaría con la fila de Dries.
 */
function pareceElMismo(a, b) {
  const [x, y] = [clave(a), clave(b)];
  if (ultimaPalabra(a) === ultimaPalabra(b) && x[0] === y[0]) return true;
  return Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x));
}

/**
 * Empareja cada fila de la fuente con la nuestra.
 *
 * Primero por nombre exacto y, para los pilotos que queden, por parecido, solo
 * si hay un único candidato: mejor dar a alguien por nuevo que atribuirle la
 * ficha de su hermano. Así, una grafía distinta no borra su equipo y su bandera.
 *
 * @returns {{parejas:Map, sueltas:Array}}
 */
function emparejar(tipo, fuente, previas, usaDorsal) {
  const libres = new Map(previas.map((n) => [claveDeFila(n.name || n.team, n.no, usaDorsal), n]));
  const parejas = new Map();
  for (const f of fuente) {
    const k = claveDeFila(f.nombre, f.dorsal, usaDorsal);
    if (libres.has(k)) { parejas.set(f, libres.get(k)); libres.delete(k); }
  }
  if (tipo === "drivers") {
    for (const f of fuente) {
      if (parejas.has(f)) continue;
      const candidatos = [...libres].filter(([, n]) => pareceElMismo(n.name, f.nombre));
      if (candidatos.length !== 1) continue;
      parejas.set(f, candidatos[0][1]);
      libres.delete(candidatos[0][0]);
    }
  }
  return { parejas, sueltas: [...libres.values()] };
}

/**
 * Una tabla propuesta.
 *
 * @param {object} args
 * @param {"drivers"|"teams"|"cars"} args.tipo
 * @param {Array} args.nuestras      la tabla actual
 * @param {{filas:Array}} args.lectura  lo leído de la fuente
 * @param {boolean} [args.primeraCarga] si esta serie nunca se cargó de la fuente
 * @param {boolean} [args.sustituye]    nuestra tabla mide otra cosa: no se empareja
 * @param {boolean} [args.principal]    es la tabla que define la serie (pilotos o coches)
 * @param {Object<string,Array>} [args.tripulaciones]  pilotos por dorsal
 * @param {{pilotos:number,equipos:number}|null} [args.descuadre]
 * @param {Object<string,string>} [args.equipos]  clave del piloto → equipo inscrito
 * @param {string} [args.equipoUnico]  en una academia, el mismo equipo para todos
 * @param {boolean} [args.porClases]  la tabla va clase a clase: se ordena por puntos
 * @param {number} [args.minFilas]   menos filas que esto bloquean (por defecto 3, 2 en equipos)
 * @returns {{filas:Array, avisos:string[], bloqueos:string[]}}
 */
export function proponerTabla({ tipo, nuestras, lectura, primeraCarga = false, sustituye = false, principal = false, tripulaciones = {}, descuadre = null, equipos = {}, equipoUnico = "", porClases = false, fueraDeOrden = [], puntosQueBajan = "", minFilas = tipo === "teams" ? 2 : 3 }) {
  const avisos = [];
  const bloqueos = [];
  const previas = sustituye ? [] : nuestras;
  const fuente = filasDe(tipo, lectura, previas);
  // Con una errata anotada (`fueraDeOrden`), la fila va donde la ponen sus
  // puntos: el resto conserva el orden de la fuente (sort es estable).
  const conErrata = fuente.filter((f) => fueraDeOrden.includes(f.nombre)).map((f) => f.nombre);
  if (porClases || conErrata.length) fuente.sort((a, b) => b.pts - a.pts);
  for (const n of conErrata) avisos.push(`${n}: errata conocida de la fuente, colocado por sus puntos`);

  // Dos filas son legítimas en equipos: Moto3 e IndyCar tienen dos fabricantes.
  // Una fuente puede declarar menos (`minFilas`): Hypercar en Asian LMS 2026–27
  // son dos coches.
  if (fuente.length < minFilas) bloqueos.push(`la fuente solo trae ${fuente.length} filas`);
  // Sin los primeros, el campeón sería otro: la tabla no se ha leído entera.
  if (fuente[0]?.pos > 1) bloqueos.push(`la primera fila que se puede leer es la del puesto ${fuente[0].pos}`);
  if (tipo === "drivers" && !porClases && !conErrata.length) {
    const saltos = saltosDePuesto(lectura.filas);
    if (saltos.length) avisos.push(`puestos sin leer: ${saltos.slice(0, 5).join(", ")}`);
  }
  if (fuente.length < previas.length / 2) bloqueos.push(`la fuente trae ${fuente.length} filas y nosotros ${previas.length}`);
  if (descuadre) bloqueos.push(`la suma no cuadra: pilotos ${descuadre.pilotos}, equipos ${descuadre.equipos}`);

  // Dos filas con el mismo nombre solo son legítimas si un dorsal las separa.
  const veces = new Map();
  for (const f of fuente) veces.set(clave(f.nombre), (veces.get(clave(f.nombre)) || 0) + 1);
  const hayRepetidos = [...veces.values()].some((n) => n > 1);
  if (hayRepetidos && !fuente.every((f) => f.dorsal)) {
    bloqueos.push(`hay nombres repetidos sin dorsal: ${[...veces].filter(([, n]) => n > 1).map(([k]) => k).slice(0, 4).join(", ")}`);
  }

  const usaDorsal = hayRepetidos || previas.some((n) => n.no);
  const { parejas, sueltas } = emparejar(tipo, fuente, previas, usaDorsal);

  // Que casi todos pierdan puntos a la vez no es una corrección: es que la
  // fuente va por detrás. MotoAmerica publicaba 3 rondas de las 6 que teníamos,
  // y aceptarlo habría borrado medio campeonato incluso en la primera carga.
  const comparables = [...parejas].filter(([, n]) => typeof n.pts === "number");
  const pierden = comparables.filter(([f, n]) => f.pts < n.pts).length;
  if (principal && !puntosQueBajan && comparables.length >= 3 && pierden * 2 >= comparables.length) {
    bloqueos.push(`la fuente parece ir por detrás: ${pierden} de ${comparables.length} pierden puntos`);
  }

  let anterior = Infinity;
  const puestos = puestosDe(tipo, fuente, porClases);
  const filas = fuente.map((f, i) => {
    const pos = puestos[i];
    const viejo = parejas.get(f);

    if (f.pts > anterior) bloqueos.push(`puntos fuera de orden en ${f.nombre}`);
    anterior = f.pts;

    if (viejo && typeof viejo.pts === "number" && f.pts < viejo.pts) {
      const texto = `${f.nombre} baja de ${viejo.pts} a ${f.pts}`;
      // `puntosQueBajan`: el formato los rehace (Supercars: la Finals Series
      // recoloca a los eliminados). Se avisa, no se bloquea.
      (primeraCarga || puntosQueBajan ? avisos : bloqueos).push(puntosQueBajan ? `${texto} (${puntosQueBajan})` : texto);
    }

    // `prev` es la posición de la jornada anterior: sin cambios, se conserva.
    const sinCambios = viejo && viejo.pos === pos && viejo.pts === f.pts;
    const comun = { pos, prev: sinCambios ? viejo.prev : viejo?.pos ?? pos, pts: f.pts, wins: f.wins ?? viejo?.wins ?? 0 };
    // 🏳️ es el relleno de los datos manuales: la de la fuente siempre es mejor.
    const propia = viejo?.flag && viejo.flag !== "🏳️" ? viejo.flag : "";
    const bandera = propia || banderaDe(f.pais) || viejo?.flag;
    if (tipo !== "cars" && !bandera) avisos.push(`${f.nombre}: sin bandera`);

    if (tipo === "cars") {
      const pilotos = tripulaciones[f.dorsal];
      if (!pilotos?.length) avisos.push(`#${f.dorsal} ${f.nombre}: sin tripulación`);
      return {
        ...viejo, ...comun, no: f.dorsal, team: f.nombre, car: f.coche || viejo?.car, flag: bandera || "🏁",
        drivers: pilotos?.length ? pilotos : (viejo?.drivers || []),
        podiums: f.podiums ?? viejo?.podiums ?? 0,
      };
    }
    if (tipo === "teams") {
      const repetido = veces.get(clave(f.nombre)) > 1;
      return {
        ...viejo, ...comun, name: viejo?.name || (repetido ? `${f.nombre} #${f.dorsal}` : f.nombre),
        flag: bandera || "🏁", ...(repetido ? { no: f.dorsal } : {}),
      };
    }
    // «—» es el relleno de los datos manuales: no cuenta como equipo conocido.
    const propio = viejo?.team && viejo.team !== "—" ? viejo.team : "";
    const equipo = f.equipo || propio || equipos[clave(f.nombre)] || equipoUnico;
    if (!viejo && !equipo) avisos.push(`${f.nombre}: entra sin equipo`);
    return {
      ...viejo, ...comun, name: viejo?.name || f.nombre, team: equipo, flag: bandera || "🏁",
      podiums: f.podiums ?? viejo?.podiums ?? 0,
    };
  });

  if (sueltas.length) avisos.push(`desaparecen: ${sueltas.map((n) => n.name || n.team).slice(0, 10).join(", ")}`);
  return { filas, avisos, bloqueos };
}

/**
 * Rondas disputadas y totales, en la unidad de la serie.
 *
 * `done` alimenta el cálculo del campeón, que multiplica lo que queda por un
 * tope. Para esas series se cuentan carreras: si el tope es por fin de semana,
 * se sobrestima lo que falta y el título se proclama tarde, que es el error
 * aceptable. Confundirlo al revés lo proclamaría antes de tiempo.
 */
export function rondasDe(serie, rondas) {
  if (!rondas) return null;
  const porCarrera = UNIDAD_CARRERAS.has(serie);
  const total = porCarrera ? rondas.carreras : rondas.eventos;
  const hechas = porCarrera ? rondas.carrerasJugadas : rondas.eventosJugados;
  return total > 0 ? { done: hechas, rounds: total } : null;
}

// ── Curva de evolución ──────────────────────────────────────────────────────
//  Solo existe para las cuatro series donde la parrilla permite reconstruir los
//  puntos. La regla sigue siendo la de CHAMPIONSHIP_HISTORY: si el acumulado no
//  da exactamente el total oficial, no se publica curva.
const MOTO = [25, 20, 16, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const ESCALAS = {
  f1:     { carrera: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], sprint: [8, 7, 6, 5, 4, 3, 2, 1] },
  motogp: { carrera: MOTO, sprint: [12, 9, 7, 6, 5, 4, 3, 2, 1] },
  moto2:  { carrera: MOTO, sprint: [] },
  moto3:  { carrera: MOTO, sprint: [] },
};

/**
 * Puntos de una celda: carrera y, si la hubo, sprint («1 5 P F», «Ret 2», «C 4»,
 * «16†»). El sprint puede ir detrás de la marca de pole: «Ret P 1».
 */
function puntosDeCelda(texto, escala, factor = 1) {
  const [carrera, ...resto] = (texto || "").trim().split(/\s+/);
  const sprint = resto.find((t) => /^\d+$/.test(t));
  const deCarrera = (escala.carrera[parseInt(carrera, 10) - 1] || 0) * factor;
  return deCarrera + (sprint ? escala.sprint[Number(sprint) - 1] || 0 : 0);
}

/**
 * Acumulados de cada fila, o null si alguno no da el total oficial.
 *
 * Una carrera acortada reparte la mitad de puntos, y la parrilla no lo dice. Si
 * no cuadra, se prueba a media escala cada carrera: solo se acepta si con UNA
 * sola columna cuadran todos los pilotos a la vez, cosa que no pasa por azar.
 */
function acumulados(filas, jugadas, escala) {
  const curva = (reducida) => filas.map((f) => {
    let total = 0;
    return jugadas.map((c) => (total += puntosDeCelda(f.resultados[c.i], escala, c.i === reducida ? 0.5 : 1)));
  });
  const cuadra = (lineas) => lineas.every((l, n) => l.at(-1) === filas[n].pts);
  for (const reducida of [null, ...jugadas.map((c) => c.i)]) {
    const lineas = curva(reducida);
    if (cuadra(lineas)) return lineas;
  }
  return null;
}

/**
 * Reconstruye la curva de los seis primeros.
 * @returns {object|null} null si algún acumulado no cuadra con el total oficial
 */
export function curvaDe(serie, lectura, filasFinales, curvaPrevia) {
  const escala = ESCALAS[serie];
  const { columnas } = lectura.rondas || {};
  if (!escala || !columnas?.length) return null;

  const jugadas = columnas.map((c, i) => ({ ...c, i })).filter((c) => c.jugada);
  const lineas = acumulados(lectura.filas.slice(0, 6), jugadas, escala);
  if (!lineas) return null;

  const topDrivers = lineas.map((pts, n) => {
    const nombre = filasFinales[n].name.split(" ").at(-1);
    return { ...curvaPrevia?.topDrivers.find((d) => d.name === nombre), name: nombre, pts };
  });
  return { fuente: curvaPrevia?.fuente, rounds: jugadas.map((c) => c.nombre), topDrivers };
}

// ── Resultados carrera a carrera ────────────────────────────────────────────
//  Solo en las cuatro series que los usan. Para las rondas que no estaban a mano
//  hace falta su nombre: la parrilla solo da la abreviatura.
const RONDAS = {
  ITA: ["Italia", "🇮🇹"], ESP: ["España", "🇪🇸"], AZE: ["Azerbaiyán", "🇦🇿"], BHR: ["Baréin", "🇧🇭"],
  SIN: ["Singapur", "🇸🇬"], USA: ["Estados Unidos", "🇺🇸"], MXC: ["México", "🇲🇽"], SAP: ["São Paulo", "🇧🇷"],
  LVG: ["Las Vegas", "🇺🇸"], QAT: ["Catar", "🇶🇦"], ABU: ["Abu Dabi", "🇦🇪"], ARA: ["Aragón", "🇪🇸"],
  RSM: ["San Marino", "🇸🇲"], AUT: ["Austria", "🇦🇹"], JPN: ["Japón", "🇯🇵"], INA: ["Indonesia", "🇮🇩"],
  AUS: ["Australia", "🇦🇺"], MAL: ["Malasia", "🇲🇾"], POR: ["Portugal", "🇵🇹"], VAL: ["Valencia", "🇪🇸"],
};
const DNF = 99;

/**
 * Posición de una celda: número, 99 si abandonó o null si no llegó a correr.
 * «C» es carrera cancelada, y WD o DNS, que no tomó la salida: nada de eso es
 * un abandono, y contarlo así le restaría puntos en el Fantasy.
 */
export function posicionDeCelda(texto) {
  const celda = (texto || "").trim();
  if (!celda || /^(C|WD|DNS|DNQ|DNA|DNP)\b/i.test(celda)) return null;
  const n = parseInt(celda, 10);
  return n > 0 ? n : DNF;
}

/**
 * Lo que la celda dice además de la carrera: «1 5 P F» es ganar, quinto en la
 * sprint, pole y vuelta rápida. Si la celda trae el detalle («Race: 3; Sprint:
 * 7»), la sprint sale de ahí: es lo que no se puede confundir.
 * @returns {{sprint:number|null, pole:boolean, vuelta:boolean}}
 */
export function extrasDeCelda(texto) {
  const t = texto || "";
  const detalle = t.match(/Sprint:\s*([^;\s]+)/);
  const marcas = t.replace(/Race:.*$/s, "").trim().split(/\s+/).slice(1);
  const numero = marcas.find((m) => /^\d+$/.test(m));
  return {
    sprint: detalle ? posicionDeCelda(detalle[1]) : numero ? Number(numero) : null,
    pole: marcas.includes("P"),
    vuelta: marcas.includes("F"),
  };
}

/**
 * @returns {{rounds:Array, drivers:Object<string,Array<number|null>>,
 *   sprint?:Object<string,Array<number|null>>, pole?:Object<string,number[]>, vuelta?:Object<string,number[]>}|null}
 *   sprint, pole y vuelta, por piloto y ronda, solo si la parrilla los marca
 */
export function resultadosDe(serie, lectura, filasFinales, codigoDe, previos) {
  const { columnas } = lectura.rondas || {};
  if (!ESCALAS[serie] || !columnas?.length) return null;

  const jugadas = columnas.map((c, i) => ({ ...c, i })).filter((c) => c.jugada);
  const hubosSprint = (c) => lectura.filas.some((f) => /^\S+(\s+[PF])*\s+\d/.test(f.resultados[c.i] || ""));
  const rounds = jugadas.map((c) => {
    const previa = previos?.rounds.find((r) => r.key === c.nombre);
    if (previa) return previa;
    const [gp, flag] = RONDAS[c.nombre] || [c.titulo || c.nombre, "🏁"];
    return { key: c.nombre, gp, flag, ...(serie === "f1" && hubosSprint(c) ? { sprint: true } : {}) };
  });
  const drivers = {}, sprint = {}, pole = {}, vuelta = {};
  lectura.filas.forEach((f, n) => {
    const code = codigoDe(filasFinales[n].name);
    drivers[code] = jugadas.map((c) => posicionDeCelda(f.resultados[c.i]));
    const extras = jugadas.map((c) => extrasDeCelda(f.resultados[c.i]));
    sprint[code] = extras.map((e) => e.sprint);
    pole[code] = extras.map((e) => (e.pole ? 1 : 0));
    vuelta[code] = extras.map((e) => (e.vuelta ? 1 : 0));
  });
  const alguno = (m) => Object.values(m).some((l) => l.some(Boolean));
  return {
    rounds, drivers,
    ...(alguno(sprint) ? { sprint } : {}), ...(alguno(pole) ? { pole } : {}), ...(alguno(vuelta) ? { vuelta } : {}),
  };
}

/**
 * La propuesta de una serie completa.
 *
 * Rondas y puntos van juntos: si la tabla principal no se puede proponer, no se
 * toca nada de la serie, porque unos puntos nuevos con un `done` viejo —o al
 * revés— darían un cálculo del título que no corresponde a ninguna jornada.
 *
 * @returns {{entrada:object|null, avisos:string[], bloqueos:string[]}}
 */
export function proponerSerie({ serie, datos, tablas, previa, curvaPrevia, hoy, resultadosPrevios, codigoDe = (n) => n, nuevaTemporada = false }) {
  const principal = tablas.find((t) => t.fuente.tabla !== "teams");
  const avisos = [];
  const bloqueos = [];
  // Temporada nueva: lo que teníamos es de la anterior. Que los puntos bajen
  // o que la fuente vaya «por detrás» es lo esperado, no una mala lectura.
  const primeraCarga = !previa || nuevaTemporada;
  if (nuevaTemporada) { previa = null; curvaPrevia = null; resultadosPrevios = null; }
  const rondas = rondasDe(serie, principal?.lectura.rondas);

  if (!rondas) return { entrada: null, avisos, bloqueos: ["no se pueden leer las rondas"] };
  if (rondas.done < 1 || rondas.done > rondas.rounds) bloqueos.push(`rondas imposibles: ${rondas.done}/${rondas.rounds}`);
  // La comparación solo vale en la misma unidad: al cambiar de eventos a
  // carreras, el número no es comparable.
  const mismaUnidad = !nuevaTemporada && (!primeraCarga || rondas.rounds === datos.rounds);
  if (mismaUnidad && rondas.done < datos.done) bloqueos.push(`la fuente va por detrás: ronda ${rondas.done} y nosotros ${datos.done}`);

  const iguales = tablas.every((t) => t.iguales) && rondas.done === datos.done && rondas.rounds === datos.rounds;
  if (iguales && !bloqueos.length) {
    if (rondas.done !== rondas.rounds || previa?.cerrada) return { entrada: null, avisos, bloqueos };
    return { entrada: { ...previa, actualizado: previa?.actualizado || hoy, done: rondas.done, rounds: rondas.rounds, cerrada: true }, avisos, bloqueos };
  }

  const propuesta = {};
  for (const t of tablas) {
    const tipo = t.fuente.tabla;
    const r = proponerTabla({
      // Temporada nueva: nuestras tablas son las de la anterior y no se comparan.
      tipo, nuestras: nuevaTemporada ? [] : t.nuestras, lectura: t.lectura, primeraCarga, sustituye: t.fuente.sustituye,
      principal: t === principal, tripulaciones: t.tripulaciones, descuadre: t.descuadre, equipos: t.equipos,
      equipoUnico: t.fuente.equipoUnico, porClases: t.fuente.porClases,
      fueraDeOrden: t.fuente.fueraDeOrden || [], puntosQueBajan: t.fuente.puntosQueBajan || "",
      ...(t.fuente.minFilas ? { minFilas: t.fuente.minFilas } : {}),
    });
    avisos.push(...r.avisos.map((x) => `${tipo}: ${x}`));
    if (r.bloqueos.length) {
      const motivos = r.bloqueos.map((x) => `${tipo}: ${x}`);
      if (t === principal) bloqueos.push(...motivos);
      else avisos.push(...motivos.map((x) => `no se propone ${x}`));
      // Lo ya revisado se conserva, con su etiqueta: sin esto, la tabla volvería
      // a la manual, que puede medir otra cosa.
      if (previa?.[tipo]) propuesta[tipo] = previa[tipo];
      if (tipo === "teams" && previa?.teamLabel) propuesta.teamLabel = previa.teamLabel;
      continue;
    }
    propuesta[tipo] = r.filas;
    if (tipo === "teams" && t.fuente.sustituye) propuesta.teamLabel = "Equipos";
  }
  if (bloqueos.length) return { entrada: null, avisos, bloqueos };

  if (principal.fuente.sinEquipos) propuesta.teams = [];

  // En ELMS el campeonato de equipos ES la tabla por coche. Lo que guardábamos
  // aparte era un agregado sin equivalente oficial.
  if (propuesta.cars) {
    propuesta.teams = propuesta.cars.map(({ pos, prev, no, team, flag, color, pts, wins }) => (
      { pos, prev, name: `${team} #${no}`, flag, ...(color ? { color } : {}), pts, wins }));
  }

  const entrada = {
    actualizado: hoy, done: rondas.done, rounds: rondas.rounds,
    last: rondas.done === datos.done ? datos.last : principal.lectura.rondas.ultima || `Ronda ${rondas.done}`,
    ...(rondas.done === rondas.rounds ? { cerrada: true } : {}),
    ...propuesta,
  };

  if (curvaPrevia && propuesta.drivers) {
    entrada.curva = curvaDe(serie, principal.lectura, propuesta.drivers, curvaPrevia);
    // La parrilla y los totales de la misma tabla no dicen lo mismo: una de las
    // dos cosas va atrasada. Pasó en Moto3: Wikipedia ya listaba Malasia pero sus
    // totales no la sumaban, y Quiles salía con 351 en vez de los 376 oficiales.
    if (!entrada.curva) {
      bloqueos.push("los totales no cuadran con la parrilla: la fuente está a medio actualizar");
      return { entrada: null, avisos, bloqueos };
    }
    const resultados = resultadosDe(serie, principal.lectura, propuesta.drivers, codigoDe, resultadosPrevios);
    if (resultados) entrada.resultados = resultados;
  }

  // Sin cambios reales, ni siquiera la fecha: si no, cada semana habría un PR.
  if (previa) {
    const sinFecha = ({ actualizado: _a, ...resto }) => JSON.stringify(resto);
    if (sinFecha(entrada) === sinFecha(previa)) return { entrada: null, avisos, bloqueos };
  }
  return { entrada, avisos, bloqueos };
}

/** Quién quedaría proclamado con estos datos: lo primero que debe mirar quien revisa. */
function resumenTitulo(serie, datos) {
  const est = estadoTitulo(serie, datos);
  if (est.campeon) return `🏆 **${est.campeon.name || est.campeon.team}**`;
  const lider = est.lider;
  return lider ? `líder: ${lider.name || lider.team} (${lider.pts ?? "—"})` : "—";
}

/** Resumen en Markdown para el cuerpo del PR. */
export function informeDePropuesta({ propuestas, bloqueadas, datosDe }) {
  const lineas = ["## Propuesta de clasificaciones", ""];
  const con = Object.entries(propuestas);
  if (con.length) {
    lineas.push("| Serie | Rondas | Título |", "|---|---|---|");
    for (const [serie, e] of con) {
      const antes = datosDe(serie);
      lineas.push(`| ${serie} | ${antes.done}/${antes.rounds} → ${e.done}/${e.rounds} | ${resumenTitulo(serie, { ...antes, ...e })} |`);
    }
    lineas.push("");
  }
  if (bloqueadas.length) {
    lineas.push("## Bloqueadas (no se proponen)", "");
    for (const b of bloqueadas) lineas.push(`- **${b.serie}**: ${b.bloqueos.join("; ")}`);
    lineas.push("");
  }
  const avisos = con.filter(([, e]) => e.avisos?.length);
  if (avisos.length) {
    lineas.push("## Avisos para quien revisa", "");
    for (const [serie, e] of avisos) lineas.push(`- **${serie}**: ${e.avisos.slice(0, 12).join("; ")}${e.avisos.length > 12 ? ` … y ${e.avisos.length - 12} más` : ""}`);
    lineas.push("");
  }
  return lineas.join("\n");
}

/** Texto de src/data/standings.auto.js: una fila por línea, para que el diff se lea. */
export function ficheroAuto(auto) {
  const valor = (k, v) => (Array.isArray(v)
    ? `    ${k}: [\n${v.map((x) => `      ${JSON.stringify(x)},`).join("\n")}\n    ],`
    : `    ${k}: ${JSON.stringify(v)},`);
  const series = Object.entries(auto).map(([serie, e]) =>
    `  ${serie}: {\n${Object.entries(e).map(([k, v]) => valor(k, v)).join("\n")}\n  },`);
  return `// GENERADO por scripts/comprobar-standings.mjs --proponer. No editar a mano:
// se revisa en el PR y se corrige en la fuente o en el lector.
export const AUTO = {
${series.join("\n")}
};
`;
}
