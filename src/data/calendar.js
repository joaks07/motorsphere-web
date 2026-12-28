// MOTORSPHERE - data/calendar.js (extraido de App.jsx sin modificar el original)
//
// RACES_MANUAL: carreras escritas a mano, con su hora exacta.
// CALENDARIO_AUTO (calendario.auto.js): la temporada siguiente, generada desde
// Wikipedia con scripts/actualizar-calendario.mjs, con hora aproximada.
// UPCOMING_RACES es la suma de las dos y es lo que usa toda la app.
import { CALENDARIO_AUTO } from "./calendario.auto.js";

export const RACES_MANUAL = [
  { key:"wec",         emoji:"⏱️", series:"FIA WEC",        name:"24 Horas de Le Mans",        circuit:"Circuit de la Sarthe",      ts:Date.UTC(2026,5,14,12,0,0), special:true },
  { key:"nascar",      emoji:"🏁", series:"NASCAR",          name:"Toyota/Save Mart 350",        circuit:"Sonoma Raceway",            ts:Date.UTC(2026,5,14,20,30,0) },
  { key:"supercars",   emoji:"🏁", series:"Supercars",       name:"Darwin Triple Crown",         circuit:"Hidden Valley Raceway",     ts:Date.UTC(2026,5,14,5,0,0)  },
  { key:"formula_e",   emoji:"⚡", series:"Formula E",       name:"E-Prix de Sanya",             circuit:"Sanya Street Circuit",      ts:Date.UTC(2026,5,20,9,0,0)  },
  { key:"f1_academy",  emoji:"👑", series:"F1 Academy",      name:"F1 Academy Canadá",           circuit:"Gilles Villeneuve, MTL",    ts:Date.UTC(2026,5,20,14,0,0) },
  { key:"f2",          emoji:"🏎️", series:"F2",              name:"Feature Race – Canadá",       circuit:"Gilles Villeneuve, MTL",    ts:Date.UTC(2026,5,20,19,45,0)},
  { key:"f3",          emoji:"🏎️", series:"F3",              name:"Feature Race – Canadá",       circuit:"Gilles Villeneuve, MTL",    ts:Date.UTC(2026,5,21,16,0,0) },
  { key:"motogp",      emoji:"🏍️", series:"MotoGP",          name:"Gran Premio de Alemania",     circuit:"Sachsenring",               ts:Date.UTC(2026,5,21,11,0,0) },
  { key:"moto2",       emoji:"🏍️", series:"Moto2",           name:"GP de Alemania – Moto2",      circuit:"Sachsenring",               ts:Date.UTC(2026,5,21,9,15,0) },
  { key:"moto3",       emoji:"🏍️", series:"Moto3",           name:"GP de Alemania – Moto3",      circuit:"Sachsenring",               ts:Date.UTC(2026,5,21,8,0,0)  },
  { key:"dtm",         emoji:"🏎️", series:"DTM",             name:"DTM Lausitzring",             circuit:"Lausitzring, Alemania",     ts:Date.UTC(2026,5,21,12,0,0) },
  { key:"indycar",     emoji:"🏆", series:"IndyCar",          name:"IndyCar Road America",        circuit:"Road America, Wisconsin",   ts:Date.UTC(2026,5,21,19,30,0)},
  { key:"f1",          emoji:"🏎️", series:"F1",              name:"Gran Premio de Canadá",       circuit:"Gilles Villeneuve, MTL",    ts:Date.UTC(2026,5,21,20,0,0) },
  { key:"porsche_cup", emoji:"🏎️", series:"Porsche Supercup", name:"Porsche Supercup Canadá",    circuit:"Gilles Villeneuve, MTL",    ts:Date.UTC(2026,5,21,16,30,0)},
  { key:"rookies_cup", emoji:"🏍️", series:"Rookies Cup",      name:"Rookies Cup – Dutch TT",     circuit:"TT Circuit Assen",          ts:Date.UTC(2026,5,27,10,0,0) },
  { key:"elms",        emoji:"⏱️", series:"ELMS",             name:"4h de Paul Ricard",          circuit:"Circuit Paul Ricard, FR",   ts:Date.UTC(2026,5,28,10,0,0) },
  { key:"frec",        emoji:"🏎️", series:"FREC",             name:"FREC – Paul Ricard",         circuit:"Circuit Paul Ricard, FR",   ts:Date.UTC(2026,6,5,10,0,0)  },
  { key:"gtws",        emoji:"🏎️", series:"GT World Challenge","name":"GTWS Magny-Cours",         circuit:"Circuit de Nevers, FR",     ts:Date.UTC(2026,6,5,9,0,0)   },
  { key:"imsa",        emoji:"⏱️", series:"IMSA",             name:"Sahlen's Six Hours",         circuit:"Watkins Glen, Nueva York",  ts:Date.UTC(2026,6,5,20,0,0)  },
  { key:"worldsbk",    emoji:"🏍️", series:"WorldSBK",         name:"WorldSBK Donington Park",    circuit:"Donington Park, UK",        ts:Date.UTC(2026,6,6,10,0,0)  },
  { key:"super_formula",emoji:"🏎️",series:"Super Formula",    name:"Ronda Fuji Speedway",        circuit:"Fuji Speedway, Japón",      ts:Date.UTC(2026,6,12,5,0,0)  },

  // ── Resto de temporada (ago-dic 2026) ────────────────────────────────────
  // Revisado 2026-08-15 contra los calendarios oficiales de cada serie
  // (Formula1.com, MotoGP.com, NASCAR, IndyCar, FIA WEC, WorldSBK, DTM,
  // FIA F2/F3, Porsche Supercup) — la versión anterior tenía carreras en
  // fechas incorrectas por semanas/meses, rondas que no existen (p.ej. la
  // WEC canceló Baréin y lo sustituyó por Barcelona/Monza) y series enteras
  // que faltaban. La hora del día sigue siendo estimada por franja horaria
  // habitual del circuito salvo donde la fuente oficial la confirma (F1
  // Países Bajos/Italia, IndyCar Laguna Seca); la fecha sí está confirmada.
  { key:"nascar_rich",emoji:"🏁", series:"NASCAR",  name:"Cook Out 400",         circuit:"Richmond Raceway",             ts:Date.UTC(2026,7,15,23,0,0) },
  { key:"dtm_nurb",   emoji:"🏎️", series:"DTM",     name:"DTM Nürburgring",      circuit:"Nürburgring, Alemania",        ts:Date.UTC(2026,7,16,12,0,0) },
  { key:"indycar_mkm",emoji:"🏆", series:"IndyCar", name:"IndyCar Markham",      circuit:"Streets of Markham, Ontario",  ts:Date.UTC(2026,7,16,19,0,0) },
  { key:"motogp_aut", emoji:"🏍️", series:"MotoGP",  name:"GP Austria",           circuit:"Red Bull Ring",                ts:Date.UTC(2026,8,20,12,0,0) },
  // `sprint:true` marca los fines de semana con carrera al sprint. En 2026 son
  // seis: China, Miami, Canadá, Silverstone, Zandvoort y Singapur (calendario
  // oficial FIA/F1). Cambia el formato entero del fin de semana, no solo añade
  // una carrera — ver SPRINT_TEMPLATES en sessionFormats.js.
  { key:"f1_ned",     emoji:"🏎️", series:"F1",      name:"GP Países Bajos",      circuit:"Circuit Zandvoort",            ts:Date.UTC(2026,7,23,13,0,0), sprint:true },
  { key:"nascar_nha", emoji:"🏁", series:"NASCAR",  name:"NASCAR New Hampshire", circuit:"New Hampshire Motor Speedway", ts:Date.UTC(2026,7,23,18,0,0) },
  { key:"indycar_dc", emoji:"🏆", series:"IndyCar", name:"IndyCar Washington D.C.", circuit:"Streets of Washington D.C.",ts:Date.UTC(2026,7,23,19,0,0) },
  { key:"nascar_day", emoji:"🏁", series:"NASCAR",  name:"Coke Zero Sugar 400",  circuit:"Daytona International Speedway", ts:Date.UTC(2026,7,29,23,0,0), ronda:"DAY2" },
  // Carrera a las 14:00 locales (CEST) = 12:00 UTC — horario oficial. Antes
  // figuraba una hora más tarde.
  { key:"motogp_ara", emoji:"🏍️", series:"MotoGP",  name:"GP Aragón",            circuit:"MotorLand Aragón",             ts:Date.UTC(2026,7,30,12,0,0) },
  { key:"indycar_mil1",emoji:"🏆",series:"IndyCar", name:"IndyCar Milwaukee 1",  circuit:"Milwaukee Mile, Wisconsin",    ts:Date.UTC(2026,7,29,20,0,0) },
  { key:"indycar_mil2",emoji:"🏆",series:"IndyCar", name:"IndyCar Milwaukee 2",  circuit:"Milwaukee Mile, Wisconsin",    ts:Date.UTC(2026,7,30,20,0,0) },
  { key:"f1_ita",     emoji:"🏎️", series:"F1",      name:"GP Italia",            circuit:"Autodromo Nazionale Monza",    ts:Date.UTC(2026,8,6,13,0,0)  },
  { key:"nascar_darl",emoji:"🏁", series:"NASCAR",  name:"Southern 500",         circuit:"Darlington Raceway",           ts:Date.UTC(2026,8,6,22,0,0)  , ronda:"DAR2" },
  { key:"indycar_lag",emoji:"🏆", series:"IndyCar", name:"IndyCar Championship", circuit:"WeatherTech Raceway Laguna Seca", ts:Date.UTC(2026,8,6,18,30,0)},
  { key:"wec_cota",   emoji:"⏱️", series:"FIA WEC", name:"Lone Star Le Mans",    circuit:"Circuit of the Americas",      ts:Date.UTC(2026,8,6,19,0,0)  , ronda:"COA" },
  { key:"worldsbk_mc",emoji:"🏍️", series:"WorldSBK",name:"WorldSBK Magny-Cours", circuit:"Circuit de Nevers Magny-Cours",ts:Date.UTC(2026,8,6,12,0,0)  },
  { key:"f1_esp",     emoji:"🏎️", series:"F1",      name:"GP España (Madrid)",   circuit:"Madring, Madrid",              ts:Date.UTC(2026,8,13,13,0,0) },
  { key:"motogp_smr", emoji:"🏍️", series:"MotoGP",  name:"GP San Marino",        circuit:"Misano World Circuit",         ts:Date.UTC(2026,8,13,12,0,0) },
  { key:"nascar_wwt", emoji:"🏁", series:"NASCAR",  name:"NASCAR Illinois",      circuit:"World Wide Technology Raceway",ts:Date.UTC(2026,8,13,19,0,0) , ronda:"GTW" },
  { key:"dtm_sax",    emoji:"🏎️", series:"DTM",     name:"DTM Sachsenring",      circuit:"Sachsenring, Alemania",        ts:Date.UTC(2026,8,13,12,0,0) },
  { key:"nascar_bristol",emoji:"🏁",series:"NASCAR", name:"Bristol Night Race",   circuit:"Bristol Motor Speedway",       ts:Date.UTC(2026,8,19,23,0,0) , ronda:"BRI2" },
  { key:"f1_aze",     emoji:"🏎️", series:"F1",      name:"GP Azerbaiyán",        circuit:"Baku City Circuit",            ts:Date.UTC(2026,8,26,11,0,0) },
  { key:"nascar_kan", emoji:"🏁", series:"NASCAR",  name:"NASCAR Kansas",        circuit:"Kansas Speedway",              ts:Date.UTC(2026,8,27,18,30,0), ronda:"KAN2" },
  { key:"wec_fuji",   emoji:"⏱️", series:"FIA WEC", name:"6H Fuji",              circuit:"Fuji Speedway, Japón",         ts:Date.UTC(2026,8,27,2,0,0)  },
  { key:"worldsbk_cre",emoji:"🏍️",series:"WorldSBK",name:"WorldSBK Cremona",     circuit:"Autodromo di Cremona",         ts:Date.UTC(2026,8,27,12,0,0) },
  { key:"f1_bhr2",    emoji:"🏎️", series:"F1",      name:"GP Baréin (en Sepang)", circuit:"Sepang Int. Circuit, Malasia", ts:Date.UTC(2026,9,4,7,0,0)   },
  { key:"motogp_jpn", emoji:"🏍️", series:"MotoGP",  name:"GP Japón",             circuit:"Mobility Resort Motegi",       ts:Date.UTC(2026,9,4,5,0,0)   },
  { key:"nascar_lv",  emoji:"🏁", series:"NASCAR",  name:"NASCAR Las Vegas",     circuit:"Las Vegas Motor Speedway",     ts:Date.UTC(2026,9,4,22,30,0) , ronda:"LVS2" },
  { key:"f1_sgp",     emoji:"🏎️", series:"F1",      name:"GP Singapur",          circuit:"Marina Bay Street Circuit",    ts:Date.UTC(2026,9,11,12,0,0), sprint:true },
  { key:"motogp_idn", emoji:"🏍️", series:"MotoGP",  name:"GP Indonesia",         circuit:"Mandalika Circuit",            ts:Date.UTC(2026,9,11,6,0,0)  },
  { key:"nascar_cha", emoji:"🏁", series:"NASCAR",  name:"NASCAR Charlotte ROVAL",circuit:"Charlotte Motor Speedway (ROVAL)",ts:Date.UTC(2026,9,11,18,0,0), ronda:"CLT2" },
  { key:"worldsbk_est",emoji:"🏍️",series:"WorldSBK",name:"WorldSBK Estoril",     circuit:"Autódromo do Estoril",         ts:Date.UTC(2026,9,11,13,0,0) },
  { key:"dtm_hock",   emoji:"🏆", series:"DTM",     name:"DTM Hockenheim (Final)",circuit:"Hockenheimring, Alemania",    ts:Date.UTC(2026,9,11,12,0,0) },
  { key:"nascar_phx", emoji:"🏁", series:"NASCAR",  name:"NASCAR Phoenix",       circuit:"Phoenix Raceway",              ts:Date.UTC(2026,9,18,22,0,0) , ronda:"PHO2" },
  { key:"wec_bcn",    emoji:"⏱️", series:"FIA WEC", name:"6H Barcelona",         circuit:"Circuit de Barcelona-Catalunya",ts:Date.UTC(2026,9,18,12,0,0)},
  { key:"worldsbk_jer",emoji:"🏆", series:"WorldSBK",name:"WorldSBK Jerez (Final)",circuit:"Circuito de Jerez",           ts:Date.UTC(2026,9,18,12,0,0) },
  { key:"f1_usa",     emoji:"🏎️", series:"F1",      name:"GP EEUU (Austin)",     circuit:"Circuit of the Americas",      ts:Date.UTC(2026,9,25,19,0,0) },
  { key:"motogp_aus", emoji:"🏍️", series:"MotoGP",  name:"GP Australia",         circuit:"Phillip Island",               ts:Date.UTC(2026,9,25,3,0,0)  },
  { key:"nascar_talla",emoji:"🏁", series:"NASCAR", name:"YellaWood 500",        circuit:"Talladega Superspeedway",      ts:Date.UTC(2026,9,25,19,0,0) , ronda:"TAL2" },
  { key:"f1_mex",     emoji:"🏎️", series:"F1",      name:"GP México",           circuit:"Autódromo Hermanos Rodríguez", ts:Date.UTC(2026,10,1,20,0,0) },
  { key:"motogp_mys", emoji:"🏍️", series:"MotoGP",  name:"GP Malasia",           circuit:"Sepang Int. Circuit",          ts:Date.UTC(2026,10,1,6,0,0)  },
  { key:"nascar_mar", emoji:"🏁", series:"NASCAR",  name:"NASCAR Martinsville",  circuit:"Martinsville Speedway",        ts:Date.UTC(2026,10,1,19,0,0) , ronda:"MAR2" },
  { key:"f1_bra",     emoji:"🏎️", series:"F1",      name:"GP Brasil",            circuit:"Autódromo José Carlos Pace",   ts:Date.UTC(2026,10,8,17,0,0) },
  { key:"motogp_qat", emoji:"🏍️", series:"MotoGP",  name:"GP Qatar",             circuit:"Lusail Int. Circuit",          ts:Date.UTC(2026,10,8,17,0,0) },
  { key:"nascar_home",emoji:"🏆", series:"NASCAR",  name:"NASCAR Championship",  circuit:"Homestead-Miami Speedway",     ts:Date.UTC(2026,10,8,19,30,0)},
  { key:"wec_mon",    emoji:"🏆", series:"FIA WEC", name:"6H Monza (Final)",     circuit:"Autodromo Nazionale Monza",    ts:Date.UTC(2026,10,8,12,0,0) },
  { key:"f1_lv",      emoji:"✨", series:"F1",      name:"GP Las Vegas",         circuit:"Las Vegas Strip Circuit",      ts:Date.UTC(2026,10,22,6,0,0) },
  { key:"motogp_por", emoji:"🏍️", series:"MotoGP",  name:"GP Portugal",          circuit:"Autódromo Int. do Algarve",    ts:Date.UTC(2026,10,22,14,0,0)},
  { key:"f1_qat",     emoji:"🏎️", series:"F1",      name:"GP Qatar",             circuit:"Lusail Int. Circuit",          ts:Date.UTC(2026,10,29,17,0,0) },
  { key:"motogp_val", emoji:"🏆", series:"MotoGP",  name:"GP Valencia (Final)",  circuit:"Circuit Ricardo Tormo",        ts:Date.UTC(2026,10,29,13,0,0) },
  { key:"f1_adu",     emoji:"🏁", series:"F1",      name:"GP Abu Dhabi (Final)", circuit:"Yas Marina Circuit",           ts:Date.UTC(2026,11,6,13,0,0) },

  // ── Categorías de apoyo (ago-dic 2026) ────────────────────────────────────
  // Comparten circuito y fin de semana con la cabeza de cartel de arriba —
  // mismo `circuit` exacto a propósito, es lo que usa Calendar.jsx para saber
  // qué eventos "comparten fin de semana". Solo se incluyen los fines de
  // semana donde esa categoría de apoyo corre de verdad en 2026 (p.ej. F2/F3
  // NO corren en Países Bajos, Singapur, EEUU, México ni Brasil ese año, y F3
  // termina su temporada en Madrid en septiembre) — antes había entradas
  // inventadas para fines de semana donde esa categoría no compite realmente.
  { key:"psc_ned", emoji:"🏎️", series:"Porsche Supercup", name:"Porsche Supercup Países Bajos", circuit:"Circuit Zandvoort", ts:Date.UTC(2026,7,23,11,0,0) },
  { key:"moto2_ara", emoji:"🏍️", series:"Moto2", name:"Moto2 Aragón", circuit:"MotorLand Aragón",  ts:Date.UTC(2026,7,30,10,15,0) },
  { key:"moto3_ara", emoji:"🏍️", series:"Moto3", name:"Moto3 Aragón", circuit:"MotorLand Aragón",  ts:Date.UTC(2026,7,30,9,0,0)  },
  { key:"f2_ita",  emoji:"🏎️", series:"F2", name:"F2 Italia",  circuit:"Autodromo Nazionale Monza", ts:Date.UTC(2026,8,6,10,0,0) },
  { key:"f3_ita",  emoji:"🏎️", series:"F3", name:"F3 Italia",  circuit:"Autodromo Nazionale Monza", ts:Date.UTC(2026,8,6,8,0,0)  },
  { key:"psc_ita", emoji:"🏎️", series:"Porsche Supercup", name:"Porsche Supercup Italia", circuit:"Autodromo Nazionale Monza", ts:Date.UTC(2026,8,6,11,0,0) },
  { key:"f2_esp",  emoji:"🏎️", series:"F2", name:"F2 España (Madrid)", circuit:"Madring, Madrid", ts:Date.UTC(2026,8,13,10,0,0) },
  { key:"f3_esp",  emoji:"🏎️", series:"F3", name:"F3 España (Madrid) (Final)", circuit:"Madring, Madrid", ts:Date.UTC(2026,8,13,8,0,0) },
  { key:"moto2_smr", emoji:"🏍️", series:"Moto2", name:"Moto2 San Marino", circuit:"Misano World Circuit", ts:Date.UTC(2026,8,13,10,15,0) },
  { key:"moto3_smr", emoji:"🏍️", series:"Moto3", name:"Moto3 San Marino", circuit:"Misano World Circuit", ts:Date.UTC(2026,8,13,9,0,0)  },
  { key:"moto2_aut", emoji:"🏍️", series:"Moto2", name:"Moto2 Austria", circuit:"Red Bull Ring", ts:Date.UTC(2026,8,20,10,15,0) },
  { key:"moto3_aut", emoji:"🏍️", series:"Moto3", name:"Moto3 Austria", circuit:"Red Bull Ring", ts:Date.UTC(2026,8,20,9,0,0)  },
  { key:"f2_aze",  emoji:"🏎️", series:"F2", name:"F2 Azerbaiyán", circuit:"Baku City Circuit", ts:Date.UTC(2026,8,26,9,0,0) },
  { key:"moto2_jpn", emoji:"🏍️", series:"Moto2", name:"Moto2 Japón", circuit:"Mobility Resort Motegi", ts:Date.UTC(2026,9,4,3,15,0) },
  { key:"moto3_jpn", emoji:"🏍️", series:"Moto3", name:"Moto3 Japón", circuit:"Mobility Resort Motegi", ts:Date.UTC(2026,9,4,2,0,0)  },
  { key:"moto2_idn", emoji:"🏍️", series:"Moto2", name:"Moto2 Indonesia", circuit:"Mandalika Circuit", ts:Date.UTC(2026,9,11,4,15,0) },
  { key:"moto3_idn", emoji:"🏍️", series:"Moto3", name:"Moto3 Indonesia", circuit:"Mandalika Circuit", ts:Date.UTC(2026,9,11,3,0,0)  },
  { key:"moto2_aus", emoji:"🏍️", series:"Moto2", name:"Moto2 Australia", circuit:"Phillip Island", ts:Date.UTC(2026,9,25,1,15,0) },
  { key:"moto3_aus", emoji:"🏍️", series:"Moto3", name:"Moto3 Australia", circuit:"Phillip Island", ts:Date.UTC(2026,9,25,0,0,0)  },
  { key:"moto2_mys", emoji:"🏍️", series:"Moto2", name:"Moto2 Malasia", circuit:"Sepang Int. Circuit", ts:Date.UTC(2026,10,1,4,15,0) },
  { key:"moto3_mys", emoji:"🏍️", series:"Moto3", name:"Moto3 Malasia", circuit:"Sepang Int. Circuit", ts:Date.UTC(2026,10,1,3,0,0)  },
  { key:"moto2_qat", emoji:"🏍️", series:"Moto2", name:"Moto2 Qatar", circuit:"Lusail Int. Circuit", ts:Date.UTC(2026,10,8,15,15,0) },
  { key:"moto3_qat", emoji:"🏍️", series:"Moto3", name:"Moto3 Qatar", circuit:"Lusail Int. Circuit", ts:Date.UTC(2026,10,8,14,0,0)  },
  { key:"moto2_por", emoji:"🏍️", series:"Moto2", name:"Moto2 Portugal", circuit:"Autódromo Int. do Algarve", ts:Date.UTC(2026,10,22,12,15,0) },
  { key:"moto3_por", emoji:"🏍️", series:"Moto3", name:"Moto3 Portugal", circuit:"Autódromo Int. do Algarve", ts:Date.UTC(2026,10,22,11,0,0)  },
  { key:"f2_qat",  emoji:"🏎️", series:"F2", name:"F2 Qatar", circuit:"Lusail Int. Circuit", ts:Date.UTC(2026,10,29,14,0,0) },
  { key:"moto2_val", emoji:"🏍️", series:"Moto2", name:"Moto2 Valencia (Final)", circuit:"Circuit Ricardo Tormo", ts:Date.UTC(2026,10,29,11,15,0) },
  { key:"moto3_val", emoji:"🏍️", series:"Moto3", name:"Moto3 Valencia (Final)", circuit:"Circuit Ricardo Tormo", ts:Date.UTC(2026,10,29,10,0,0)  },
  { key:"f2_adu",  emoji:"🏎️", series:"F2", name:"F2 Abu Dhabi (Final)", circuit:"Yas Marina Circuit", ts:Date.UTC(2026,11,6,10,0,0) },

  // ── Categorías añadidas 2026-08-16 (ver seriesKeys.js/standings.js) ───────
  // IndyNXT: comparte fin de semana con IndyCar en Milwaukee (30 ago) y Laguna
  // Seca (final, dobleheader — solo el domingo lleva cabeza de cartel aquí).
  { key:"indynxt_mil", emoji:"🏆", series:"IndyNXT", name:"IndyNXT Milwaukee", circuit:"Milwaukee Mile, Wisconsin", ts:Date.UTC(2026,7,30,17,0,0) },
  { key:"indynxt_lag", emoji:"🏆", series:"IndyNXT", name:"IndyNXT Laguna Seca (Final)", circuit:"WeatherTech Raceway Laguna Seca", ts:Date.UTC(2026,8,6,16,0,0) },

  { key:"motoamerica_cota", emoji:"🏍️", series:"MotoAmerica", name:"MotoAmerica COTA", circuit:"Circuit of the Americas", ts:Date.UTC(2026,8,13,20,0,0) },
  { key:"motoamerica_njmp", emoji:"🏆", series:"MotoAmerica", name:"MotoAmerica New Jersey (Final)", circuit:"New Jersey Motorsports Park", ts:Date.UTC(2026,8,27,19,0,0) },

  { key:"bsb_cad",  emoji:"🏍️", series:"BSB", name:"BSB Cadwell Park", circuit:"Cadwell Park, Lincolnshire", ts:Date.UTC(2026,7,30,12,0,0) },
  { key:"bsb_ass",  emoji:"🏍️", series:"BSB", name:"BSB Showdown — Assen", circuit:"TT Circuit Assen", ts:Date.UTC(2026,8,20,12,0,0) },
  { key:"bsb_don",  emoji:"🏍️", series:"BSB", name:"BSB Showdown — Donington Park", circuit:"Donington Park (GP Circuit)", ts:Date.UTC(2026,9,4,12,0,0), ronda:"DON21" },
  { key:"bsb_brh",  emoji:"🏆", series:"BSB", name:"BSB Brands Hatch (Final)", circuit:"Brands Hatch (GP Circuit)", ts:Date.UTC(2026,9,18,12,0,0), ronda:"BRH21" },

  { key:"supergt_suz", emoji:"🏎️", series:"SuperGT", name:"Super GT Suzuka", circuit:"Suzuka Circuit", ts:Date.UTC(2026,7,23,5,0,0) },
  { key:"supergt_sugo",emoji:"🏎️", series:"SuperGT", name:"Super GT Sugo", circuit:"Sportsland Sugo", ts:Date.UTC(2026,8,20,5,0,0) },
  { key:"supergt_aut", emoji:"🏎️", series:"SuperGT", name:"Super GT Autopolis", circuit:"Autopolis", ts:Date.UTC(2026,9,18,5,0,0) },
  { key:"supergt_mot", emoji:"🏆", series:"SuperGT", name:"Super GT Motegi (Final)", circuit:"Mobility Resort Motegi", ts:Date.UTC(2026,10,8,5,0,0) },

  // Asian LMS: la próxima temporada (2026-27) empieza en noviembre, trasladada
  // entera a Europa por primera vez — ver nota en standings.js.
  { key:"asianlms_lecastellet", emoji:"⏱️", series:"AsianLMS", name:"Asian LMS Paul Ricard", circuit:"Circuit Paul Ricard, FR", ts:Date.UTC(2026,10,15,13,0,0) },

  // Xfinity y Trucks comparten circuito y fin de semana con las carreras de
  // NASCAR Cup ya presentes arriba — mismo `circuit` exacto a propósito.
  { key:"xfinity_day", emoji:"🏁", series:"Xfinity", name:"Winn-Dixie 250", circuit:"Daytona International Speedway", ts:Date.UTC(2026,7,28,23,0,0), ronda:"DAY2" },
  { key:"trucks_nha",  emoji:"🛻", series:"Trucks", name:"Team EJP 175", circuit:"New Hampshire Motor Speedway", ts:Date.UTC(2026,7,22,18,0,0) },
  { key:"xfinity_darl",emoji:"🏁", series:"Xfinity", name:"Fleetio 200", circuit:"Darlington Raceway", ts:Date.UTC(2026,8,5,22,0,0), ronda:"DAR2" },
  { key:"xfinity_wwt", emoji:"🏁", series:"Xfinity", name:"Nu Way 225", circuit:"World Wide Technology Raceway", ts:Date.UTC(2026,8,12,19,0,0), ronda:"GTW" },
  { key:"trucks_bri",  emoji:"🛻", series:"Trucks", name:"UNOH 250", circuit:"Bristol Motor Speedway", ts:Date.UTC(2026,8,17,23,0,0), ronda:"BRI2" },
  { key:"xfinity_bri", emoji:"🏁", series:"Xfinity", name:"Food City 300", circuit:"Bristol Motor Speedway", ts:Date.UTC(2026,8,18,23,0,0), ronda:"BRI2" },
  { key:"trucks_kan",  emoji:"🛻", series:"Trucks", name:"Race to Stop Suicide 200", circuit:"Kansas Speedway", ts:Date.UTC(2026,8,26,19,0,0) },
  { key:"xfinity_lv",  emoji:"🏁", series:"Xfinity", name:"Focused Health 302", circuit:"Las Vegas Motor Speedway", ts:Date.UTC(2026,9,3,21,0,0), ronda:"LVS2" },
  { key:"trucks_cha",  emoji:"🛻", series:"Trucks", name:"Ecosave 250", circuit:"Charlotte Motor Speedway (ROVAL)", ts:Date.UTC(2026,9,9,23,0,0), ronda:"CLT2" },
  { key:"xfinity_cha", emoji:"🏁", series:"Xfinity", name:"Blue Cross NC 250", circuit:"Charlotte Motor Speedway (ROVAL)", ts:Date.UTC(2026,9,10,18,0,0), ronda:"CLT2" },
  { key:"trucks_phx",  emoji:"🛻", series:"Trucks", name:"Truck Playoff Race", circuit:"Phoenix Raceway", ts:Date.UTC(2026,9,17,2,0,0) },
  { key:"xfinity_phx", emoji:"🏁", series:"Xfinity", name:"O'Reilly Playoff Race", circuit:"Phoenix Raceway", ts:Date.UTC(2026,9,17,21,0,0), ronda:"PHO2" },
  { key:"trucks_talla",emoji:"🛻", series:"Trucks", name:"Love's RV Stop 225", circuit:"Talladega Superspeedway", ts:Date.UTC(2026,9,23,23,0,0) },
  { key:"xfinity_talla",emoji:"🏁", series:"Xfinity", name:"The Progress Group 250", circuit:"Talladega Superspeedway", ts:Date.UTC(2026,9,24,18,0,0), ronda:"TAL2" },
  { key:"trucks_mar",  emoji:"🛻", series:"Trucks", name:"Truck Playoff Race", circuit:"Martinsville Speedway", ts:Date.UTC(2026,9,30,23,0,0) },
  { key:"xfinity_mar", emoji:"🏁", series:"Xfinity", name:"O'Reilly Playoff Race", circuit:"Martinsville Speedway", ts:Date.UTC(2026,9,31,18,0,0), ronda:"MAR2" },
  { key:"trucks_home", emoji:"🏆", series:"Trucks", name:"Truck Championship (Final)", circuit:"Homestead-Miami Speedway", ts:Date.UTC(2026,10,6,23,0,0) },
  { key:"xfinity_home",emoji:"🏆", series:"Xfinity", name:"O'Reilly Series Championship (Final)", circuit:"Homestead-Miami Speedway", ts:Date.UTC(2026,10,7,18,0,0) },

  // ── Rondas que faltaban de ocho categorías (añadidas 2026-08-26) ─────────
  // Estas series tenían una sola carrera en todo el fichero, de junio o julio:
  // el calendario se les acababa a mitad de temporada. Fechas de los
  // calendarios oficiales 2026; la hora sigue siendo la franja habitual del
  // circuito, como en el resto del fichero.
  { key:"sc_bend",       emoji:"🏁", series:"Supercars",            name:"The Bend 500",                   circuit:"The Bend Motorsport Park, SA",       ts:Date.UTC(2026,8,13,4,30,0) },
  { key:"sc_bath",       emoji:"🏆", series:"Supercars",            name:"Bathurst 1000",                  circuit:"Mount Panorama, Bathurst",           ts:Date.UTC(2026,9,11,0,15,0) },
  { key:"sc_gold",       emoji:"🏁", series:"Supercars",            name:"Gold Coast 500",                 circuit:"Surfers Paradise, QLD",              ts:Date.UTC(2026,9,25,4,45,0) },
  { key:"sc_sand",       emoji:"🏁", series:"Supercars",            name:"Sandown 500",                    circuit:"Sandown Raceway, VIC",               ts:Date.UTC(2026,10,8,3,0,0) },
  { key:"sc_adel",       emoji:"🏆", series:"Supercars",            name:"Adelaide Grand Final",           circuit:"Adelaide Street Circuit, SA",        ts:Date.UTC(2026,10,29,4,30,0) },
  { key:"imsa_indy",     emoji:"⏱️", series:"IMSA",                 name:"Battle on the Bricks",           circuit:"Indianapolis Motor Speedway",        ts:Date.UTC(2026,8,20,17,10,0) },
  { key:"imsa_atl",      emoji:"🏆", series:"IMSA",                 name:"Motul Petit Le Mans",            circuit:"Michelin Raceway Road Atlanta",      ts:Date.UTC(2026,9,3,15,40,0) },
  { key:"sf_fuji1",      emoji:"🏎️", series:"Super Formula",        name:"Ronda Fuji · Carrera 1",         circuit:"Fuji Speedway, Japón",               ts:Date.UTC(2026,9,10,4,30,0), ronda:"FUJ2" },
  { key:"sf_fuji2",      emoji:"🏎️", series:"Super Formula",        name:"Ronda Fuji · Carrera 2",         circuit:"Fuji Speedway, Japón",               ts:Date.UTC(2026,9,11,4,30,0), ronda:"FUJ2" },
  { key:"sf_suz1",       emoji:"🏎️", series:"Super Formula",        name:"Ronda Suzuka · Carrera 1",       circuit:"Suzuka, Japón",                      ts:Date.UTC(2026,10,21,4,30,0), ronda:"SUZ2" },
  { key:"sf_suz2",       emoji:"🏆", series:"Super Formula",        name:"Ronda Suzuka · Final",           circuit:"Suzuka, Japón",                      ts:Date.UTC(2026,10,22,4,30,0), ronda:"SUZ2" },
  { key:"fa_cota",       emoji:"👑", series:"F1 Academy",           name:"F1 Academy Austin",              circuit:"Circuit of the Americas",            ts:Date.UTC(2026,9,24,17,0,0) },
  { key:"fa_vegas",      emoji:"🏆", series:"F1 Academy",           name:"F1 Academy Las Vegas",           circuit:"Las Vegas Strip Circuit",            ts:Date.UTC(2026,10,21,3,0,0) },
  { key:"rc_mis",        emoji:"🏍️", series:"Rookies Cup",          name:"Rookies Cup – Misano",           circuit:"Misano World Circuit",               ts:Date.UTC(2026,8,12,9,0,0) },
  { key:"rc_rbr",        emoji:"🏆", series:"Rookies Cup",          name:"Rookies Cup – Red Bull Ring",    circuit:"Red Bull Ring, Spielberg",           ts:Date.UTC(2026,8,19,9,0,0) },
  { key:"elms_sil",      emoji:"⏱️", series:"ELMS",                 name:"4h de Silverstone",              circuit:"Silverstone Circuit, GB",            ts:Date.UTC(2026,8,13,11,0,0) },
  { key:"elms_por",      emoji:"🏆", series:"ELMS",                 name:"4h de Portimão",                 circuit:"Algarve International Circuit",      ts:Date.UTC(2026,9,10,11,0,0) },
  { key:"frec_imo",      emoji:"🏎️", series:"FREC",                 name:"FREC – Imola",                   circuit:"Imola Circuit, Italia",              ts:Date.UTC(2026,8,6,10,0,0) },
  { key:"frec_hock",     emoji:"🏆", series:"FREC",                 name:"FREC – Hockenheim",              circuit:"Hockenheimring, Alemania",           ts:Date.UTC(2026,8,13,10,0,0) },
  { key:"gtws_nur",      emoji:"⏱️", series:"GT World Challenge",   name:"GTWS Nürburgring (Endurance)",   circuit:"Nürburgring, Alemania",              ts:Date.UTC(2026,7,30,10,0,0) },
  { key:"gtws_zan",      emoji:"🏎️", series:"GT World Challenge",   name:"GTWS Zandvoort (Sprint)",        circuit:"Circuit Zandvoort, NL",              ts:Date.UTC(2026,8,20,13,0,0) },
  { key:"gtws_bcn",      emoji:"🏎️", series:"GT World Challenge",   name:"GTWS Barcelona (Sprint)",        circuit:"Circuit de Barcelona-Catalunya",     ts:Date.UTC(2026,9,4,13,0,0) },
  { key:"gtws_por",      emoji:"🏆", series:"GT World Challenge",   name:"GTWS Portimão (Endurance)",      circuit:"Algarve International Circuit",      ts:Date.UTC(2026,9,17,10,0,0) },
];

