// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/seriesKeys.js
//  Mapa serie (TopBar/calendario) → clave de STANDINGS_DATA. Fuente única:
//  antes estaba copiado en Standings.jsx, Lab.jsx y lib/timing.js.
// ════════════════════════════════════════════════════════════════════════════
export const SERIES_KEY = {
  F1:"f1",         MotoGP:"motogp",       IndyCar:"indycar",      NASCAR:"nascar",
  WorldSBK:"worldsbk", FormulaE:"formula_e", F2:"f2",              F3:"f3",
  Moto2:"moto2",   Moto3:"moto3",         WEC:"wec",              GTWS:"gtws",
  F1Academy:"f1_academy", FREC:"frec",    DTM:"dtm",              Supercars:"supercars",
  IMSA:"imsa",     ELMS:"elms",           RookiesCup:"rookies_cup",SuperFormula:"super_formula",
  // PorscheCup se resuelve por MULTI_CHAMP en la tabla de la temporada en curso,
  // pero necesita esta entrada para que el palmarés, la evolución y el Lab
  // encuentren su clave. F4 no la lleva: no tiene datos a nivel de serie madre.
  PorscheCup:"porsche_cup",
  // Añadidas 2026-08-16, datos verificados contra fuentes oficiales por serie
  // (ver comentarios en standings.js/calendar.js junto a cada una).
  IndyNXT:"indynxt", MotoAmerica:"motoamerica", BSB:"bsb", SuperGT:"supergt",
  // AsianLMS es multi-clase (LMP2/LMP3/GT) — se resuelve por MULTI_CHAMP igual
  // que WEC/ELMS, pero necesita esta entrada para palmarés/Lab.
  AsianLMS:"asian_lms",
  // NASCAR renombró su segunda categoría de "Xfinity Series" a "O'Reilly Auto
  // Parts Series" para 2026 (fin del patrocinio de Xfinity/Comcast) — se deja
  // la clave interna "Xfinity" por continuidad con el resto del código/i18n,
  // el nombre visible ya usa el nuevo patrocinador (ver standings.js).
  Xfinity:"xfinity", Trucks:"trucks",
  // Añadidas 2026-12-06: tablas desde Wikipedia (standings-fuentes.js).
  WRC:"wrc", MXGP:"mxgp", BTCC:"btcc",
};

// Clase técnica de coche o moto de cada serie. Se muestra en el selector del
// TopBar para que se vea de un vistazo qué corre cada campeonato.
//
// Sobre GT: el motorsport actual NO tiene campeonatos GT1 ni GT2. La FIA GT1
// World Championship murió en 2012 y GT2 quedó como clase residual. Las
// divisiones vivas son GT3 (la dominante: GTWS, DTM, WEC LMGT3, IMSA GTD) y
// GT4 (escalón de acceso, sin campeonato propio en esta app todavía). Por eso
// aquí se etiqueta la clase real en vez de inventar campeonatos que no existen.
// El valor es la clave de traducción (class.*), no el texto: la interfaz está
// en seis idiomas y estas etiquetas se traducen como cualquier otra.
export const SERIES_CLASS = {
  F1:"singleSeater",     F2:"singleSeater",    F3:"singleSeater",   F4:"singleSeater",
  FREC:"singleSeater",   F1Academy:"singleSeater", IndyCar:"singleSeater", SuperFormula:"singleSeater",
  FormulaE:"electric",
  MotoGP:"prototype",    Moto2:"prototype",    Moto3:"prototype",
  WorldSBK:"production", RookiesCup:"oneMake",
  NASCAR:"stockCar",
  WEC:"hypercarGt3",     IMSA:"gtpGt3",        ELMS:"lmp",
  GTWS:"gt3",            DTM:"gt3",
  Supercars:"touring",
  PorscheCup:"porscheCup",
  IndyNXT:"singleSeater",
  MotoAmerica:"production", BSB:"production",
  SuperGT:"gt3",
  AsianLMS:"hypercarLmp2Gt3",
  Xfinity:"stockCar", Trucks:"stockCar",
  WRC:"rally1", MXGP:"motocross", BTCC:"ngtc",
};
