// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · resultados-por-carrera — posiciones carrera a carrera de las
//  series de turismos y GT (DTM, GT World Challenge Europe)
//
//  QUÉ HACE: lee de Wikipedia la parrilla de la clasificación de pilotos —una
//  columna por carrera— y escribe src/data/raceResults.gt.js con la posición de
//  cada piloto en cada carrera, en el mismo formato que raceResults.js.
//
//  POR QUÉ NO VA EN proponer-standings.js. Aquel lee una fila por piloto y una
//  columna por ronda, y estas dos series rompen las dos cosas:
//    · Dos carreras por fin de semana (DTM, rondas Sprint de GTWC): la parrilla
//      repite la abreviatura, «LAU LAU». Aquí cada columna es una carrera con su
//      propia clave, LAU1 y LAU2.
//    · En GTWC la fila es el COCHE: «Lucas Auer / Maro Engel» comparten puesto.
//      Cada piloto de la tripulación recibe la posición del coche.
//    · Un piloto que cambia de coche a mitad de año ocupa dos filas: la segunda
//      hereda la posición (rowspan) y trae el resto de sus carreras.
//    · En las 24 Horas de Spa puntúan las 6 h, las 12 h y la meta: tres
//      columnas, una sola carrera. La posición que vale es la de la meta.
//
//  LA COMPROBACIÓN. Antes de escribir nada se rehacen los puntos de cada fila
//  con el baremo de la serie (copiado de la sección «Scoring system» de la
//  misma página) más las bonificaciones que la parrilla marca —clasificación en
//  DTM, pole en GTWC— y se comparan con el total oficial. Si una fila no cuadra
//  y no es un descuadre ya explicado (DESCUADRES_CONOCIDOS), no se escribe: es
//  la misma regla que sigue raceResults.js para F1 y el Mundial de motos.
//
//  USO:
//    node scripts/resultados-por-carrera.mjs              descarga y escribe
//    node scripts/resultados-por-carrera.mjs --cat=F2,F3   solo esas categorías
//    node scripts/resultados-por-carrera.mjs --html=DIR   lee DIR/<serie>.html
//                                                         (sin red, para repetir)
//  Salida: 0 si todo cuadra y se escribió, 1 si no.
// ════════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { recortar, rejillaDeTabla, paginaRenderizada } from "./comprobar-standings.mjs";
import { posicionDeCelda } from "./proponer-standings.js";
import { claveNombre, codigoDeFila } from "../src/data/nombres.js";
import { TEMPORADA } from "../src/config/temporada.js";
import { paginaDelAnio, sinMarcas, temporadaDeInvierno } from "./standings-fuentes.js";