export const UPCOMING_RACES = [...RACES_MANUAL, ...CALENDARIO_AUTO.carreras];

export const EVENTS = [
  { id:1,  flag:"🇲🇨", name:"GP Mónaco",            cat:"F1",     circuit:"Circuit de Monaco",              day:"07", mon:"JUN", ts: new Date("2026-06-07T13:00:00Z").getTime() },
  { id:2,  flag:"🇲🇨", name:"Monaco F2 Feature",     cat:"F2",     circuit:"Circuit de Monaco",              day:"07", mon:"JUN", ts: new Date("2026-06-07T09:30:00Z").getTime() },
  { id:3,  flag:"🇲🇨", name:"Monaco F3 Feature",     cat:"F3",     circuit:"Circuit de Monaco",              day:"07", mon:"JUN", ts: new Date("2026-06-07T07:50:00Z").getTime() },
  { id:4,  flag:"🇭🇺", name:"GP Hungría MotoGP",     cat:"MotoGP", circuit:"Balaton Park Circuit",           day:"07", mon:"JUN", ts: new Date("2026-06-07T12:00:00Z").getTime() },
  { id:5,  flag:"🇭🇺", name:"Hungary Moto2",          cat:"Moto2",  circuit:"Balaton Park Circuit",           day:"07", mon:"JUN", ts: new Date("2026-06-07T10:15:00Z").getTime() },
  { id:6,  flag:"🇭🇺", name:"Hungary Moto3",          cat:"Moto3",  circuit:"Balaton Park Circuit",           day:"07", mon:"JUN", ts: new Date("2026-06-07T08:30:00Z").getTime() },
  { id:7,  flag:"🇺🇸", name:"FireKeepers Casino 400", cat:"NASCAR", circuit:"Michigan Int. Speedway",         day:"07", mon:"JUN", ts: new Date("2026-06-07T19:00:00Z").getTime() },
  { id:8,  flag:"🇺🇸", name:"Gateway IndyCar",         cat:"IndyCar","circuit":"World Wide Technology Raceway", day:"08", mon:"JUN", ts: new Date("2026-06-08T01:00:00Z").getTime() },
  { id:9,  flag:"🇩🇪", name:"Nürburgring 24H",         cat:"GTWS",   circuit:"Nürburgring-Nordschleife",       day:"20", mon:"JUN", ts: new Date("2026-06-20T10:00:00Z").getTime() },
  { id:10, flag:"🇦🇹", name:"GP Austria F1",           cat:"F1",     circuit:"Red Bull Ring",                 day:"28", mon:"JUN", ts: new Date("2026-06-28T13:00:00Z").getTime() },
  { id:11, flag:"🇦🇹", name:"Austria F2/F3",           cat:"F2",     circuit:"Red Bull Ring",                 day:"28", mon:"JUN", ts: new Date("2026-06-28T09:00:00Z").getTime() },
  { id:12, flag:"🇬🇧", name:"GP Gran Bretaña F1",      cat:"F1",     circuit:"Silverstone",                   day:"05", mon:"JUL", ts: new Date("2026-07-05T14:00:00Z").getTime() },
  { id:13, flag:"🇬🇧", name:"Silverstone F2/F3",       cat:"F2",     circuit:"Silverstone",                   day:"05", mon:"JUL", ts: new Date("2026-07-05T10:00:00Z").getTime() },
  { id:14, flag:"🇲🇨", name:"Porsche Supercup Monaco", cat:"PorscheCup",circuit:"Circuit de Monaco",            day:"07", mon:"JUN", ts: new Date("2026-06-07T08:00:00Z").getTime() },
  { id:15, flag:"🇲🇨", name:"F1 Academy Monaco",       cat:"F1Academy",circuit:"Circuit de Monaco",            day:"07", mon:"JUN", ts: new Date("2026-06-07T06:30:00Z").getTime() },
  { id:16, flag:"🇪🇸", name:"Red Bull Rookies Jerez",  cat:"RookiesCup",circuit:"Circuito de Jerez",           day:"25", mon:"ABR", ts: new Date("2026-04-25T10:00:00Z").getTime() },
  { id:17, flag:"🇳🇱", name:"WorldSBK Donington",      cat:"WorldSBK", circuit:"Donington Park",               day:"07", mon:"JUN", ts: new Date("2026-06-07T11:00:00Z").getTime() },
  { id:18, flag:"🇩🇪", name:"Formula E Berlín",        cat:"FormulaE", circuit:"Tempelhof Airport",             day:"21", mon:"JUN", ts: new Date("2026-06-21T13:00:00Z").getTime() },
];

