// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · series-calendario — de la serie del calendario a sus datos
//
//  El calendario habla en categorías («F2», «WEC», «AsianLMS»: las de
//  normRaceSeries) y los scripts de datos en claves de tabla: «f2» en
//  standings.auto.js, o las tres clases de la Asian LMS por separado. Aquí está
//  el puente, para que la comprobación de cada hora sepa qué ir a buscar
//  cuando termina una sesión.
//
//  Las categorías de resultados por carrera (raceResults.gt.js) ya son las del
//  calendario, así que no hace falta traducirlas: `--cat=F2` vale tal cual.
//  NASCAR, Xfinity y Trucks no tienen clasificación automática (la Cup se
//  reinicia en el Chase); solo resultados por carrera.
// ════════════════════════════════════════════════════════════════════════════
export const CLASIFICACIONES_DE = {
  F1: ["f1"], MotoGP: ["motogp"], Moto2: ["moto2"], Moto3: ["moto3"],
  IndyCar: ["indycar"], IndyNXT: ["indynxt"], WorldSBK: ["worldsbk"],
  FormulaE: ["formula_e"], F2: ["f2"], F3: ["f3"], FREC: ["frec"],
  F1Academy: ["f1_academy"], SuperFormula: ["super_formula"], RookiesCup: ["rookies_cup"],
  WEC: ["wec", "wec_hypercar", "wec_gt3"], IMSA: ["imsa"],
  ELMS: ["elms_lmp2", "elms_lmp3", "elms_gt3"],
  AsianLMS: ["asian_hypercar", "asian_lmp2", "asian_gt3"],
  DTM: ["dtm"], GTWS: ["gtws"], PorscheCup: ["porsche_cup"], Supercars: ["supercars"],
  MotoAmerica: ["motoamerica"], BSB: ["bsb"], SuperGT: ["supergt"],
  WRC: ["wrc"], MXGP: ["mxgp"], BTCC: ["btcc"],
  NASCAR: [], Xfinity: [], Trucks: [],
};

/** «f2» → «F2», «asian_lmp2» → «AsianLMS»: la categoría del calendario de una tabla. */
export function categoriaDeTabla(clave) {
  return Object.keys(CLASIFICACIONES_DE).find((cat) => CLASIFICACIONES_DE[cat].includes(clave));
}