// ── Baremos (sección «Scoring system» de cada página) ───────────────────────
const DTM_CARRERA = [25, 20, 16, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const DTM_CLASIFICACION = [3, 2, 1];
const GT_SPRINT = [16.5, 12, 9.5, 7.5, 6, 4.5, 3, 2, 1, 0.5];
const GT_3H = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const GT_6H = [33, 24, 19, 15, 12, 9, 6, 4, 2, 1];
const GT_SPA_PARCIAL = [12, 9, 7, 6, 5, 4, 3, 2, 1, 0];
const GT_POLE = 1;
// Monoplazas FIA: carrera larga y sprint; pole de la larga y vuelta rápida
// dentro del top 10.
const TOP10 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const F2_SPRINT = [10, 8, 6, 5, 4, 3, 2, 1];
const F3_SPRINT = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const MOTO = [25, 20, 16, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const SBK_SUPERPOLE = [12, 9, 7, 6, 5, 4, 3, 2, 1];
const PORSCHE = [25, 20, 17, 14, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const SF_CARRERA = [20, 15, 11, 8, 6, 5, 4, 3, 2, 1];
const SF_CLASIFICACION = [3, 2, 1];
/** Pole («P») y vuelta rápida («F», solo si acaba en el top 10), en puntos. */
const poleYVuelta = (pole, vuelta, topVuelta = 10) => (marcas, puesto) =>
  (marcas.includes("P") ? pole : 0) + (marcas.includes("F") && puesto >= 1 && puesto <= topVuelta ? vuelta : 0);
const sinBonus = () => 0;

// WRC: del desglose «rally+Super Sunday+Power Stage», los dos últimos.
const desgloseWRC = (marcas) => {
  const d = marcas.find((m) => /^\d+\+\d+\+\d+$/.test(m));
  return d ? d.split("+").slice(1).reduce((s, x) => s + Number(x), 0) : 0;
};
// El rally reparte 17 al segundo, no 18.
const WRC_RALLY = [25, 17, 15, 12, 10, 8, 6, 4, 2, 1];
const MX_MANGA = [25, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const BTCC_CARRERA = [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const BTCC_CLASIFICACION = [10, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1];
const bonusBTCC = (conClasificacion) => (marcas) =>
  (marcas.includes("*") ? 1 : 0) + (marcas.includes("F") ? 1 : 0)
  + (conClasificacion ? BTCC_CLASIFICACION[Number(marcas.find((m) => /^\d+$/.test(m))) - 1] || 0 : 0);
// WEC: por duración, y un punto a la pole de cada clase.
const WEC_6H = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const WEC_24H = [50, 36, 30, 24, 20, 16, 12, 8, 4, 2];
// Rondas sin punto de pole, por temporada. Fuji 2026: «Qualifying was
// cancelled due to adverse weather conditions and the grid was established
// based on the best times across all three practice sessions» (artículo de
// la carrera); la parrilla marca igual la pole de quien salió primero.
export const WEC_SIN_POLE = { 2026: ["FUJ"] };
const puntosWEC = (ronda) => ({
  escala: ronda === "LMS" ? WEC_24H : WEC_6H,
  bonus: WEC_SIN_POLE[TEMPORADA]?.includes(ronda) ? sinBonus : poleYVuelta(1, 0),
});
// IndyCar: puntos por puesto real (del 25º en adelante, 5), no por orden entre
// los de la tabla. Más: liderar una vuelta («L») 1, liderar más vueltas («*»)
// 2 y la pole (negrita) 1, salvo en la Indy 500, donde la clasificación da
// 12 al primero y 1 al duodécimo: es el número pegado a la «L» («7 1L *»).
const INDYCAR = [50, 40, 35, 32, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, ...Array(9).fill(5)];
const INDY500_CLASIFICACION = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const bonusIndyCar = (ronda) => (marcas) => {
  const lidero = marcas.some((m) => /^\d*L$/.test(m)) ? 1 : 0;
  const masVueltas = marcas.includes("*") ? 2 : 0;
  if (ronda !== "INDY") return lidero + masVueltas + (marcas.includes("P") ? 1 : 0);
  const clasif = Number(marcas.map((m) => m.match(/^(\d+)L?$/)?.[1]).find(Boolean));
  return lidero + masVueltas + (INDY500_CLASIFICACION[clasif - 1] || 0);
};

/**
 * Carreras que repartieron otro baremo, por temporada (la ronda y su tipo se
 * repiten de un año a otro). Cada una con su motivo, citado de la página.
 */
export const CARRERAS_REDUCIDAS = {
  2026: {
    // «As more than 25% but less than 50% of the scheduled race distance was
    // completed, reduced points were awarded on a 5–4–3–2–1 basis to the top
    // five finishers», y sin punto de vuelta rápida. Comprobado: con esta
    // columna, y solo con ella, cuadran los 35 pilotos.
    f3: { "ALB:SR": { escala: [5, 4, 3, 2, 1], bonus: () => 0 } },
    // «The race at Autopolis was postponed to the first Fuji race weekend …
    // This race, shortened to 25 laps, will award reduced points»: la R3,
    // que se corrió en Fuji 1.
    super_formula: { "FUJ1:R3": { escala: [12, 9, 7, 6, 5, 4, 3, 2, 1], bonus: (marcas) => SF_CLASIFICACION[Number(marcas.find((m) => /^\d$/.test(m))) - 1] || 0 } },
  },
};
const reducida = (serie, ronda, tipo) => CARRERAS_REDUCIDAS[TEMPORADA]?.[serie]?.[`${ronda}:${tipo}`] || null;
const esLarga = (n, total, tipo) => (tipo ? tipo.startsWith("FR") || tipo === "FEA" : n === total - 1);


/**
 * Lo que hace falta saber de cada serie.
 * - `pagina`: la de 2026; se lee la de la temporada de src/config/temporada.js.
 * - `rondas` (opcional): abreviatura de la parrilla → [nombre como lo escribe
 *   el calendario, bandera]. Sin ella, el nombre sale del enlace de la
 *   cabecera («2026 Monaco Formula 2 round» → «Monaco»).
 * - `puntos(ronda, n, total)`: baremo y bonificación de la columna n (de
 *   `total`) de esa ronda.
 * - `carreras(ronda, total)`: qué columnas de la ronda son una carrera.
 */
// Los óvalos y circuitos de NASCAR (Cup, O'Reilly y Truck), por su abreviatura.
const RONDAS_NASCAR = Object.fromEntries(Object.entries({
  DAY: "Daytona", ATL: "Atlanta", COA: "Austin", PHO: "Phoenix", LVS: "Las Vegas", DAR: "Darlington",
  MAR: "Martinsville", BRI: "Bristol", KAN: "Kansas", TAL: "Talladega", TEX: "Texas", GLN: "Watkins Glen",
  CLT: "Charlotte", NSH: "Nashville", MCH: "Michigan", POC: "Pocono", COR: "San Diego", SON: "Sonoma",
  CHI: "Chicago", NWS: "North Wilkesboro", IND: "Indianapolis", IOW: "Iowa", RCH: "Richmond",
  NHA: "New Hampshire", GTW: "Gateway", HOM: "Homestead", ROC: "Rockingham", POR: "Portland",
  LRP: "Lime Rock", MOH: "Mid-Ohio", IRP: "Lucas Oil", DOV: "Dover", ROV: "Charlotte Roval", STP: "St. Petersburg",
}).map(([k, v]) => [k, [v, "🇺🇸"]]));
const RONDAS_ELMS = {
  BAR: ["Barcelona", "🇪🇸"], LEC: ["Le Castellet", "🇫🇷"], IMO: ["Imola", "🇮🇹"], SPA: ["Spa-Francorchamps", "🇧🇪"],
  SIL: ["Silverstone", "🇬🇧"], POR: ["Portimão", "🇵🇹"],
};
// 2026–27, toda en Europa por la guerra en Oriente Medio.
const RONDAS_ASIAN_LMS = { LEC: ["Le Castellet", "🇫🇷"], JER: ["Jerez", "🇪🇸"], POR: ["Portimão", "🇵🇹"] };
const puntos4H = () => ({ escala: WEC_6H, bonus: poleYVuelta(1, 0) });

const RONDAS_IMSA = {
  DAY: ["Daytona", "🇺🇸"], SEB: ["Sebring", "🇺🇸"], LBH: ["Long Beach", "🇺🇸"], LGA: ["Laguna Seca", "🇺🇸"],
  DET: ["Detroit", "🇺🇸"], WGL: ["Watkins Glen", "🇺🇸"], MOS: ["Mosport", "🇨🇦"], ELK: ["Road America", "🇺🇸"],
  VIR: ["Virginia", "🇺🇸"], IMS: ["Indianapolis", "🇺🇸"], ATL: ["Road Atlanta", "🇺🇸"],
};

export const SERIES = {
  dtm: {
    cat: "DTM",
    pagina: "2026 Deutsche Tourenwagen Masters",
    desde: `id="Drivers'_championship"`,
    rondas: {
      RBR: ["Red Bull Ring", "🇦🇹"], ZAN: ["Zandvoort", "🇳🇱"], LAU: ["Lausitzring", "🇩🇪"], NOR: ["Norisring", "🇩🇪"],
      OSC: ["Oschersleben", "🇩🇪"], NÜR: ["Nürburgring", "🇩🇪"], SAC: ["Sachsenring", "🇩🇪"], HOC: ["Hockenheim", "🇩🇪"],
    },
    // El número pequeño tras la posición es el puesto en la clasificación del
    // sábado o domingo: «1 3» es ganar habiendo salido tercero (+1).
    puntos: () => ({ escala: DTM_CARRERA, bonus: (marcas) => DTM_CLASIFICACION[Number(marcas.find((m) => /^\d$/.test(m))) - 1] || 0 }),
    carreras: (_ronda, total) => [...Array(total).keys()],
  },
  gtws: {
    cat: "GTWS",
    pagina: "2026 GT World Challenge Europe",
    desde: `id="Drivers'_championship_standings"`,
    rondas: {
      LEC: ["Paul Ricard", "🇫🇷"], BRH: ["Brands Hatch", "🇬🇧"], MNZ: ["Monza", "🇮🇹"], SPA: ["Spa-Francorchamps", "🇧🇪"],
      MIS: ["Misano", "🇮🇹"], MAG: ["Magny-Cours", "🇫🇷"], NÜR: ["Nürburgring", "🇩🇪"], ZAN: ["Zandvoort", "🇳🇱"],
      BAR: ["Barcelona", "🇪🇸"], POR: ["Portimão", "🇵🇹"],
    },
    puntos: (ronda, n, total) => {
      const pole = (marcas) => (marcas.includes("P") ? GT_POLE : 0);
      if (ronda === "LEC") return { escala: GT_6H, bonus: pole };
      if (ronda === "SPA") return { escala: n < total - 1 ? GT_SPA_PARCIAL : GT_3H, bonus: pole };
      if (total === 1) return { escala: GT_3H, bonus: pole };
      return { escala: GT_SPRINT, bonus: pole };
    },
    // Spa: las 6 h y las 12 h son puntos intermedios de la misma carrera.
    carreras: (ronda, total) => (ronda === "SPA" ? [total - 1] : [...Array(total).keys()]),
  },
  f2: {
    cat: "F2", pagina: "2026 Formula 2 Championship", desde: `id="Drivers'_Championship_standings"`,
    // Por ronda: sprint («SR») y carrera larga («FR»).
    puntos: (_r, n, total, tipo) => (esLarga(n, total, tipo)
      ? { escala: TOP10, bonus: poleYVuelta(2, 1) }
      : { escala: F2_SPRINT, bonus: poleYVuelta(0, 1) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  f3: {
    cat: "F3", pagina: "2026 FIA Formula 3 Championship", desde: `id="Drivers'_Championship_standings"`,
    puntos: (r, n, total, tipo) => reducida("f3", r, tipo) || (esLarga(n, total, tipo)
      ? { escala: TOP10, bonus: poleYVuelta(2, 1) }
      : { escala: F3_SPRINT, bonus: poleYVuelta(0, 1) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  formula_e: {
    cat: "FormulaE", pagina: "2025–26 Formula E World Championship", desde: `id="Drivers'_Championship"`,
    puntos: () => ({ escala: TOP10, bonus: poleYVuelta(3, 1) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  porsche_cup: {
    cat: "PorscheCup", pagina: "2026 Porsche Supercup", desde: `id="Drivers'_Championship"`,
    puntos: () => ({ escala: PORSCHE, bonus: sinBonus }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  worldsbk: {
    cat: "WorldSBK", pagina: "2026 Superbike World Championship", desde: `id="Riders'_championship"`,
    // Carrera 1, Superpole Race y carrera 2.
    puntos: (_r, n, total) => ({ escala: total === 3 && n === 1 ? SBK_SUPERPOLE : MOTO, bonus: sinBonus }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  rookies_cup: {
    cat: "RookiesCup", pagina: "2026 Red Bull MotoGP Rookies Cup", desde: `id="Riders'_championship_standings"`,
    puntos: () => ({ escala: MOTO, bonus: sinBonus }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  super_formula: {
    cat: "SuperFormula", pagina: "2026 Super Formula Championship", desde: `id="Drivers'_championship"`,
    // El número pequeño es el puesto en la clasificación del sábado.
    puntos: (r, _n, _t, tipo) => reducida("super_formula", r, tipo)
      || { escala: SF_CARRERA, bonus: (marcas) => SF_CLASIFICACION[Number(marcas.find((m) => /^\d$/.test(m))) - 1] || 0 },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  indycar: {
    cat: "IndyCar", pagina: "2026 IndyCar Series", desde: `id="Driver_standings"`,
    // Los títulos llevan el patrocinador («Firestone Grand Prix of St.
    // Petersburg»): el nombre va aquí, como el sitio que dice el calendario.
    rondas: {
      STP: ["St. Petersburg", "🇺🇸"], PHX: ["Phoenix", "🇺🇸"], ARL: ["Arlington", "🇺🇸"], BAR: ["Barber", "🇺🇸"],
      LBH: ["Long Beach", "🇺🇸"], IGP: ["Indianapolis GP", "🇺🇸"], INDY: ["Indianapolis 500", "🇺🇸"], DET: ["Detroit", "🇺🇸"],
      GTW: ["Gateway", "🇺🇸"], ROA: ["Road America", "🇺🇸"], MOH: ["Mid-Ohio", "🇺🇸"], NSS: ["Nashville", "🇺🇸"],
      POR: ["Portland", "🇺🇸"], MRK: ["Markham", "🇨🇦"], "D.C.": ["Washington D.C.", "🇺🇸"], MIL: ["Milwaukee", "🇺🇸"],
      LAG: ["Laguna Seca", "🇺🇸"],
    },
    porPuesto: true,
    puntos: (ronda) => ({ escala: INDYCAR, bonus: bonusIndyCar(ronda) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  nascar: {
    cat: "NASCAR", pagina: "2026 NASCAR Cup Series", desde: `id="Drivers'_championship"`,
    // Los puntos no salen de la parrilla: las etapas dan puntos que la tabla
    // no recoge (solo marca quién las gana) y el Chase reinicia el total. Se
    // comprueba cada carrera con su ganador (descuadresPorGanador).
    comprobacion: "ganadores",
    get rondas() { return RONDAS_NASCAR; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // MotoAmerica Superbike: dos carreras por ronda (tres en VIR y New Jersey).
  motoamerica: {
    cat: "MotoAmerica", pagina: "2026 MotoAmerica Superbike Championship", desde: `id="Riders'_championship"`,
    rondas: {
      ATL: ["Road Atlanta", "🇺🇸"], ALA: ["Barber", "🇺🇸"], RAM: ["Road America", "🇺🇸"], RID: ["Ridge", "🇺🇸"],
      MON: ["Laguna Seca", "🇺🇸"], OHI: ["Mid-Ohio", "🇺🇸"], VIR: ["Virginia", "🇺🇸"], TEX: ["Austin", "🇺🇸"],
      NJE: ["New Jersey", "🇺🇸"],
    },
    puntos: () => ({ escala: MOTO, bonus: sinBonus }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // BSB: los puntos del Showdown (los ocho primeros vuelven a empezar con
  // créditos de podio) no salen de la parrilla; cada carrera, con su ganador.
  bsb: {
    cat: "BSB", pagina: "2026 British Superbike Championship", desde: `id="Riders'_Championship"`,
    comprobacion: "ganadores", ganadores: /^winning rider$/i,
    rondas: {
      OUL: ["Oulton Park", "🇬🇧"], DON: ["Donington Park", "🇬🇧"], KNO: ["Knockhill", "🇬🇧"], SNE: ["Snetterton", "🇬🇧"],
      BRH: ["Brands Hatch", "🇬🇧"], THR: ["Thruxton", "🇬🇧"], CAD: ["Cadwell Park", "🇬🇧"], ASS: ["Assen", "🇳🇱"],
    },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // Super GT, GT500 (GT300 reparte de otra forma y no cuadra). Coche
  // compartido; la escala va por el puesto real y la pole suma uno.
  supergt: {
    cat: "SuperGT", pagina: "2026 Super GT Series", desde: `id="Drivers'_championships"`,
    separar: ["FUJ"], porPuesto: true, fondoSinPuntos: true,
    rondas: {
      OKA: ["Okayama", "🇯🇵"], FUJ1: ["Fuji", "🇯🇵"], FUJ2: ["Fuji", "🇯🇵"], SUZ: ["Suzuka", "🇯🇵"], SUG: ["Sugo", "🇯🇵"],
      AUT: ["Autopolis", "🇯🇵"], MOT1: ["Motegi", "🇯🇵"],
    },
    puntos: () => ({ escala: [20, 15, 11, 8, 6, 5, 4, 3, 2, 1], bonus: poleYVuelta(1, 0) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // Las otras dos de NASCAR, igual que la Cup: cada carrera con su ganador.
  xfinity: {
    cat: "Xfinity", pagina: "2026 NASCAR O'Reilly Auto Parts Series", desde: `id="Drivers'_championship"`,
    comprobacion: "ganadores",
    get rondas() { return RONDAS_NASCAR; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  trucks: {
    cat: "Trucks", pagina: "2026 NASCAR Craftsman Truck Series", desde: `id="Drivers'_championship"`,
    comprobacion: "ganadores",
    get rondas() { return RONDAS_NASCAR; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // ── Resistencia: una entrada por clase ──────────────────────────────────
  // Las de la misma `cat` con `clase` se juntan con la principal (la que no
  // la lleva): cada piloto puntúa por su puesto en su clase, y el fichero
  // guarda la clase de cada uno (`clases`) para que el top 10 y la porra
  // sean solo de la principal.
  wec: {
    cat: "WEC", pagina: "2026 FIA World Endurance Championship", desde: `id="Hypercar_World_Endurance_Drivers'_Championship"`,
    rondas: {
      IMO: ["Imola", "🇮🇹"], SPA: ["Spa-Francorchamps", "🇧🇪"], LMS: ["Le Mans", "🇫🇷"], "SÃO": ["São Paulo", "🇧🇷"],
      COA: ["Austin", "🇺🇸"], FUJ: ["Fuji", "🇯🇵"], CAT: ["Barcelona", "🇪🇸"], MNZ: ["Monza", "🇮🇹"],
    },
    puntos: puntosWEC,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  wec_lmgt3: {
    cat: "WEC", clase: "LMGT3", pagina: "2026 FIA World Endurance Championship", desde: `id="FIA_Endurance_Trophy_for_LMGT3_Drivers"`,
    get rondas() { return SERIES.wec.rondas; },
    puntos: puntosWEC,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // ELMS y Asian LMS: carreras de 4 horas, el baremo de WEC en 6 h y 1 punto
  // de pole por clase. Clase principal, LMP2.
  // En Asian LMS, LMP3 y GT no cuadran con ese baremo (la página no da otro)
  // pero sus seis ganadores casan con la tabla de resultados: van por ganador.
  elms: {
    cat: "ELMS", pagina: "2026 European Le Mans Series", desde: `id="LMP2_Drivers'_Championship"`,
    get rondas() { return RONDAS_ELMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  elms_proam: {
    cat: "ELMS", clase: "LMP2 Pro-Am", pagina: "2026 European Le Mans Series", desde: `id="LMP2_Pro-Am_Drivers'_Championship"`,
    get rondas() { return RONDAS_ELMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  elms_lmp3: {
    cat: "ELMS", clase: "LMP3", pagina: "2026 European Le Mans Series", desde: `id="LMP3_Drivers'_Championship"`,
    get rondas() { return RONDAS_ELMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  elms_lmgt3: {
    cat: "ELMS", clase: "LMGT3", pagina: "2026 European Le Mans Series", desde: `id="LMGT3_Drivers'_Championship"`,
    get rondas() { return RONDAS_ELMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // Temporada de invierno (`invierno`): la página y el año de los datos van
  // por temporadaDeInvierno, no por TEMPORADA. En 2026–27 la principal es
  // Hypercar (dos coches); LMP3 pasó a la Asian Le Mans Cup y GT es GT3.
  asian_lms: {
    cat: "AsianLMS", pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="Hypercar_Drivers_Championship"`,
    get rondas() { return RONDAS_ASIAN_LMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  asian_lms_lmp2: {
    cat: "AsianLMS", clase: "LMP2", pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="LMP2_Drivers_Championship"`,
    get rondas() { return RONDAS_ASIAN_LMS; },
    // Con el puesto real cuadran todos salvo el #83 de AF Corse (Andlauer,
    // Clarke, Varrone): 10.º y 4.º dan 13 y la tabla dice 9, sin nota que lo
    // explique. Se comprueba con los ganadores, como LMP3 y GT en 2025–26.
    comprobacion: "ganadores", ganadores: /^LMP2 Winning Drivers$/i, compartidas: true,
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  asian_lms_gt3: {
    cat: "AsianLMS", clase: "GT3", pagina: "2026–27 Asian Le Mans Series", invierno: true, desde: `id="GT3_Drivers_Championship"`,
    get rondas() { return RONDAS_ASIAN_LMS; },
    puntos: puntos4H, fondoSinPuntos: true,
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // IMSA reparte también puntos por la clasificación (35 al primero … 1 al
  // 30.º), que la parrilla no da más que para la pole: se comprueba cada
  // carrera con los ganadores de su clase.
  imsa: {
    cat: "IMSA", pagina: "2026 IMSA SportsCar Championship", desde: `id="Standings:_Grand_Touring_Prototype_(GTP)"`,
    comprobacion: "ganadores", ganadores: /^GTP Winning Drivers$/i, compartidas: true,
    get rondas() { return RONDAS_IMSA; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  imsa_lmp2: {
    cat: "IMSA", clase: "LMP2", pagina: "2026 IMSA SportsCar Championship", desde: `id="Standings:_Le_Mans_Prototype_2_(LMP2)"`,
    comprobacion: "ganadores", ganadores: /^LMP2 Winning Drivers$/i, compartidas: true,
    get rondas() { return RONDAS_IMSA; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  imsa_gtdpro: {
    cat: "IMSA", clase: "GTD Pro", pagina: "2026 IMSA SportsCar Championship", desde: `id="Standings:_GT_Daytona_Pro_(GTD_Pro)"`,
    comprobacion: "ganadores", ganadores: /^GTD Pro Winning Drivers$/i, compartidas: true,
    get rondas() { return RONDAS_IMSA; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  imsa_gtd: {
    cat: "IMSA", clase: "GTD", pagina: "2026 IMSA SportsCar Championship", desde: `id="Standings:_GT_Daytona_(GTD)"`,
    comprobacion: "ganadores", ganadores: /^GTD Winning Drivers$/i, compartidas: true,
    get rondas() { return RONDAS_IMSA; },
    carreras: (_r, total) => [...Array(total).keys()],
  },
  supercars: {
    cat: "Supercars", pagina: "2026 Supercars Championship", desde: `id="Driver's_Championship"`,
    // Como NASCAR: el total no sale de la parrilla (baremos distintos según
    // la carrera y reinicio en las Finals). Se comprueba con los ganadores.
    // En Perth (BAR) la tabla repite un 15.º (Golding y Reynolds, carrera 24)
    // y un 4.º (Mostert y Waters, carrera 25). Su equipo da a Reynolds 15.º,
    // pero el puesto real de Golding y la carrera 25 no están en ninguna
    // fuente que se pueda leer: la ronda se queda fuera (`sinVerificar`).
    comprobacion: "ganadores",
    sinVerificar: ["BAR"],
    compartidas: ["BEN", "BAT"],
    rondas: Object.fromEntries(Object.entries({
      SMP: "Sydney", MEL: "Melbourne", TAU: ["Taupō", "🇳🇿"], CHC: ["Christchurch", "🇳🇿"], SYM: "Tasmania",
      HID: "Darwin", TOW: "Townsville", BAR: "Perth", QLD: "Ipswich", BEN: "The Bend", BAT: "Bathurst",
      SUR: "Gold Coast", SAN: "Sandown", ADE: "Adelaide",
    }).map(([k, v]) => [k, Array.isArray(v) ? v : [v, "🇦🇺"]])),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  indynxt: {
    cat: "IndyNXT", pagina: "2026 Indy NXT", desde: `id="Drivers'_championship"`,
    rondas: {
      STP: ["St. Petersburg", "🇺🇸"], ARL: ["Arlington", "🇺🇸"], BAR: ["Barber", "🇺🇸"], IMS: ["Indianapolis", "🇺🇸"],
      DET: ["Detroit", "🇺🇸"], GAT: ["Gateway", "🇺🇸"], ROA: ["Road America", "🇺🇸"], MOH: ["Mid-Ohio", "🇺🇸"],
      NSS: ["Nashville", "🇺🇸"], POR: ["Portland", "🇺🇸"], MIL: ["Milwaukee", "🇺🇸"], LAG: ["Laguna Seca", "🇺🇸"],
    },
    // Los puntos no cuadran: a la parrilla de Wikipedia le faltan vueltas
    // lideradas (Taylor lideró en tres carreras según indycar.com y solo una
    // lleva «L»). Los puestos sí: cada carrera se comprueba con su ganador.
    comprobacion: "ganadores", ganadores: /^race winner$/i,
    // El baremo de IndyCar hasta el 24º; pole, liderar una vuelta y liderar
    // más vueltas igual que allí (sin la Indy 500, que Indy NXT no corre).
    porPuesto: true,
    puntos: () => ({ escala: INDYCAR.slice(0, 24), bonus: bonusIndyCar("") }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  f1_academy: {
    cat: "F1Academy", pagina: "2026 F1 Academy season", desde: `id="Drivers'_championship"`,
    rondas: {
      SHA: ["Shanghai", "🇨🇳"], MTL: ["Canadá", "🇨🇦"], SIL: ["Silverstone", "🇬🇧"], ZAN: ["Zandvoort", "🇳🇱"],
      COA: ["Austin", "🇺🇸"], LVG: ["Las Vegas", "🇺🇸"],
    },
    // Rondas de dos: parrilla invertida y carrera larga. De tres: antes va la
    // de apertura, con el baremo de la larga pero sin pole. Vuelta rápida en
    // el top 8 de la invertida y en el top 10 de las otras.
    puntos: (_r, n, total) => (n === total - 1
      ? { escala: TOP10, bonus: poleYVuelta(2, 1) }
      : total === 3 && n === 0
        ? { escala: TOP10, bonus: poleYVuelta(0, 1) }
        : { escala: F2_SPRINT, bonus: poleYVuelta(0, 1, 8) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  frec: {
    cat: "FREC", pagina: "2026 Formula Regional European Championship", desde: `id="Drivers'_Championship"`,
    // Rondas de tres carreras: la del medio es la sprint de parrilla invertida.
    puntos: (_r, n, total) => (total === 3 && n === 1
      ? { escala: F3_SPRINT, bonus: poleYVuelta(0, 1) }
      : { escala: TOP10, bonus: poleYVuelta(2, 1) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // ── Rally y motocross ───────────────────────────────────────────────────
  // WRC: la celda trae el puesto en la general y el desglose de puntos
  // («2 17+4+5»: rally, Super Sunday y Power Stage). El rally se rehace por el
  // puesto; los otros dos se toman del desglose.
  wrc: {
    cat: "WRC", pagina: "2026 World Rally Championship", desde: `id="FIA_World_Rally_Championship_for_Drivers"`,
    rondas: {
      MON: ["Monte Carlo", "🇲🇨"], SWE: ["Sweden", "🇸🇪"], KEN: ["Kenya", "🇰🇪"], CRO: ["Croatia", "🇭🇷"],
      ESP: ["Canary Islands", "🇪🇸"], POR: ["Portugal", "🇵🇹"], JPN: ["Japan", "🇯🇵"], GRE: ["Acropolis", "🇬🇷"],
      EST: ["Estonia", "🇪🇪"], FIN: ["Finland", "🇫🇮"], PAR: ["Paraguay", "🇵🇾"], CHL: ["Chile", "🇨🇱"],
      ITA: ["Sardinia", "🇮🇹"], SAU: ["Saudi Arabia", "🇸🇦"],
    },
    porPuesto: true,
    puntos: () => ({ escala: WRC_RALLY, bonus: desgloseWRC }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // MXGP: dos mangas por Gran Premio; «+10» en la primera es lo que dio la
  // carrera de clasificación del sábado (a veces sin el «+»).
  mxgp: {
    cat: "MXGP", pagina: "2026 FIM Motocross World Championship", desde: `id="Riders_Championship"`,
    rondas: {
      ARG: ["Argentina", "🇦🇷"], AND: ["Andalucía", "🇪🇸"], SUI: ["Switzerland", "🇨🇭"], SAR: ["Sardinia", "🇮🇹"],
      TRE: ["Trentino", "🇮🇹"], FRA: ["France", "🇫🇷"], GER: ["Germany", "🇩🇪"], LAT: ["Latvia", "🇱🇻"],
      ITA: ["Italy", "🇮🇹"], POR: ["Portugal", "🇵🇹"], RSA: ["South Africa", "🇿🇦"], GBR: ["Great Britain", "🇬🇧"],
      CZE: ["Czechia", "🇨🇿"], FLA: ["Flanders", "🇧🇪"], SWE: ["Sweden", "🇸🇪"], NED: ["Netherlands", "🇳🇱"],
      TUR: ["Türkiye", "🇹🇷"], CHN: ["China", "🇨🇳"], AUS: ["Australia", "🇦🇺"],
    },
    porPuesto: true,
    puntos: () => ({ escala: MX_MANGA, bonus: (marcas) => marcas.reduce((s, m) => s + (Number(m.match(/^\+?(\d+)$/)?.[1]) || 0), 0) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
  // BTCC: tres carreras por ronda. En la primera columna va también el puesto
  // en la carrera de clasificación del sábado («1 * 3 P F»); «*» es haber
  // liderado una vuelta y «F» la vuelta rápida, un punto cada una; la pole («P»)
  // ya no puntúa desde que hay carrera de clasificación.
  btcc: {
    cat: "BTCC", pagina: "2026 British Touring Car Championship", desde: `id="Drivers'_Championship"`,
    rondas: {
      DPN: ["Donington Park", "🇬🇧"], BHI: ["Brands Hatch Indy", "🇬🇧"], SNE: ["Snetterton", "🇬🇧"], OUL: ["Oulton Park", "🇬🇧"],
      THR: ["Thruxton", "🇬🇧"], KNO: ["Knockhill", "🇬🇧"], DPGP: ["Donington Park GP", "🇬🇧"], CRO: ["Croft", "🇬🇧"],
      SIL: ["Silverstone", "🇬🇧"], BHGP: ["Brands Hatch GP", "🇬🇧"],
    },
    // «1*» sin espacio: el asterisco es una marca más.
    normalizar: (celda) => celda.replace(/^(\S+?)\*/, "$1 *"),
    porPuesto: true,
    puntos: (_r, n) => ({ escala: BTCC_CARRERA, bonus: bonusBTCC(n === 0) }),
    carreras: (_r, total) => [...Array(total).keys()],
  },
};

/** «2026 Monaco Formula 2 round» → «Monaco»: el nombre de la ronda sin la serie. */
export function gpDeTitulo(titulo) {
  return (titulo || "")
    .replace(/^\d{4}(?:[–-]\d{2,4})?\s+/, "")
    .replace(/\b(FIA|Formula (?:One|2|3|E)|Formula Regional European Championship|F1 Academy|Porsche (?:Mobil 1 )?Supercup|Superbike World Championship|Red Bull MotoGP Rookies Cup|Super Formula|Deutsche Tourenwagen Masters|DTM|GT World Challenge Europe|ePrix|E-Prix|Grand Prix|round|Round|Championship|World)\b/g, "")
    .replace(/\s+/g, " ").trim();
}

/**
 * Filas cuyo total oficial no sale de la parrilla, con el porqué. Una entrada
 * aquí es una afirmación sobre la fuente: va con la explicación o no va.
 */
export const DESCUADRES_CONOCIDOS = {
  mxgp: {
    "Markuss Kokins": "+1 que la página se pone de más: su total (5) no casa con sus resultados (4) y lo deja fuera de orden en la propia tabla; es la misma errata que standings-fuentes.js marca con `fueraDeOrden`",
  },
  btcc: {
    "James Dorlin": "−5: el BTCC le quitó 5 puntos del campeonato de pilotos (comunicado oficial de junio de 2026, btcc.net); la tabla resta pero no lo anota",
    "Daniel Lloyd": "−10 que la tabla no anota: solo sus puntos de carrera ya pasan de su total, así que es una sanción de puntos y no un fallo de lectura",
    "Adam Morgan": "−5 que la tabla no anota: lo que vale una sanción de puntos del BTCC, como la de Dorlin; los otros 23 pilotos cuadran",
    "Tom Chilton": "−5 que la tabla no anota, como Adam Morgan: sanción de puntos (acumuló puntos de penalización en Oulton Park)",
  },
  frec: {
    "Salim Hanna": "+2 que la parrilla no explica: justo lo que vale una pole en carrera larga, y su fila no lleva ninguna negrita aunque ganó una («1 F»). Lo más probable, una pole sin marcar en la página; los otros 36 pilotos cuadran",
  },
  indycar: {
    "Álex Palou": "−5: «Penalized 5 points at the Indianapolis 500 for front wing height infringement», nota de su total en la tabla",
    "Scott McLaughlin": "+1 que la parrilla no explica: lo que vale liderar una vuelta o una pole, y ninguna celda lo marca. Lo más probable, una «L» sin poner en la página; los otros 31 pilotos cuadran",
  },
  gtws: {
    "Matteo Cairoli": "+1 que la parrilla no explica; lo tienen igual los dos pilotos del coche, así que es del coche (lo más probable, una pole sin marcar) y no un fallo de lectura",
    "Konsta Lappalainen": "el mismo +1 que su compañero Matteo Cairoli",
  },
};

/**
 * Celdas de la parrilla que contradicen la propia página, por número de
 * carrera (desde 1). Se vacían antes de comprobar nada. Como los descuadres,
 * cada una con la prueba: va con la explicación o no va.
 */
export const CELDAS_ERRONEAS = {
  nascar: {
    "B. J. McLeod": { 31: "«33» en Las Vegas (South Point 400), pero no corrió: el artículo de la carrera da 36 coches sin él, y el 33.º fue Todd Gilliland, que también lo lleva en su fila" },
  },
};

/**
 * Quita de la parrilla las rondas `sinVerificar` (por su abreviatura) y
 * devuelve los números de carrera (desde 1) que ocupaban, para sacar también
 * a sus ganadores de la comprobación.
 */
export function quitarRondas(parrilla, rondas = []) {
  const quitadas = [];
  let k = 0;
  for (const r of parrilla.rondas) {
    r.columnas.forEach(() => { k++; if (rondas.includes(r.ronda)) quitadas.push(k); });
  }
  if (!quitadas.length) return quitadas;
  parrilla.rondas = parrilla.rondas.filter((r) => !rondas.includes(r.ronda));
  for (const f of parrilla.filas) f.celdas = f.celdas.filter((_, i) => !quitadas.includes(i + 1));
  return quitadas;
}

/** Vacía las celdas de CELDAS_ERRONEAS. Devuelve la misma parrilla. */
export function corregirCeldas(parrilla, serie) {
  for (const [nombre, carreras] of Object.entries(CELDAS_ERRONEAS[serie] || {})) {
    const fila = parrilla.filas.find((f) => f.nombres.includes(nombre));
    for (const n of Object.keys(carreras)) if (fila) fila.celdas[n - 1] = "";
  }
  return parrilla;
}

/**
 * Puestos que no puntuaron para nadie, por carrera (ronda + nº de columna). Los
 * de detrás cobran un escalón más del baremo. Aplicarlo cuadra a la vez a todos
 * los afectados, que es lo que lo distingue de un ajuste a medida.
 */
export const SIN_PUNTOS = {
  gtws: {
    ZAN1: [{ puesto: 4, motivo: "el coche de Simon Birch y Klaus Bachler (no clasificado): Birch no cobra esos 7,5 y del 5º al 11º cobran un puesto más" }],
  },
};

// ── Lectura ─────────────────────────────────────────────────────────────────
const ES_PUNTOS = /^(pts|points)\.?$/i;
const ES_PILOTOS = /^(drivers?|riders?)$/i;
// Tres letras, a veces con número: «ZND1» y «ZND2» (dos carreras de Porsche en
// Zandvoort) o «SUZ1» y «SUZ2» (Super Formula va dos veces a Suzuka). IndyCar
// usa también cuatro («INDY») y «D.C.».
const ES_RONDA = /^(\p{Lu}{3,4}\d?|\p{Lu}\.\p{Lu}\.)$/u;
const baseDeRonda = (t) => t.replace(/\d$/, "");

/** La tabla de la sección: la que declara una columna de puntos y más filas tiene. */
function tablaDeClasificacion(html) {
  // Desde la tabla «wikitable»: en F2 y F3 va dentro de otra de maquetación,
  // y empezar por la de fuera corría una columna toda la primera fila.
  const wiki = [...html.matchAll(/<table[^>]*\bwikitable\b[^>]*>[\s\S]*?<\/table>/g)];
  const tablas = (wiki.length ? wiki : [...html.matchAll(/<table[\s\S]*?<\/table>/g)]).map((m) => rejillaDeTabla(m[0]));
  return tablas
    .filter((g) => g.some((f) => f.some((c) => ES_PUNTOS.test(c.texto))))
    .sort((a, b) => b.length - a.length)[0] || null;
}

/**
 * Las filas de la parrilla, ya agrupadas por coche.
 * @returns {{rondas:Array<{ronda:string, columnas:number[]}>, filas:Array<{pos:number, nombres:string[], celdas:string[], pts:number}>}|null}
 */
export function leerParrilla(html, { separar = [] } = {}) {
  const rejilla = tablaDeClasificacion(html);
  if (!rejilla) return null;
  // La fila con las rondas: en Supercars hay otra encima, también con
  // «Points», que agrupa las carreras en Sprint Cup, Enduro Cup y Finals.
  const conPuntos = rejilla.filter((f) => f.some((c) => ES_PUNTOS.test(c.texto)));
  const cabecera = conPuntos.find((f) => f.some((c) => ES_RONDA.test(c.texto.trim()))) || conPuntos[0];
  const titulos = cabecera.map((c) => c.texto.trim());
  const colPts = titulos.findIndex((t) => ES_PUNTOS.test(t));
  const colNombre = titulos.findIndex((t) => ES_PILOTOS.test(t));
  const columnas = titulos.flatMap((t, i) => (i > colNombre && i < colPts && ES_RONDA.test(t) ? [i] : []));
  if (colPts < 0 || colNombre < 0 || !columnas.length) return null;

  // Subcabecera con el tipo de cada carrera, si la hay: F2 y F3 ponen «SR»
  // (sprint) y «FR» (carrera larga) debajo de cada ronda, y en Bakú hubo dos
  // largas, «FR1» y «FR2». El baremo de la columna depende de eso.
  const sub = rejilla[rejilla.indexOf(cabecera) + 1] || [];
  const tipoDe = (i) => (/^(SR|FR\d?|R\d+|SPR|FEA)$/i.test(sub[i]?.texto?.trim() || "") ? sub[i].texto.trim().toUpperCase() : null);

  // Columnas seguidas con la misma abreviatura son el mismo fin de semana.
  const rondas = [];
  for (const i of columnas) {
    const ultima = rondas.at(-1);
    // Seguidas y de la misma sede: el mismo fin de semana («ZND1 ZND2»). Las
    // que se repiten más tarde («SUZ2» después de Fuji) son otra ronda.
    if (ultima && ultima.columnas.at(-1) === i - 1
        && (ultima.ronda === titulos[i] || baseDeRonda(ultima.ronda) === baseDeRonda(titulos[i]))
        // `separar`: sedes que, aun seguidas en la tabla, son dos fines de
        // semana (Super GT: Fuji 3 Horas en mayo y Fuji 300 km en agosto).
        && !separar.includes(baseDeRonda(titulos[i]))) {
      ultima.columnas.push(i); ultima.tipos.push(tipoDe(i));
    }
    else {
      // El enlace de la ronda («2026 Sanya ePrix»), no el de la bandera
      // («China»): con el país, dos rondas en China se llamarían igual.
      const titulo = cabecera[i]?.titulos?.find((t) => /^\d{4}/.test(t)) || cabecera[i]?.titulo;
      rondas.push({ ronda: titulos[i], columnas: [i], tipos: [tipoDe(i)], ...(titulo ? { titulo } : {}) });
    }
  }

  const filas = [];
  for (const fila of rejilla) {
    if (fila === cabecera || fila.length <= colPts) continue;
    const primera = fila[0].texto.trim();
    // Cabeceras repetidas al pie de la tabla (F2, F3): no son pilotos. La
    // última hereda «Driver» por rowspan y pasaría por una segunda fila del
    // piloto de arriba.
    if (/^pos\.?$/i.test(primera)) continue;
    // Debajo de «Not classified» van quienes corrieron sin optar al título
    // (invitados, inscritos de una sola carrera): su posición en carrera es
    // real, pero no puntúan, y los puntos pasan al siguiente clasificado.
    const fuera = /^[–—-]$/.test(primera);
    const pos = parseInt(primera, 10);
    // Pole y vuelta rápida en negrita y cursiva (FREC), en vez de «P» y «F»:
    // se añaden como esas marcas para que el baremo las vea.
    // Y «SP» si el fondo dice que acabó sin puntos (ELMS, Asian LMS: quien no
    // cumple el tiempo mínimo al volante): el puesto vale, la escala no.
    const texto = (i) => {
      const t = (fila[i]?.texto || "").trim();
      if (!t || !columnas.includes(i)) return t;
      const sinPuntos = fila[i]?.fondo === "cfcfff" && /^\d/.test(t) ? "SP" : "";
      if (/\b[PF]\b/.test(t)) return [t, sinPuntos].filter(Boolean).join(" ");
      return [t, fila[i]?.negrita ? "P" : "", fila[i]?.cursiva ? "F" : "", sinPuntos].filter(Boolean).join(" ");
    };

    // Segunda fila del mismo piloto, en otro coche: el NOMBRE viene heredado
    // (rowspan) y la fila trae las carreras que hizo con ese otro equipo. Lo
    // heredado de ella es de la fila de arriba y ya está contado.
    if (fila[colNombre]?.heredada) {
      const previa = filas.at(-1);
      if (!previa) continue;
      columnas.map((i) => (fila[i]?.heredada ? "" : texto(i))).forEach((c, n) => {
        if (!c) return;
        if (previa.celdas[n]) throw new Error(`${previa.nombres.join(" / ")}: dos resultados en la misma carrera (${titulos[columnas[n]]})`);
        previa.celdas[n] = c;
      });
      continue;
    }
    // «=», o la posición heredada con otro nombre: empatado con la fila de
    // arriba. Si compartían coche, los resultados también vienen heredados y
    // son suyos.
    const empate = primera === "=" || (fila[0].heredada && Number.isFinite(pos));
    if (!Number.isFinite(pos) && !empate && !fuera) continue;
    const celdaNombre = fila[colNombre];
    const nombres = (celdaNombre.lineas || [celdaNombre.texto]).map(sinMarcas).filter(Boolean);
    const pts = parseFloat(fila[colPts]?.texto);
    if (!nombres.length || !Number.isFinite(pts)) continue;
    filas.push({
      pos: fuera ? null : empate ? filas.at(-1)?.pos ?? null : pos,
      nombres, celdas: columnas.map(texto), pts,
      ...(fuera || filas.at(-1)?.fuera && empate ? { fuera: true } : {}),
    });
  }
  return { rondas, filas };
}

/**
 * La sección de la clasificación. El ancla se busca sin distinguir mayúsculas:
 * la página del DTM pasó de «Drivers' championship» a «Drivers' Championship»
 * mientras se escribía este script, y eso no cambia de qué tabla se trata.
 */
export function seccion(html, desde) {
  const i = html.toLowerCase().indexOf(desde.toLowerCase());
  return i < 0 ? "" : recortar(html, html.slice(i, i + desde.length));
}

// ── Comprobación ────────────────────────────────────────────────────────────
const puestoDe = (celda) => parseInt((celda || "").split(/\s+/)[0], 10);

/**
 * Para cada columna, qué escalón del baremo corresponde a cada puesto: el
 * número de coches CLASIFICADOS que llegaron por delante. Dos filas con el
 * mismo puesto en la misma carrera son el mismo coche (una tripulación partida
 * en varias filas), y cuentan una vez. Los puestos de SIN_PUNTOS no cuentan.
 */
function escalones(parrilla, serie) {
  const sinPuntos = SIN_PUNTOS[serie] || {};
  return parrilla.rondas.flatMap((r) => r.columnas.map((_, n) => `${r.ronda}${n + 1}`)).map((columna, k) => {
    const fuera = new Set((sinPuntos[columna] || []).map((x) => x.puesto));
    const puestos = [...new Set(parrilla.filas.filter((f) => !f.fuera).map((f) => puestoDe(f.celdas[k])))]
      .filter((p) => p > 0 && !fuera.has(p))
      .sort((a, b) => a - b);
    return new Map(puestos.map((p, n) => [p, n]));
  });
}

/** `normalizar` de la serie, celda a celda (BTCC: «1*» → «1 *»). */
export function normalizarCeldas(parrilla, normalizar) {
  if (normalizar) for (const f of parrilla.filas) f.celdas = f.celdas.map((c) => (c ? normalizar(c) : c));
}

/** Puntos de una fila según el baremo de la serie. */
export function puntosDeFila(fila, parrilla, serie, escalon = escalones(parrilla, serie), mitad = -1) {
  const cfg = SERIES[serie];
  let total = 0;
  let k = 0;
  for (const { ronda, columnas, tipos = [] } of parrilla.rondas) {
    columnas.forEach((_, n) => {
      // Una celda con solo marcas («P»): la pole de una carrera que aún no se
      // ha corrido, que ya puntúa. Sin puesto delante, todo son marcas.
      const fichas = (fila.celdas[k] || "").split(/\s+/);
      const marcas = /^[PF]$/.test(fichas[0]) ? fichas : fichas.slice(1);
      const { escala, bonus } = cfg.puntos(ronda, n, columnas.length, tipos[n]);
      const puesto = puestoDe(fila.celdas[k]);
      // `porPuesto`: el baremo va por el puesto real, aunque falten en la tabla
      // coches de delante (IndyCar: los inscritos de una sola carrera).
      const e = cfg.porPuesto ? (puesto > 0 ? puesto - 1 : null) : escalon[k].get(puesto);
      k++;
      // `mitad`: la columna de una carrera acortada, que reparte la mitad.
      // `fondoSinPuntos`: la celda marcada «SP» no cobra la escala (sí la pole).
      const cobra = !(cfg.fondoSinPuntos && marcas.includes("SP"));
      total += (e == null || !cobra ? 0 : (escala[e] || 0) * (k - 1 === mitad ? 0.5 : 1)) + bonus(marcas, puesto);
    });
  }
  return Math.round(total * 10) / 10;
}


/**
 * Ganadores carrera a carrera según la tabla de resultados de la página, en
 * orden. `columna` es la cabecera de la de ganadores: «Winning driver» en
 * NASCAR y Supercars; en WEC e IMSA, una por clase («GTP Winning Drivers»).
 * Solo cuentan las filas con número de carrera (fuera, las exhibiciones de
 * NASCAR); si una carrera ocupa dos filas, equipo y pilotos, vale la última.
 * Las carreras que esa clase no corrió («did not participate») se quitan:
 * la parrilla de la clase tampoco las tiene.
 * @returns {string[]}
 */
export function ganadoresDeTabla(html, columna = /^winning drivers?$/i) {
  const rejilla = [...html.matchAll(/<table[^>]*\bwikitable\b[^>]*>[\s\S]*?<\/table>/g)]
    .map((m) => rejillaDeTabla(m[0]))
    .find((g) => g.some((f) => f.some((c) => columna.test(c.texto.trim()))));
  if (!rejilla) return [];
  const cabecera = rejilla.find((f) => f.some((c) => columna.test(c.texto.trim())));
  const titulos = cabecera.map((c) => c.texto.trim());
  const colGanador = titulos.findIndex((t) => columna.test(t));
  // «No.» en NASCAR; «Race» en Supercars, donde «Round» es el fin de semana;
  // «Rnd» o «Rnd.» en WEC e IMSA; «Rd.» en Indy NXT; «Round» en Asian LMS.
  const colNumero = [/^(no\.?|race)$/i, /^(rnd|rd)\.?$/i, /^round$/i].map((r) => titulos.findIndex((t) => r.test(t))).find((i) => i >= 0);
  // En BSB la ronda tiene tres carreras: «R1», «R2» y «R3» en la columna de
  // al lado del número, cada una con su ganador.
  const ganadores = [];
  for (const f of rejilla.slice(rejilla.indexOf(cabecera) + 1)) {
    const n = Number((f[colNumero]?.texto || "").trim());
    const carrera = Number((f[colNumero + 1]?.texto || "").trim().match(/^R(\d)$/i)?.[1] || 0);
    if (Number.isInteger(n) && n > 0) ganadores[(n - 1) * 10 + carrera] = sinMarcas(f[colGanador]?.texto || "").replace(/\s+/g, " ");
  }
  return ganadores.filter((g) => g !== undefined && !/did not (participate|compete)|not held|cancel/i.test(g));
}

/**
 * Para las series cuyos puntos no salen de la parrilla (NASCAR: puntos por
 * etapa que la tabla no da y reinicio en el Chase; IMSA: puntos por la
 * clasificación del sábado): en cada carrera, ningún puesto repetido, y el
 * «1» es del ganador de la tabla de resultados. Si el ganador no opta al
 * título (un piloto de Xfinity), nadie lleva el «1» y él no tiene fila.
 * `compartidas`: rondas con coche compartido, donde la tripulación lleva el
 * mismo puesto; `true`, todas (WEC, IMSA). Mismo formato que descuadres().
 */
export function descuadresPorGanador(parrilla, ganadores, compartidas = []) {
  const mal = [];
  // La tabla de resultados da la tripulación entera junta («Chaz Mostert
  // Fabian Coulthard»): vale cualquiera de ella, entera y como palabras.
  const normal = (t) => ` ${sinTildes(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
  const esGanador = (nombre, ganador) => !!nombre && !!ganador && normal(ganador).includes(normal(nombre));
  const total = parrilla.rondas.reduce((s, r) => s + r.columnas.length, 0);
  if (total > ganadores.length) mal.push({ nombre: "carreras", calculado: total, oficial: ganadores.length });
  const nombres = parrilla.filas.flatMap((f) => f.nombres);
  let k = 0;
  for (const { ronda, columnas } of parrilla.rondas) {
    for (let n = 0; n < columnas.length; n++, k++) {
      const etiqueta = `${ronda} (carrera ${k + 1})`;
      const puestos = parrilla.filas.map((f) => puestoDe(f.celdas[k])).filter((p) => p > 0);
      const compartida = compartidas === true || compartidas.includes(ronda);
      const repetido = !compartida && puestos.find((p, i) => puestos.indexOf(p) !== i);
      if (repetido) mal.push({ nombre: `${etiqueta}: puesto ${repetido} repetido`, calculado: repetido, oficial: "único" });
      const ganador = ganadores[k] || "";
      // Con tripulación, varias filas llevan el «1»: todas han de ser de ella.
      const conUno = parrilla.filas.filter((f) => puestoDe(f.celdas[k]) === 1);
      const bien = conUno.length
        ? conUno.every((f) => f.nombres.some((x) => esGanador(x, ganador))) && (compartida || conUno.length === 1)
        : !nombres.some((x) => esGanador(x, ganador));
      if (!bien) {
        mal.push({ nombre: `${etiqueta}: ganador`, calculado: conUno.map((f) => f.nombres[0]).join(", ") || "nadie", oficial: ganador || "?" });
      }
    }
  }
  return mal;
}

/**
 * Filas clasificadas que no cuadran con su total oficial y no están explicadas.
 *
 * Una carrera acortada reparte la mitad de puntos y la parrilla no lo dice. Si
 * no cuadra, se prueba a media escala cada carrera: solo se acepta si con UNA
 * sola columna cuadran todos a la vez, cosa que no pasa por azar (la misma
 * regla que proponer-standings.js para la curva).
 */

export function descuadres(parrilla, serie, conocidos = DESCUADRES_CONOCIDOS[serie] || {}) {
  const escalon = escalones(parrilla, serie);
  const con = (mitad) => parrilla.filas
    .filter((f) => !f.fuera)
    .map((f) => ({ nombre: f.nombres.join(" / "), calculado: puntosDeFila(f, parrilla, serie, escalon, mitad), oficial: f.pts }))
    .filter((d) => Math.abs(d.calculado - d.oficial) > 0.01 && !conocidos[d.nombre]);
  const sinMitad = con(-1);
  if (!sinMitad.length) return sinMitad;
  for (let k = 0; k < escalon.length; k++) if (!con(k).length) return [];
  return sinMitad;
}

// ── Resultados ──────────────────────────────────────────────────────────────
const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Las carreras y la posición de cada piloto en ellas, en el formato de
 * raceResults.js. Cada piloto de una tripulación recibe la posición del coche.
 * @param {(nombre:string) => string|undefined} codigoDe
 */
export function resultadosDeParrilla(parrilla, serie, codigoDe) {
  const cfg = SERIES[serie];
  const rounds = [];
  const indices = [];
  const visitas = {};
  let k = 0;
  for (const { ronda, columnas, titulo } of parrilla.rondas) {
    const carreras = cfg.carreras(ronda, columnas.length);
    const [gp, flag = "🏁"] = cfg.rondas?.[ronda] || [gpDeTitulo(titulo) || ronda];
    // Una sede que vuelve más tarde («DAY» en febrero y en agosto, NASCAR):
    // la segunda visita es «DAY2», para que cada carrera tenga su clave.
    const visita = (visitas[ronda] = (visitas[ronda] || 0) + 1);
    carreras.forEach((n, j) => {
      const base = sinTildes(ronda).replace(/[^A-Za-z0-9]/g, "") + (visita > 1 ? visita : "");
      rounds.push(carreras.length > 1 ? { key: `${base}${j + 1}`, gp, flag, carrera: j + 1 } : { key: base, gp, flag });
      indices.push(k + n);
    });
    k += columnas.length;
  }

  // Solo entran los pilotos con ficha: sin ella no se pueden fichar en el
  // Fantasy ni salen en Explorar. Los clasificados que se quedan fuera se
  // devuelven en `sinFicha` para avisar. Uno puede estar en las dos listas
  // (Nico Menzel: clasificado con Boutsen y fuera con Tsunami en Spa); sus
  // carreras se juntan.
  const drivers = {};
  const sinCodigo = [];
  for (const f of [...parrilla.filas.filter((x) => !x.fuera), ...parrilla.filas.filter((x) => x.fuera)]) {
    const posiciones = indices.map((i) => posicionDeCelda(f.celdas[i]));
    for (const nombre of f.nombres) {
      const code = codigoDe(nombre);
      if (!code) { if (!f.fuera) sinCodigo.push(nombre); continue; }
      const previas = drivers[code];
      if (previas && posiciones.some((p, n) => p !== null && previas[n] !== null)) {
        throw new Error(`${serie}: ${nombre} tiene dos resultados en la misma carrera`);
      }
      drivers[code] = previas ? previas.map((p, n) => p ?? posiciones[n]) : posiciones;
    }
  }
  return { rounds, drivers, sinFicha: sinCodigo };
}

/**
 * Junta los resultados de una clase con los de la principal de su serie. Las
 * rondas que la principal no corrió (en IMSA, VIR solo es de GT) se meten
 * detrás de la anterior que la clase sí comparte, y las posiciones de todos
 * se recolocan a la lista nueva. Quien no está en la principal queda en
 * `clases` con la suya; quien sí, se queda solo con la principal.
 */
export function fusionarClases(base, extra, clase) {
  const rounds = [...base.rounds];
  let ultima = -1;
  for (const r of extra.rounds) {
    const i = rounds.findIndex((x) => x.key === r.key);
    if (i >= 0) ultima = i;
    else rounds.splice(++ultima, 0, r);
  }
  const recoloca = (datos, pos) => rounds.map((r) => {
    const j = datos.rounds.findIndex((x) => x.key === r.key);
    return j < 0 ? null : pos[j] ?? null;
  });
  const drivers = Object.fromEntries(Object.entries(base.drivers).map(([c, p]) => [c, recoloca(base, p)]));
  const clases = { ...(base.clases || {}) };
  // Quien ya está en otra clase (Ricky Taylor: GTP, y LMP2 en Mosport) se
  // queda solo con aquella: un piloto lleva una clase, y mezclar puestos de
  // dos clases pondría a un ganador de GTD Pro como ganador de la general.
  for (const [c, p] of Object.entries(extra.drivers)) {
    if (drivers[c]) continue;
    drivers[c] = recoloca(extra, p);
    clases[c] = clase;
  }
  return { ...base, rounds, drivers, clases };
}

// ── Fichero ─────────────────────────────────────────────────────────────────
export function ficheroResultados(porCategoria, hoy) {
  const bloque = ({ rounds, drivers, temporada, clases, invierno }) => [
    `    temporada: ${temporada ?? 2026},`,
    // De invierno: la temporada 2027 es la 2026–27 y vale para los dos años.
    ...(invierno ? ["    invierno: true,"] : []),
    "    rounds: [",
    ...rounds.map((r) => `      ${JSON.stringify(r)},`),
    "    ],",
    "    drivers: {",
    ...Object.entries(drivers).map(([c, p]) => `      ${JSON.stringify(c)}: [${p.map((x) => (x === null ? "null" : x)).join(", ")}],`),
    "    },",
    // La clase de quien no corre en la principal (WEC, IMSA): su puesto es
    // en su clase, y el top 10 y la porra son solo de la principal.
    ...(clases && Object.keys(clases).length ? [`    clases: ${JSON.stringify(clases)},`] : []),
  ].join("\n");
  return `// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/raceResults.gt.js — GENERADO, no editar a mano
//  node scripts/resultados-por-carrera.mjs (${hoy})
//
//  Posición de cada piloto en cada CARRERA (no ronda) de las series con dos
//  carreras por fin de semana y coches compartidos. 99 = abandono; null = no
//  corrió. Las carreras del mismo fin de semana comparten \`gp\` y llevan
//  \`carrera\`. Solo se escribe si los puntos rehechos desde estas posiciones
//  cuadran con el total oficial de cada fila o, en NASCAR, si cada carrera
//  casa con su ganador: ver el script.
// ════════════════════════════════════════════════════════════════════════════
export const RESULTADOS_POR_CARRERA = {
${Object.entries(porCategoria).map(([cat, d]) => `  ${cat}: {\n${bloque(d)}\n  },`).join("\n")}
};
`;
}

// ── Programa ────────────────────────────────────────────────────────────────
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dirHtml = process.argv.find((a) => a.startsWith("--html="))?.slice(7);
  const { SEARCH_DATA } = await import("../src/data/searchData.js");
  // Lo que ya había: una serie que esta vez no cuadra se queda como estaba.
  const { RESULTADOS_POR_CARRERA: previos } = await import("../src/data/raceResults.gt.js");
  const salida = {};
  const frescas = new Set();     // las categorías que se han leído esta vez
  const deClase = [];            // las clases, para juntarlas al final
  const paginas = new Map();     // una descarga por página (WEC, IMSA: varias clases)
  let fallos = 0;
  // --cat=F2,F3: solo esas categorías (las del calendario: F2, FormulaE,
  // WEC…). Las demás se copian tal cual estaban. Es lo que usa la
  // comprobación de cada hora, que solo mira lo que acaba de correr.
  const soloCats = process.argv.find((a) => a.startsWith("--cat="))?.slice(6).split(",");
  for (const [serie, cfg] of Object.entries(SERIES).filter(([, c]) => !soloCats || soloCats.includes(c.cat))) {
    const anio = cfg.invierno ? temporadaDeInvierno() : TEMPORADA;
    const pagina = paginaDelAnio(cfg.pagina, anio);
    const fichero = Object.entries(SERIES).find(([, c]) => c.pagina === cfg.pagina)[0];
    if (!paginas.has(pagina)) paginas.set(pagina, dirHtml ? readFileSync(`${dirHtml}/${fichero}.html`, "utf8") : await paginaRenderizada(pagina));
    const html = paginas.get(pagina);
    // Una clase que falla no tumba la serie: se escribe sin ella.
    const conservar = () => { if (!cfg.clase && previos[cfg.cat]) salida[cfg.cat] = previos[cfg.cat]; };
    let parrilla = null;
    try { parrilla = html && leerParrilla(seccion(html, cfg.desde), { separar: cfg.separar }); if (parrilla) { corregirCeldas(parrilla, serie); normalizarCeldas(parrilla, cfg.normalizar); } }
    catch (e) { console.log(`  ⚠ ${serie}: ${e.message}`); }
    if (!parrilla) { console.log(`✗ ${serie}: no se pudo leer la parrilla`); fallos++; conservar(); continue; }
    const porGanador = cfg.comprobacion === "ganadores";
    const quitadas = quitarRondas(parrilla, cfg.sinVerificar);
    const ganadores = porGanador ? ganadoresDeTabla(html, cfg.ganadores).filter((_, i) => !quitadas.includes(i + 1)) : [];
    const mal = porGanador ? descuadresPorGanador(parrilla, ganadores, cfg.compartidas) : descuadres(parrilla, serie);
    if (mal.length) {
      fallos++;
      console.log(`✗ ${serie}: ${mal.length} ${porGanador ? "carreras no casan con su ganador" : "filas no cuadran con su total"}`);
      for (const d of mal.slice(0, 6)) console.log(`    ${d.nombre.padEnd(40)} calculado ${d.calculado}  oficial ${d.oficial}`);
      conservar();
      continue;
    }
    const fichas = new Map(SEARCH_DATA.filter((f) => f.type === "piloto" && f.cat === cfg.cat).map((f) => [claveNombre(f.name), f.code]));
    const codigoDe = (nombre) => fichas.get(claveNombre(nombre)) || (fichas.size ? undefined : codigoDeFila(serie, nombre));
    const { sinFicha, ...resultados } = resultadosDeParrilla(parrilla, serie, codigoDe);
    if (cfg.clase) deClase.push({ cat: cfg.cat, clase: cfg.clase, resultados });
    else { salida[cfg.cat] = { temporada: anio, ...(cfg.invierno ? { invierno: true } : {}), ...resultados }; frescas.add(cfg.cat); }
    if (sinFicha.length) console.log(`  ⚠ ${serie}: ${sinFicha.length} clasificados sin ficha, que no se pueden fichar: ${sinFicha.join(", ")}`);
    const explicadas = Object.keys(DESCUADRES_CONOCIDOS[serie] || {}).length;
    const cuantas = `${resultados.rounds.length} carreras, ${Object.keys(resultados.drivers).length} pilotos`;
    if (porGanador) console.log(`✓ ${serie}: cada carrera casa con su ganador, ${cuantas}`);
    else console.log(`✓ ${serie}: ${parrilla.filas.filter((f) => !f.fuera).length} filas clasificadas cuadran${explicadas ? ` (${explicadas} explicadas)` : ""}, ${cuantas}`);
  }
  // Las clases van con su principal, si esta se ha leído ahora. Si no, la
  // serie se queda como estaba, con las clases que ya tenía.
  for (const { cat, clase, resultados } of deClase) {
    if (frescas.has(cat)) salida[cat] = fusionarClases(salida[cat], resultados, clase);
  }
  // Con --cat, el resto se copia y se respeta el orden de antes, para que el
  // fichero no cambie más de lo que han cambiado los datos.
  if (soloCats) {
    const leidas = { ...salida };
    for (const k of Object.keys(salida)) delete salida[k];
    for (const [cat, d] of Object.entries(previos)) salida[cat] = leidas[cat] ?? d;
    Object.assign(salida, leidas);
  }
  // Se escribe lo que cuadra; lo que no, se queda como estaba. La salida dice
  // si hubo alguna serie que no cuadró.
  writeFileSync(new URL("../src/data/raceResults.gt.js", import.meta.url), ficheroResultados(salida, new Date().toISOString().slice(0, 10)));
  console.log(`→ src/data/raceResults.gt.js (${Object.keys(salida).join(", ")})`);
  if (fallos) process.exit(1);
}