export const CAL_EVENTS = {
  // ── ENERO ──────────────────────────────────────────────────────────────────
  "2026-01-11": [{ name:"WorldSBK Phillip Island Ronda 1", cat:"WorldSBK" }],
  "2026-01-17": [{ name:"Daytona 24H", cat:"GTWS" }],
  "2026-01-18": [{ name:"WorldSBK Phillip Island Ronda 1 R2", cat:"WorldSBK" }],
  "2026-01-24": [{ name:"Rolex 24 Daytona", cat:"WEC" }],
  "2026-01-25": [{ name:"Daytona 500 Clasificación", cat:"NASCAR" }],

  // ── FEBRERO ────────────────────────────────────────────────────────────────
  "2026-02-01": [{ name:"Daytona 500 🏆", cat:"NASCAR" },
                 { name:"Formula E São Paulo E-Prix", cat:"FormulaE" }],
  "2026-02-08": [{ name:"NASCAR Clash at Bowman Gray", cat:"NASCAR" }],
  "2026-02-15": [{ name:"NASCAR Phoenix 500", cat:"NASCAR" },
                 { name:"F1 Pre-Temporada Test", cat:"F1" }],
  "2026-02-22": [{ name:"Formula E Mexico E-Prix", cat:"FormulaE" },
                 { name:"WorldSBK Phillip Island Ronda 2", cat:"WorldSBK" }],

  // ── MARZO ──────────────────────────────────────────────────────────────────
  "2026-03-01": [{ name:"NASCAR Las Vegas 400", cat:"NASCAR" },
                 { name:"Formula E São Paulo E-Prix 2", cat:"FormulaE" }],
  "2026-03-08": [{ name:"IndyCar St. Petersburg", cat:"IndyCar" },
                 { name:"NASCAR Phoenix 400", cat:"NASCAR" }],
  "2026-03-15": [{ name:"F1 GP Bahrain 🏁", cat:"F1" },
                 { name:"Formula E Punta del Este", cat:"FormulaE" }],
  "2026-03-22": [{ name:"F1 GP Arabia Saudí", cat:"F1" },
                 { name:"NASCAR Bristol Dirt", cat:"NASCAR" }],
  "2026-03-29": [{ name:"WorldSBK Aragón Ronda 3", cat:"WorldSBK" },
                 { name:"IndyCar Texas", cat:"IndyCar" }],

  // ── ABRIL ──────────────────────────────────────────────────────────────────
  "2026-04-05": [{ name:"F1 GP Australia 🦘", cat:"F1" },
                 { name:"NASCAR Richmond 400", cat:"NASCAR" }],
  "2026-04-12": [{ name:"MotoGP GP Qatar", cat:"MotoGP" },
                 { name:"Moto2 Qatar", cat:"Moto2" },
                 { name:"Moto3 Qatar", cat:"Moto3" },
                 { name:"IndyCar Long Beach", cat:"IndyCar" }],
  "2026-04-19": [{ name:"F1 GP Japón 🗾", cat:"F1" },
                 { name:"Formula E Miami E-Prix", cat:"FormulaE" }],
  "2026-04-26": [{ name:"MotoGP GP Tailandia", cat:"MotoGP" },
                 { name:"Moto2 Tailandia", cat:"Moto2" },
                 { name:"Moto3 Tailandia", cat:"Moto3" },
                 { name:"WorldSBK Assen Ronda 4", cat:"WorldSBK" },
                 { name:"NASCAR Talladega 500", cat:"NASCAR" }],

  // ── MAYO ───────────────────────────────────────────────────────────────────
  "2026-05-03": [{ name:"F1 GP China 🇨🇳", cat:"F1" },
                 { name:"China F2/F3", cat:"F2" },
                 { name:"Formula E Berlín E-Prix", cat:"FormulaE" }],
  "2026-05-10": [{ name:"F1 GP Miami 🌴", cat:"F1" },
                 { name:"Miami F2/F3", cat:"F2" }],
  "2026-05-16": [{ name:"NASCAR All-Star Race", cat:"NASCAR" }],
  "2026-05-17": [{ name:"MotoGP GP España (Jerez)", cat:"MotoGP" },
                 { name:"Moto2 Jerez", cat:"Moto2" },
                 { name:"Moto3 Jerez", cat:"Moto3" },
                 { name:"WEC 6H Spa", cat:"WEC" }],
  "2026-05-24": [{ name:"🏆 Indianapolis 500", cat:"IndyCar" },
                 { name:"NASCAR Coca-Cola 600", cat:"NASCAR" }],
  "2026-05-30": [{ name:"WEC 24H Le Mans 🏁", cat:"WEC" },
                 { name:"Formula E Madrid E-Prix", cat:"FormulaE" }],
  "2026-05-31": [{ name:"WEC 24H Le Mans (carrera)", cat:"WEC" },
                 { name:"MotoGP GP Francia (Le Mans)", cat:"MotoGP" },
                 { name:"Moto2 Francia", cat:"Moto2" },
                 { name:"Moto3 Francia", cat:"Moto3" }],

  // ── JUNIO ──────────────────────────────────────────────────────────────────
  "2026-06-06": [{ name:"Monaco Clasif.", cat:"F1" },
                 { name:"Monaco F2/F3 Sprint", cat:"F2" },
                 { name:"Porsche Supercup Monaco", cat:"PorscheCup" }],
  "2026-06-07": [{ name:"F1 GP Mónaco 🇲🇨", cat:"F1" },
                 { name:"Monaco F2", cat:"F2" },
                 { name:"Monaco F3", cat:"F3" }],
  "2026-06-13": [{ name:"NASCAR Iowa 400", cat:"NASCAR" },
                 { name:"Formula E Jakarta E-Prix", cat:"FormulaE" }],
  "2026-06-14": [{ name:"MotoGP GP Italia (Mugello)", cat:"MotoGP" },
                 { name:"Moto2 Mugello", cat:"Moto2" },
                 { name:"Moto3 Mugello", cat:"Moto3" },
                 { name:"WorldSBK Misano Ronda 5", cat:"WorldSBK" }],
  "2026-06-19": [{ name:"F1 GP España 🇪🇸", cat:"F1" },
                 { name:"Barcelona F2/F3", cat:"F2" }],
  "2026-06-20": [{ name:"Nürburgring 24H", cat:"GTWS" }],
  "2026-06-21": [{ name:"F1 GP Canadá 🍁", cat:"F1" },
                 { name:"IndyCar Road America", cat:"IndyCar" }],
  "2026-06-28": [{ name:"F1 GP Austria 🇦🇹", cat:"F1" },
                 { name:"Austria F2/F3", cat:"F2" },
                 { name:"Porsche Supercup Austria", cat:"PorscheCup" }],

  // ── JULIO ──────────────────────────────────────────────────────────────────
  "2026-07-05": [{ name:"F1 GP Gran Bretaña 🇬🇧", cat:"F1" },
                 { name:"Silverstone F2/F3", cat:"F2" },
                 { name:"MotoGP GP Países Bajos (Assen)", cat:"MotoGP" },
                 { name:"Moto2 Assen", cat:"Moto2" },
                 { name:"Moto3 Assen", cat:"Moto3" }],
  "2026-07-11": [{ name:"NASCAR Quaker State 400", cat:"NASCAR" },
                 { name:"DTM Norisring Ronda 3", cat:"DTM" }],
  "2026-07-12": [{ name:"Paul Ricard GT", cat:"GTWS" },
                 { name:"MotoGP GP Alemania (Sachsenring)", cat:"MotoGP" },
                 { name:"Moto2 Sachsenring", cat:"Moto2" },
                 { name:"Moto3 Sachsenring", cat:"Moto3" }],
  "2026-07-19": [{ name:"F1 GP Hungría 🇭🇺", cat:"F1" },
                 { name:"Hungary F2/F3", cat:"F2" },
                 { name:"MotoGP GP Hungría", cat:"MotoGP" },
                 { name:"Indy 500 Re-run / Iowa", cat:"IndyCar" }],
  "2026-07-26": [{ name:"MotoGP Dutch TT Assen", cat:"MotoGP" },
                 { name:"Moto2 Assen", cat:"Moto2" },
                 { name:"Moto3 Assen", cat:"Moto3" },
                 { name:"NASCAR Brickyard 400", cat:"NASCAR" },
                 { name:"WorldSBK Donington Ronda 6", cat:"WorldSBK" }],

  // ── AGOSTO ─────────────────────────────────────────────────────────────────
  // (revisado 2026-08-15 — ver nota en UPCOMING_RACES arriba)
  "2026-08-15": [{ name:"NASCAR Cook Out 400 (Richmond)", cat:"NASCAR" }],
  "2026-08-16": [{ name:"DTM Nürburgring", cat:"DTM" },
                 { name:"IndyCar Markham", cat:"IndyCar" }],
  "2026-08-23": [{ name:"F1 GP Países Bajos 🇳🇱", cat:"F1" },
                 { name:"NASCAR New Hampshire", cat:"NASCAR" },
                 { name:"Trucks New Hampshire", cat:"Trucks" },
                 { name:"IndyCar Washington D.C.", cat:"IndyCar" },
                 { name:"Porsche Supercup Países Bajos", cat:"PorscheCup" },
                 { name:"Super GT Suzuka", cat:"SuperGT" }],
  "2026-08-29": [{ name:"NASCAR Coke Zero Sugar 400 (Daytona)", cat:"NASCAR" },
                 { name:"Xfinity Winn-Dixie 250 (Daytona)", cat:"Xfinity" },
                 { name:"IndyCar Milwaukee 1", cat:"IndyCar" }],
  "2026-08-30": [{ name:"MotoGP GP Aragón", cat:"MotoGP" },
                 { name:"Aragón Moto2", cat:"Moto2" },
                 { name:"Aragón Moto3", cat:"Moto3" },
                 { name:"IndyCar Milwaukee 2", cat:"IndyCar" },
                 { name:"IndyNXT Milwaukee", cat:"IndyNXT" },
                 { name:"BSB Cadwell Park", cat:"BSB" }],

  // ── SEPTIEMBRE ─────────────────────────────────────────────────────────────
  "2026-09-06": [{ name:"F1 GP Italia 🇮🇹", cat:"F1" },
                 { name:"Monza F2/F3", cat:"F2" },
                 { name:"Porsche Supercup Monza", cat:"PorscheCup" },
                 { name:"NASCAR Southern 500 (Darlington)", cat:"NASCAR" },
                 { name:"IndyCar Championship 🏆 (Laguna Seca)", cat:"IndyCar" },
                 { name:"WEC Lone Star Le Mans (COTA)", cat:"WEC" },
                 { name:"WorldSBK Magny-Cours", cat:"WorldSBK" },
                 { name:"IndyNXT Laguna Seca (Final) 🏆", cat:"IndyNXT" }],
  "2026-09-13": [{ name:"F1 GP España 🇪🇸 (Madrid)", cat:"F1" },
                 { name:"España F2/F3 (Final F3) 🏆", cat:"F2" },
                 { name:"MotoGP GP San Marino (Misano)", cat:"MotoGP" },
                 { name:"Misano Moto2", cat:"Moto2" },
                 { name:"Misano Moto3", cat:"Moto3" },
                 { name:"NASCAR Illinois (WWT Raceway)", cat:"NASCAR" },
                 { name:"Xfinity Nu Way 225 (WWT Raceway)", cat:"Xfinity" },
                 { name:"DTM Sachsenring", cat:"DTM" },
                 { name:"MotoAmerica COTA", cat:"MotoAmerica" }],
  "2026-09-19": [{ name:"NASCAR Bristol Night Race", cat:"NASCAR" },
                 { name:"Xfinity Food City 300 (Bristol)", cat:"Xfinity" },
                 { name:"Trucks UNOH 250 (Bristol)", cat:"Trucks" }],
  "2026-09-20": [{ name:"MotoGP GP Austria (Red Bull Ring)", cat:"MotoGP" },
                 { name:"Austria Moto2", cat:"Moto2" },
                 { name:"Austria Moto3", cat:"Moto3" },
                 { name:"BSB Showdown — Assen", cat:"BSB" },
                 { name:"Super GT Sugo", cat:"SuperGT" }],
  "2026-09-26": [{ name:"F1 GP Azerbaiyán (Bakú)", cat:"F1" },
                 { name:"Bakú F2", cat:"F2" }],
  "2026-09-27": [{ name:"NASCAR Kansas", cat:"NASCAR" },
                 { name:"Trucks Kansas", cat:"Trucks" },
                 { name:"WEC 6H Fuji", cat:"WEC" },
                 { name:"WorldSBK Cremona", cat:"WorldSBK" },
                 { name:"MotoAmerica New Jersey (Final) 🏆", cat:"MotoAmerica" }],

  // ── OCTUBRE ────────────────────────────────────────────────────────────────
  "2026-10-04": [{ name:"F1 GP Baréin", cat:"F1" },
                 { name:"MotoGP GP Japón (Motegi)", cat:"MotoGP" },
                 { name:"Japón Moto2", cat:"Moto2" },
                 { name:"Japón Moto3", cat:"Moto3" },
                 { name:"NASCAR Las Vegas", cat:"NASCAR" },
                 { name:"Xfinity Focused Health 302 (Las Vegas)", cat:"Xfinity" },
                 { name:"BSB Showdown — Donington Park", cat:"BSB" }],
  "2026-10-11": [{ name:"F1 GP Singapur 🌃", cat:"F1" },
                 { name:"MotoGP GP Indonesia (Mandalika)", cat:"MotoGP" },
                 { name:"Moto2 Indonesia", cat:"Moto2" },
                 { name:"Moto3 Indonesia", cat:"Moto3" },
                 { name:"NASCAR Charlotte ROVAL", cat:"NASCAR" },
                 { name:"Xfinity Blue Cross NC 250 (Charlotte)", cat:"Xfinity" },
                 { name:"Trucks Ecosave 250 (Charlotte)", cat:"Trucks" },
                 { name:"WorldSBK Estoril", cat:"WorldSBK" },
                 { name:"DTM Hockenheim (Final) 🏆", cat:"DTM" }],
  "2026-10-18": [{ name:"NASCAR Phoenix", cat:"NASCAR" },
                 { name:"Xfinity O'Reilly Playoff Race (Phoenix)", cat:"Xfinity" },
                 { name:"Trucks Playoff Race (Phoenix)", cat:"Trucks" },
                 { name:"WEC 6H Barcelona", cat:"WEC" },
                 { name:"WorldSBK Jerez (Final) 🏆", cat:"WorldSBK" },
                 { name:"Super GT Autopolis", cat:"SuperGT" },
                 { name:"BSB Brands Hatch (Final) 🏆", cat:"BSB" }],
  "2026-10-25": [{ name:"F1 GP EEUU (Austin) 🤠", cat:"F1" },
                 { name:"MotoGP GP Australia (Phillip Island)", cat:"MotoGP" },
                 { name:"Australia Moto2", cat:"Moto2" },
                 { name:"Australia Moto3", cat:"Moto3" },
                 { name:"NASCAR YellaWood 500 (Talladega)", cat:"NASCAR" },
                 { name:"Xfinity The Progress Group 250 (Talladega)", cat:"Xfinity" },
                 { name:"Trucks Love's RV Stop 225 (Talladega)", cat:"Trucks" }],

  // ── NOVIEMBRE ──────────────────────────────────────────────────────────────
  "2026-11-01": [{ name:"F1 GP México 🇲🇽", cat:"F1" },
                 { name:"MotoGP GP Malasia (Sepang)", cat:"MotoGP" },
                 { name:"Moto2 Sepang", cat:"Moto2" },
                 { name:"Moto3 Sepang", cat:"Moto3" },
                 { name:"NASCAR Martinsville", cat:"NASCAR" },
                 { name:"Xfinity O'Reilly Playoff Race (Martinsville)", cat:"Xfinity" },
                 { name:"Trucks Playoff Race (Martinsville)", cat:"Trucks" }],
  "2026-11-08": [{ name:"F1 GP Brasil 🇧🇷", cat:"F1" },
                 { name:"MotoGP GP Qatar", cat:"MotoGP" },
                 { name:"Qatar Moto2", cat:"Moto2" },
                 { name:"Qatar Moto3", cat:"Moto3" },
                 { name:"NASCAR Championship 🏆 (Homestead)", cat:"NASCAR" },
                 { name:"Xfinity Championship (Final) 🏆", cat:"Xfinity" },
                 { name:"Trucks Championship (Final) 🏆", cat:"Trucks" },
                 { name:"WEC 6H Monza (Final) 🏆", cat:"WEC" },
                 { name:"Super GT Motegi (Final) 🏆", cat:"SuperGT" }],
  "2026-11-15": [{ name:"Asian LMS Paul Ricard (temporada 2026-27)", cat:"AsianLMS" }],
  "2026-11-22": [{ name:"F1 GP Las Vegas ✨", cat:"F1" },
                 { name:"MotoGP GP Portugal (Portimão)", cat:"MotoGP" },
                 { name:"Portugal Moto2", cat:"Moto2" },
                 { name:"Portugal Moto3", cat:"Moto3" }],
  "2026-11-29": [{ name:"F1 GP Qatar 🇶🇦", cat:"F1" },
                 { name:"Qatar F2", cat:"F2" },
                 { name:"MotoGP GP Valencia (Final) 🏆", cat:"MotoGP" },
                 { name:"Valencia Moto2 (Final) 🏆", cat:"Moto2" },
                 { name:"Valencia Moto3 (Final) 🏆", cat:"Moto3" }],

  // ── DICIEMBRE ──────────────────────────────────────────────────────────────
  "2026-12-06": [{ name:"F1 GP Abu Dhabi (Final) 🏁", cat:"F1" },
                 { name:"Abu Dhabi F2 (Final) 🏆", cat:"F2" }],
};

// Normaliza el nombre de serie de UPCOMING_RACES → código/clave usado en el resto
// de la app (sin espacios). Ej: "Formula E" → "FormulaE", "FIA WEC" → "WEC".
export const RACE_SERIES_KEY = {
  "FIA WEC":"WEC", "Formula E":"FormulaE", "F1 Academy":"F1Academy",
  "GT World Challenge":"GTWS", "Porsche Supercup":"PorscheCup",
  "Rookies Cup":"RookiesCup", "Super Formula":"SuperFormula",
};
export const normRaceSeries = (s) => RACE_SERIES_KEY[s] || s;

// Colores de serie: fuente única en design/tokens.js (series). Antes existía aquí
// una paleta CAL_CAT_COLORS propia con valores distintos para las mismas series
// (p.ej. F1 #e8000d aquí vs #ef4444 en tokens.js) — Calendar.jsx usa ahora
// directamente `series` de tokens.js.

