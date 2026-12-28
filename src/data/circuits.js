// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/circuits.js
//  Base de datos del Mapa Mundial de Circuitos. Consolida y deduplica los
//  puntos de circuitMap.js (51 entradas por serie) + searchData.js (longitud,
//  récord) en circuitos físicos únicos con categorías combinadas.
//
//  ⚠️ `image` y `website` quedan en null salvo que la entrada del circuito los
//  fije a mano: no se han inventado URLs de fotos ni páginas oficiales. La UI
//  oculta esos elementos cuando el campo está vacío, y cuando `image` está
//  vacío el mapa busca una foto en Wikipedia por el nombre del circuito (puede
//  fallar con topónimos ambiguos, p.ej. Albert Park). Para forzar una foto
//  concreta, añadir `image:"https://…"` en la entrada correspondiente.
// ════════════════════════════════════════════════════════════════════════════
import { series as seriesColor } from "../design/tokens.js";
import { CREDITOS_FOTO } from "./creditosFotos.js";

// Categorías disponibles (clave → etiqueta + color). El color viene siempre de
// tokens.js (fuente única) para que la misma serie se vea igual en todas las
// pantallas — antes esta tabla tenía sus propios valores, distintos de los de
// design/tokens.js para varias series (FormulaE, GTWS, DTM, Supercars...).
export const CATEGORIES = {
  F1:         { label:"Fórmula 1",         color:seriesColor.F1 },
  MotoGP:     { label:"MotoGP",            color:seriesColor.MotoGP },
  WorldSBK:   { label:"WorldSBK",          color:seriesColor.WorldSBK },
  IndyCar:    { label:"IndyCar",           color:seriesColor.IndyCar },
  NASCAR:     { label:"NASCAR",            color:seriesColor.NASCAR },
  FormulaE:   { label:"Formula E",         color:seriesColor.FormulaE },
  WEC:        { label:"WEC",               color:seriesColor.WEC },
  IMSA:       { label:"IMSA",              color:seriesColor.IMSA },
  GTWS:       { label:"GT World Challenge",color:seriesColor.GTWS },
  DTM:        { label:"DTM",               color:seriesColor.DTM },
  Supercars:  { label:"Supercars",         color:seriesColor.Supercars },
  SuperFormula:{ label:"Super Formula",    color:seriesColor.SuperFormula },
  ELMS:       { label:"ELMS",              color:seriesColor.ELMS },
  F4:         { label:"Formula 4",         color:seriesColor.F4 },
  PorscheCup: { label:"Porsche Cup",       color:seriesColor.PorscheCup },
};
// Nota: las series-soporte (F2, F3, F1Academy → fines de semana de F1;
// Moto2, Moto3, RookiesCup → fines de semana de MotoGP) corren en circuitos
// ya presentes en el mapa — no se listan como categorías propias para no
// duplicar los mismos marcadores con otra etiqueta.
// F4 y PorscheCup sí son categorías propias: sus campeonatos regionales corren
// en circuitos que ninguna otra serie del mapa visita (Vallelunga, Knutstorp,
// Oulton Park, Okayama...), así que sin ellas esos trazados no aparecerían.

// Etiquetas de tipo de circuito (no excluyentes con las series)
export const TYPE_TAGS = {
  Historico: { label:"Históricos",  color:"#f2ca50" },
  Callejero: { label:"Callejeros",  color:"#34d399" },
  Permanente:{ label:"Permanentes", color:"#94a3b8" },
};

// ── Fotos fijas de circuito ─────────────────────────────────────────────────
//  Por qué existe esta tabla: la búsqueda automática por nombre devuelve la
//  imagen de cabecera del artículo de Wikipedia, y en los circuitos esa imagen
//  es, por convención, un DIAGRAMA del trazado. De 131 fichas, 89 mostraban un
//  dibujo y 3 el logo de la empresa. Encima la app ya dibuja el trazado por su
//  cuenta, así que se enseñaba dos veces lo mismo.
//
//  Estas 20 son fotos de verdad, elegidas y comprobadas una a una. Diecisiete
//  salen de la serie SkySat de Planet Labs (satélite, el circuito entero, CC
//  BY-SA 4.0 vía Wikimedia Commons), que es la misma de Albert Park: así todas
//  comparten encuadre y estilo.
//
//  Se guarda la URL final del CDN en vez de consultar Wikipedia en cada carga:
//  no depende de que mañana cambien la imagen de cabecera del artículo.
export const FOTOS_CIRCUITO = {
  // Bahrain International Circuit, November 2, 2017 SkySat (cropped).jpg
  "bahrain": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Bahrain_International_Circuit%2C_November_2%2C_2017_SkySat_(cropped).jpg/500px-Bahrain_International_Circuit%2C_November_2%2C_2017_SkySat_(cropped).jpg",
  // Shanghai International Circuit, April 7, 2018 SkySat (rotated).jpg
  "shanghai": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Shanghai_International_Circuit%2C_April_7%2C_2018_SkySat_(rotated).jpg/500px-Shanghai_International_Circuit%2C_April_7%2C_2018_SkySat_(rotated).jpg",
  // Circuit de Monaco, April 1, 2018 SkySat (cropped).jpg
  "monaco": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Circuit_de_Monaco%2C_April_1%2C_2018_SkySat_(cropped).jpg/500px-Circuit_de_Monaco%2C_April_1%2C_2018_SkySat_(cropped).jpg",
  // Circuit Gilles-Villeneuve, May 29, 2018 SkySat (cropped).jpg
  "gilles-villeneuve": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Circuit_Gilles-Villeneuve%2C_May_29%2C_2018_SkySat_(cropped).jpg/500px-Circuit_Gilles-Villeneuve%2C_May_29%2C_2018_SkySat_(cropped).jpg",
  // Circuit de Barcelona-Catalunya, April 19, 2018 SkySat (cropped).jpg
  "catalunya": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/Circuit_de_Barcelona-Catalunya%2C_April_19%2C_2018_SkySat_(cropped).jpg/500px-Circuit_de_Barcelona-Catalunya%2C_April_19%2C_2018_SkySat_(cropped).jpg",
  // Red Bull Ring, April 18, 2018 SkySat.jpg
  "red-bull-ring": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Red_Bull_Ring%2C_April_18%2C_2018_SkySat.jpg/500px-Red_Bull_Ring%2C_April_18%2C_2018_SkySat.jpg",
  // Silverstone Circuit, July 2, 2018 SkySat (cropped).jpg
  "silverstone": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Silverstone_Circuit%2C_July_2%2C_2018_SkySat_(cropped).jpg/500px-Silverstone_Circuit%2C_July_2%2C_2018_SkySat_(cropped).jpg",
  // Hungaroring, April 28, 2018 SkySat (cropped).jpg
  "hungaroring": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/aa/Hungaroring%2C_April_28%2C_2018_SkySat_(cropped).jpg/500px-Hungaroring%2C_April_28%2C_2018_SkySat_(cropped).jpg",
  // Circuit de Spa-Francorchamps, April 22, 2018 SkySat (cropped).jpg
  "spa": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Circuit_de_Spa-Francorchamps%2C_April_22%2C_2018_SkySat_(cropped).jpg/500px-Circuit_de_Spa-Francorchamps%2C_April_22%2C_2018_SkySat_(cropped).jpg",
  // Autodromo Nazionale Monza, April 22, 2018 SkySat (cropped).jpg
  "monza": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Autodromo_Nazionale_Monza%2C_April_22%2C_2018_SkySat_(cropped).jpg/500px-Autodromo_Nazionale_Monza%2C_April_22%2C_2018_SkySat_(cropped).jpg",
  // Circuit of the Americas, April 22, 2018 SkySat (cropped2).jpg
  "cota": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Circuit_of_the_Americas%2C_April_22%2C_2018_SkySat_(cropped2).jpg/500px-Circuit_of_the_Americas%2C_April_22%2C_2018_SkySat_(cropped2).jpg",
  // Autódromo Hermanos Rodríguez, June 4, 2018 SkySat (cropped).jpg
  "hermanos-rodriguez": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Aut%C3%B3dromo_Hermanos_Rodr%C3%ADguez%2C_June_4%2C_2018_SkySat_(cropped).jpg/500px-Aut%C3%B3dromo_Hermanos_Rodr%C3%ADguez%2C_June_4%2C_2018_SkySat_(cropped).jpg",
  // Yas Marina Circuit, October 12, 2018 SkySat (cropped).jpg
  "yas-marina": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Yas_Marina_Circuit%2C_October_12%2C_2018_SkySat_(cropped).jpg/500px-Yas_Marina_Circuit%2C_October_12%2C_2018_SkySat_(cropped).jpg",
  // Suzuka International Racing Course, July 10, 2018 SkySat (cropped).jpg
  "suzuka": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Suzuka_International_Racing_Course%2C_July_10%2C_2018_SkySat_(cropped).jpg/500px-Suzuka_International_Racing_Course%2C_July_10%2C_2018_SkySat_(cropped).jpg",
  // Baku City Circuit, April 9, 2018 SkySat.jpg
  "baku": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Baku_City_Circuit%2C_April_9%2C_2018_SkySat.jpg/500px-Baku_City_Circuit%2C_April_9%2C_2018_SkySat.jpg",
  // Circuit Paul Ricard, April 22, 2018 SkySat (cropped).jpg
  "paul-ricard": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Circuit_Paul_Ricard%2C_April_22%2C_2018_SkySat_(cropped).jpg/500px-Circuit_Paul_Ricard%2C_April_22%2C_2018_SkySat_(cropped).jpg",
  // Hockenheimring, April 29, 2018 SkySat (cropped).jpg
  "hockenheim": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Hockenheimring%2C_April_29%2C_2018_SkySat_(cropped).jpg/500px-Hockenheimring%2C_April_29%2C_2018_SkySat_(cropped).jpg",
  // Cremona Circuit finish line.jpg
  "cremona": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Cremona_Circuit_finish_line.jpg/500px-Cremona_Circuit_finish_line.jpg",
  // Autodrom Most Tschechien Originalgröße.jpg
  "most": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Autodrom_Most_Tschechien_Originalgr%C3%B6%C3%9Fe.jpg/500px-Autodrom_Most_Tschechien_Originalgr%C3%B6%C3%9Fe.jpg",
  // Surfers Paradise Street Circuit aerial view.jpg
  "surfers-paradise": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Surfers_Paradise_Street_Circuit_aerial_view.jpg/500px-Surfers_Paradise_Street_Circuit_aerial_view.jpg",
  // Circuit Park Zandvoort aerial photo.jpg
  "zandvoort": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Circuit_Park_Zandvoort_aerial_photo.jpg/500px-Circuit_Park_Zandvoort_aerial_photo.jpg",
  // Marina Bay Street Circuit, May 8, 2018 SkySat (cropped).jpg
  "marina-bay": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Marina_Bay_Street_Circuit%2C_May_8%2C_2018_SkySat_(cropped).jpg/500px-Marina_Bay_Street_Circuit%2C_May_8%2C_2018_SkySat_(cropped).jpg",
  // Vista aérea del Autódromo José Carlos Pace 01.jpg
  "interlagos": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Vista_a%C3%A9rea_del_Aut%C3%B3dromo_Jos%C3%A9_Carlos_Pace_01.jpg/500px-Vista_a%C3%A9rea_del_Aut%C3%B3dromo_Jos%C3%A9_Carlos_Pace_01.jpg",
  // ── Añadidas después ──────────────────────────────────────────────────────
  // Melbourne Grand Prix Circuit, March 22, 2018 SkySat (cropped).jpg
  // Misma serie SkySat que las de arriba, así que encaja con el resto.
  "albert-park": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/Melbourne_Grand_Prix_Circuit%2C_March_22%2C_2018_SkySat_%28cropped%29.jpg/500px-Melbourne_Grand_Prix_Circuit%2C_March_22%2C_2018_SkySat_%28cropped%29.jpg",
  // 2024 Las Vegas Grand Prix at the Sphere - Saturday, November 23, Orbi.jpg
  // No hay satélite del trazado urbano; esta es del circuito en carrera, con
  // la Sphere al fondo, que además lo identifica sin lugar a dudas.
  "las-vegas": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/38/2024_Las_Vegas_Grand_Prix_at_the_Sphere_-_Saturday%2C_November_23%2C_Orbi.jpg/500px-2024_Las_Vegas_Grand_Prix_at_the_Sphere_-_Saturday%2C_November_23%2C_Orbi.jpg",
  // Circuito MADRING Sur.jpg — el trazado de Madrid, aún en obras.
  "madring": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Circuito_MADRING_Sur.jpg/500px-Circuito_MADRING_Sur.jpg",

  // ── Segunda tanda: óvalos americanos, Asia y Oceanía ──────────────────────
  //  Buscadas en Commons por el nombre del circuito y filtradas a tres
  //  condiciones: que el fichero sea JPEG, que su nombre mencione el circuito
  //  —la regla que habría cazado lo de Cremona en Magny-Cours— y que sea una
  //  PANORÁMICA. Lo último importa: un primer plano de un coche con el nombre
  //  del circuito en el fichero no enseña el circuito.
  //
  //  De 26 candidatas se cayeron tres al mirarlas de verdad, que es el único
  //  filtro que no se puede automatizar: la de Sebring era la fachada de las
  //  oficinas, la de Watkins Glen tenía medio encuadre ocupado por el
  //  salpicadero del coche desde el que se tomó, y la de Alés estaba
  //  catalogada como «paisaje sin identificar».
  // Circuito de Jerez - panoramio.jpg
  "jerez": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Circuito_de_Jerez_-_panoramio.jpg/500px-Circuito_de_Jerez_-_panoramio.jpg",
  // Aerial image of Sachsenring (view from the southwest).jpg
  "sachsenring": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Aerial_image_of_Sachsenring_%28view_from_the_southwest%29.jpg/500px-Aerial_image_of_Sachsenring_%28view_from_the_southwest%29.jpg",
  // Autopolis Circuit Aerial photograph.2016.jpg
  "autopolis": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Autopolis_Circuit_Aerial_photograph.2016.jpg/500px-Autopolis_Circuit_Aerial_photograph.2016.jpg",
  // Aerial photo of Sportsland Sugo 2013.jpg
  "sugo": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Aerial_photo_of_Sportsland_Sugo_2013.jpg/500px-Aerial_photo_of_Sportsland_Sugo_2013.jpg",
  // Phillip Island Aerial View.jpg
  "phillip-island": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Phillip_Island_Aerial_View.jpg/500px-Phillip_Island_Aerial_View.jpg",
  // Bird-eye view of Sepang F1 Circuit - panoramio.jpg
  "sepang": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Bird-eye_view_of_Sepang_F1_Circuit_-_panoramio.jpg/500px-Bird-eye_view_of_Sepang_F1_Circuit_-_panoramio.jpg",
  // 20090829 Vuelta 2009 Prologue Assen NL.jpg
  "assen": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/20090829_Vuelta_2009_Prologue_Assen_NL.jpg/500px-20090829_Vuelta_2009_Prologue_Assen_NL.jpg",
  // Barber Motorsports Park Aerial (34804699780).jpg
  "barber": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Barber_Motorsports_Park_Aerial_%2834804699780%29.jpg/500px-Barber_Motorsports_Park_Aerial_%2834804699780%29.jpg",
  // Daytona International Speedway - panoramio.jpg
  "daytona": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Daytona_International_Speedway_-_panoramio.jpg/500px-Daytona_International_Speedway_-_panoramio.jpg",
  // Atlanta Motor Speedway aerial 2006.jpg
  "atlanta": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Atlanta_Motor_Speedway_aerial_2006.jpg/500px-Atlanta_Motor_Speedway_aerial_2006.jpg",
  // Martinsville Speedway, September 2011 overview.JPG
  "martinsville": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Martinsville_Speedway%2C_September_2011_overview.JPG/500px-Martinsville_Speedway%2C_September_2011_overview.JPG",
  // Bristol Motor Speedway - panoramio.jpg
  "bristol": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Bristol_Motor_Speedway_-_panoramio.jpg/500px-Bristol_Motor_Speedway_-_panoramio.jpg",
  // Texas Motor Speedway Empty at Night - panoramio.jpg
  "texas-ms": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Texas_Motor_Speedway_Empty_at_Night_-_panoramio.jpg/500px-Texas_Motor_Speedway_Empty_at_Night_-_panoramio.jpg",
  // Kansas Speedway Aerial.jpg
  "kansas": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Kansas_Speedway_Aerial.jpg/500px-Kansas_Speedway_Aerial.jpg",
  // Pocono Raceway aerial 2018.jpg
  "pocono": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/Pocono_Raceway_aerial_2018.jpg/500px-Pocono_Raceway_aerial_2018.jpg",
  // Fuji Speedway Aerial photograph 2007.jpg
  "fuji": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Fuji_Speedway_Aerial_photograph_2007.jpg/500px-Fuji_Speedway_Aerial_photograph_2007.jpg",
  // Road Atlanta Aerial - September 2016 (44744697301).jpg
  "road-atlanta": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/Road_Atlanta_Aerial_-_September_2016_%2844744697301%29.jpg/500px-Road_Atlanta_Aerial_-_September_2016_%2844744697301%29.jpg",
  // Aerial image of Motorsport Arena Oschersleben (view from the west).jpg
  "oschersleben": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Aerial_image_of_Motorsport_Arena_Oschersleben_%28view_from_the_west%29.jpg/500px-Aerial_image_of_Motorsport_Arena_Oschersleben_%28view_from_the_west%29.jpg",
  // Citigate Mount Panorama Bathurst (back of Pits) - panoramio.jpg
  "mount-panorama": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Citigate_Mount_Panorama_Bathurst_%28back_of_Pits%29_-_panoramio.jpg/500px-Citigate_Mount_Panorama_Bathurst_%28back_of_Pits%29_-_panoramio.jpg",
  // Aerial view of Hidden Valley.jpg
  "hidden-valley": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Aerial_view_of_Hidden_Valley.jpg/500px-Aerial_view_of_Hidden_Valley.jpg",
  // Aerial view of Winton Motor Raceway (1).jpg
  "winton": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Aerial_view_of_Winton_Motor_Raceway_%281%29.jpg/500px-Aerial_view_of_Winton_Motor_Raceway_%281%29.jpg",
  // The Bend Motorsport Park (Aerial).jpg
  "the-bend": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/The_Bend_Motorsport_Park_%28Aerial%29.jpg/500px-The_Bend_Motorsport_Park_%28Aerial%29.jpg",
  // ── Aprobadas una a una, con procedencia comprobada (1 nov 2026) ─────────
  // Brands Hatch Indy circuit from above - geograph.org.uk - 7773314.jpg
  "brands-hatch": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Brands_Hatch_Indy_circuit_from_above_-_geograph.org.uk_-_7773314.jpg/500px-Brands_Hatch_Indy_circuit_from_above_-_geograph.org.uk_-_7773314.jpg",
  // Autodromo aerea poster.jpg
  "imola": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Autodromo_aerea_poster.jpg/500px-Autodromo_aerea_poster.jpg",
  // Indianapolis Motor Speedway Aerial August 2018.jpg
  "indianapolis": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Indianapolis_Motor_Speedway_Aerial_August_2018.jpg/500px-Indianapolis_Motor_Speedway_Aerial_August_2018.jpg",
  // Aerial image of Lausitzring (view from the west).jpg
  "lausitzring": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Aerial_image_of_Lausitzring_%28view_from_the_west%29.jpg/500px-Aerial_image_of_Lausitzring_%28view_from_the_west%29.jpg",
  // Oulton Park circuit, aerial 2003 - geograph.org.uk - 4571221.jpg
  "oulton-park": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/Oulton_Park_circuit%2C_aerial_2003_-_geograph.org.uk_-_4571221.jpg/500px-Oulton_Park_circuit%2C_aerial_2003_-_geograph.org.uk_-_4571221.jpg",
  // TalladegaSuperspeedway2.jpg
  "talladega": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/96/TalladegaSuperspeedway2.jpg/500px-TalladegaSuperspeedway2.jpg",
  // Bugatti Circuit1.jpg
  "le-mans-bugatti": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Bugatti_Circuit1.jpg/500px-Bugatti_Circuit1.jpg",
  // Phoenix International Raceway 2013 Panorama - Subway Fresh Fit 500 (8536459219).jpg
  "phoenix-raceway": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Phoenix_International_Raceway_2013_Panorama_-_Subway_Fresh_Fit_500_%288536459219%29.jpg/500px-Phoenix_International_Raceway_2013_Panorama_-_Subway_Fresh_Fit_500_%288536459219%29.jpg",
  // View of the Oval at Twin Ring Motegi from the South.jpg
  "motegi": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/View_of_the_Oval_at_Twin_Ring_Motegi_from_the_South.jpg/500px-View_of_the_Oval_at_Twin_Ring_Motegi_from_the_South.jpg",
  // Misano World Circuit Panoramica (Misano Adriatico).jpg
  "misano": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Misano_World_Circuit_Panoramica_%28Misano_Adriatico%29.jpg/500px-Misano_World_Circuit_Panoramica_%28Misano_Adriatico%29.jpg",
  // DSC 3963 - panoramio.jpg
  "laguna-seca": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/DSC_3963_-_panoramio.jpg/500px-DSC_3963_-_panoramio.jpg",
  // Sonoma Raceway panorama.jpg
  "sonoma": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Sonoma_Raceway_panorama.jpg/500px-Sonoma_Raceway_panorama.jpg",
  // North Wilksboro Speedway April 2011.jpg
  "north-wilkesboro": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/North_Wilksboro_Speedway_April_2011.jpg/500px-North_Wilksboro_Speedway_April_2011.jpg",
  // 2018 Bank of America Roval 400 from frontstretch.jpeg
  "charlotte": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/2018_Bank_of_America_Roval_400_from_frontstretch.jpeg/500px-2018_Bank_of_America_Roval_400_from_frontstretch.jpeg",
  // Michigan International Speedway 2010 (4698766770).jpg
  "michigan": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Michigan_International_Speedway_2010_%284698766770%29.jpg/500px-Michigan_International_Speedway_2010_%284698766770%29.jpg",
  // New Hampshire International Speedway (2007).jpg
  "new-hampshire": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/New_Hampshire_International_Speedway_%282007%29.jpg/500px-New_Hampshire_International_Speedway_%282007%29.jpg",
  // Richmond International Raceway from stands.jpg
  "richmond": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Richmond_International_Raceway_from_stands.jpg/500px-Richmond_International_Raceway_from_stands.jpg",
  // Dover International Raceway.jpg
  "dover": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Dover_International_Raceway.jpg/500px-Dover_International_Raceway.jpg",
  // Nashville Superspeedway 223.jpg
  "nashville-ss": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/Nashville_Superspeedway_223.jpg/500px-Nashville_Superspeedway_223.jpg",
  // Moto GP 2026- Goiânia.jpg
  "goiania": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Moto_GP_2026-_Goi%C3%A2nia.jpg/500px-Moto_GP_2026-_Goi%C3%A2nia.jpg",
  // Automotodrom Brno – start-finish.JPG
  "brno": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c6/Automotodrom_Brno_%E2%80%93_start-finish.JPG/500px-Automotodrom_Brno_%E2%80%93_start-finish.JPG",
  // Sydney Motorsport Park Pitlane and Race Control.JPG
  "sydney-msp": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Sydney_Motorsport_Park_Pitlane_and_Race_Control.JPG/500px-Sydney_Motorsport_Park_Pitlane_and_Race_Control.JPG",
  // Clipsal 500 - main straight on friday 2008.jpg
  "adelaide": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Clipsal_500_-_main_straight_on_friday_2008.jpg/500px-Clipsal_500_-_main_straight_on_friday_2008.jpg",
  // Townsville Street Circuit Nov 2018 - Main Straight.jpg
  "townsville": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Townsville_Street_Circuit_Nov_2018_-_Main_Straight.jpg/500px-Townsville_Street_Circuit_Nov_2018_-_Main_Straight.jpg",
  // IowaSpeedwayJune2007.jpg
  "iowa-speedway": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/IowaSpeedwayJune2007.jpg/500px-IowaSpeedwayJune2007.jpg",
  // Turn 10 Mandalika International Circuit.jpg
  "mandalika": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/Turn_10_Mandalika_International_Circuit.jpg/500px-Turn_10_Mandalika_International_Circuit.jpg",
  // Circuit de la Sarthe Ford Chicanes.jpg
  "sarthe": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f7/Circuit_de_la_Sarthe_Ford_Chicanes.jpg/500px-Circuit_de_la_Sarthe_Ford_Chicanes.jpg",
  // Toronto Indy Start Finish Line and Turn 1 at Princes Gates.jpg
  "toronto": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e2/Toronto_Indy_Start_Finish_Line_and_Turn_1_at_Princes_Gates.jpg/500px-Toronto_Indy_Start_Finish_Line_and_Turn_1_at_Princes_Gates.jpg",
  // Algarve International Circuit (Unsplash).jpg
  "portimao": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Algarve_International_Circuit_%28Unsplash%29.jpg/500px-Algarve_International_Circuit_%28Unsplash%29.jpg",
  // Sebring sunrise 448813409.jpg
  "sebring": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Sebring_sunrise_448813409.jpg/500px-Sebring_sunrise_448813409.jpg",
  // Canadian Tire Motorsports Park (27356592970).jpg
  "ctmp": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Canadian_Tire_Motorsports_Park_%2827356592970%29.jpg/500px-Canadian_Tire_Motorsports_Park_%2827356592970%29.jpg",
  // LongBeachCircuit-PitLaneTireStreaks (34785809865).jpg
  "long-beach": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/LongBeachCircuit-PitLaneTireStreaks_%2834785809865%29.jpg/500px-LongBeachCircuit-PitLaneTireStreaks_%2834785809865%29.jpg",
  // Portland International Raceway entrance.jpg
  "portland": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Portland_International_Raceway_entrance.jpg/500px-Portland_International_Raceway_entrance.jpg",
  // Mini Challenge Clubsport Donington Park 2024.jpg
  "donington": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Mini_Challenge_Clubsport_Donington_Park_2024.jpg/500px-Mini_Challenge_Clubsport_Donington_Park_2024.jpg",
  // Ahvenisto first corner.jpg
  "ahvenisto": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Ahvenisto_first_corner.jpg/500px-Ahvenisto_first_corner.jpg",
  // 2019CTECHManufacturing180FieldTurn5Lap1.jpg
  "road-america": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/2019CTECHManufacturing180FieldTurn5Lap1.jpg/500px-2019CTECHManufacturing180FieldTurn5Lap1.jpg",
  // Dumbrell leads Qualifying Race 1 2015 Sandown 500.JPG
  "sandown": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Dumbrell_leads_Qualifying_Race_1_2015_Sandown_500.JPG/500px-Dumbrell_leads_Qualifying_Race_1_2015_Sandown_500.JPG",
  // 2022 ETCR - RD5 - Vallelunga (52256482903).jpg
  "vallelunga": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/2022_ETCR_-_RD5_-_Vallelunga_%2852256482903%29.jpg/500px-2022_ETCR_-_RD5_-_Vallelunga_%2852256482903%29.jpg",
  // Start 2018 Berlin E-Prix.jpg
  "fe-berlin": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/Start_2018_Berlin_E-Prix.jpg/500px-Start_2018_Berlin_E-Prix.jpg",
  // 2024 Tokyo e-Prix race start 2.jpg
  "fe-tokyo": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/2024_Tokyo_e-Prix_race_start_2.jpg/500px-2024_Tokyo_e-Prix_race_start_2.jpg",
  // FIM CEV Repsol Valencia Round II (25).jpg
  "ricardo-tormo": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/FIM_CEV_Repsol_Valencia_Round_II_%2825%29.jpg/500px-FIM_CEV_Repsol_Valencia_Round_II_%2825%29.jpg",
  // LA2 Mantorp Park Camaro kurva.jpg
  "mantorp": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/LA2_Mantorp_Park_Camaro_kurva.jpg/500px-LA2_Mantorp_Park_Camaro_kurva.jpg",
  // 2025 Watkins glen imsa race turn 1 gtd.jpg
  "watkins-glen": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/2025_Watkins_glen_imsa_race_turn_1_gtd.jpg/500px-2025_Watkins_glen_imsa_race_turn_1_gtd.jpg",
  // 2 Farraris 1.jpg
  "homestead": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/2_Farraris_1.jpg/500px-2_Farraris_1.jpg",
  // 2005 Norisring Classic Motorrad Cup 3858.jpg
  "norisring": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/2005_Norisring_Classic_Motorrad_Cup_3858.jpg/500px-2005_Norisring_Classic_Motorrad_Cup_3858.jpg",
};

// ── Circuitos que se quedan SIN foto a propósito ────────────────────────────
//  Para estos, Wikipedia devuelve algo activamente equivocado y en Commons no
//  hay alternativa libre. Mejor ninguna foto —la ficha cae en el trazado
//  dibujado, que es correcto— que una imagen que miente.
//
//  LICENCIA: una etiqueta libre en Commons no basta. La pone quien sube el
//  archivo, y si no es el autor no prueba nada. Estos quedaron fuera porque su
//  permiso no se puede demostrar: no hay registro VRT y los datos no cuadran.
export const SIN_FOTO = new Set([
  "las-vegas-ms", // publicada por un usuario, pero el autor que figura es el propio circuito
  "nurburgring-gp", // cedida al dominio público por alguien que no es el autor declarado
  "fe-jakarta", // foto de Instagram de la empresa gestora, presentada como obra de gobierno
  "mugello", // autor «Press office», sin permiso registrado
  "knutstorp", // autor, persona que la subió y firma del archivo no coinciden
  "magny-cours", // «obra propia» de un tercero, con nombres que no coinciden
  "jeddah",     // devuelve el logo del circuito
  "miami",      // devuelve el logo; en Commons solo hay fotos de carreras
  "termas",     // la búsqueda cae en el pueblo y sale su ayuntamiento
  "darlington", // en Commons solo hay coches y el museo, ningún óvalo
  // Buscando «Lusail» en Commons solo sale la CIUDAD: rascacielos, el estadio,
  // la marina, renders del plan urbanístico. Del circuito no hay ninguna foto
  // con su nombre, y las de carrera que existen lo escriben «Losail». Poner
  // cualquiera de ellas sería repetir lo de Cremona en Magny-Cours.
  "lusail",
]);

export const CIRCUITS = [
  // ── Fórmula 1 ────────────────────────────────────────────────────────────
  { id:"bahrain", name:"Bahrain International Circuit", country:"Baréin", countryIso:"BH", city:"Sakhir",
    categories:["F1","WEC"], tags:["Permanente"], lat:26.0325, lon:50.5106, length:"5.412 km",
    desc:"Sede de la primera carrera de F1 en Oriente Medio, en 2004. Tres zonas de frenada fuerte facilitan el adelantamiento, y el viento del desierto arrastra arena que cambia el agarre." },
  { id:"jeddah", name:"Jeddah Corniche Circuit", country:"Arabia Saudí", countryIso:"SA", city:"Jeddah",
    categories:["F1","FormulaE"], tags:["Callejero"], lat:21.6319, lon:39.1044, length:"6.174 km", record:"1:30.734 — Hamilton (2021)",
    desc:"El callejero más rápido del mundo: más de veinte curvas encadenadas entre muros con medias muy por encima de los 250 km/h." },
  { id:"albert-park", name:"Albert Park Circuit", country:"Australia", countryIso:"AU", city:"Melbourne",
    categories:["F1","Supercars","F4"], tags:["Permanente"], lat:-37.8497, lon:144.9680, length:"5.303 km", record:"1:19.813 — Leclerc (2024)",
    // La búsqueda automática por nombre ("Albert Park") devolvía el parque/lago,
    // no el trazado: foto satelital fija tomada justo antes del GP de 2018 (CC BY-SA 4.0,
    // Planet Labs / SkySat, vía Wikimedia Commons), con el circuito ya pintado.
    image:"https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Melbourne_Grand_Prix_Circuit%2C_March_22%2C_2018_SkySat.jpg/500px-Melbourne_Grand_Prix_Circuit%2C_March_22%2C_2018_SkySat.jpg",
    desc:"Circuito semiurbano alrededor del lago Albert Park, en Melbourne. Se monta cada año sobre vías públicas y el asfalto evoluciona muchísimo durante el fin de semana." },
  { id:"shanghai", name:"Shanghai International Circuit", country:"China", countryIso:"CN", city:"Shanghái",
    categories:["F1","FormulaE","PorscheCup"], tags:["Permanente"], lat:31.3389, lon:121.2198, length:"5.451 km",
    desc:"Su planta reproduce el carácter chino «shang». Destaca la curva 1-2, un caracol que se cierra progresivamente, y una de las rectas más largas del calendario." },
  { id:"miami", name:"Miami International Autodrome", country:"EE.UU.", countryIso:"US", city:"Miami Gardens, Florida",
    categories:["F1"], tags:["Callejero"], lat:25.9581, lon:-80.2389, length:"5.412 km",
    desc:"Trazado semiurbano alrededor del Hard Rock Stadium. Combina rectas rápidas con un sector técnico y lento que discurre bajo los pasos elevados." },
  { id:"monaco", name:"Circuit de Monaco", country:"Mónaco", countryIso:"MC", city:"Montecarlo",
    categories:["F1","FormulaE"], tags:["Callejero","Historico"], lat:43.7347, lon:7.4206, length:"3.337 km", record:"1:12.909 — Hamilton (2021)",
    desc:"El trazado más lento y estrecho del calendario, trazado sobre las calles de Montecarlo desde 1929. Adelantar es casi imposible, así que la clasificación del sábado suele decidir la carrera. La horquilla del Grand Hotel es la curva más lenta del año." },
  { id:"gilles-villeneuve", name:"Circuit Gilles Villeneuve", country:"Canadá", countryIso:"CA", city:"Montreal",
    categories:["F1"], tags:["Permanente"], lat:45.5048, lon:-73.5228, length:"4.361 km", record:"1:13.078 — Bottas (2019)",
    desc:"Trazado semiurbano en la isla de Notre-Dame, en Montreal. Frenadas fuertes, chicanes y el célebre «Muro de los Campeones» a la salida de la última curva." },
  { id:"catalunya", name:"Circuit de Barcelona-Catalunya", country:"España", countryIso:"ES", city:"Montmeló",
    categories:["F1","MotoGP","GTWS","F4"], tags:["Permanente"], lat:41.5700, lon:2.2611, length:"4.657 km", record:"1:15.743 — Piastri (2025)",
    desc:"Circuito de referencia para los test de pretemporada: su mezcla de curvas rápidas, tramo lento y recta larga retrata bien cualquier coche. Comparte sede con MotoGP." },
  { id:"red-bull-ring", name:"Red Bull Ring", country:"Austria", countryIso:"AT", city:"Spielberg",
    categories:["F1","MotoGP","DTM","F4","PorscheCup"], tags:["Permanente","Historico"], lat:47.2197, lon:14.7647, length:"4.318 km", record:"1:07.924 — Piastri (2025)",
    desc:"Trazado corto y de mucho desnivel en los Alpes de Estiria. Solo diez curvas y tres frenadas fuertes, lo que comprime los tiempos y deja las diferencias en milésimas." },
  { id:"silverstone", name:"Silverstone Circuit", country:"Reino Unido", countryIso:"GB", city:"Silverstone",
    categories:["F1","MotoGP","F4","PorscheCup"], tags:["Permanente","Historico"], lat:52.0786, lon:-1.0169, length:"5.891 km", record:"1:27.097 — Verstappen (2020)",
    desc:"Antiguo aeródromo de la RAF que acogió la primera carrera del Mundial de F1 en 1950. El enlace Maggotts–Becketts–Chapel es una de las secuencias rápidas más exigentes que existen." },
  { id:"hungaroring", name:"Hungaroring", country:"Hungría", countryIso:"HU", city:"Mogyoród",
    categories:["F1"], tags:["Permanente"], lat:47.5789, lon:19.2486, length:"4.381 km", record:"1:16.627 — Hamilton (2020)",
    desc:"Estrecho, revirado y con poca zona de frenada: se le conoce como «Mónaco sin muros». Adelantar es muy difícil, así que la salida y la estrategia pesan más que el ritmo puro." },
  { id:"spa", name:"Circuit de Spa-Francorchamps", country:"Bélgica", countryIso:"BE", city:"Stavelot",
    categories:["F1","WEC","GTWS","F4"], tags:["Permanente","Historico"], lat:50.4372, lon:5.9714, length:"7.004 km", record:"1:44.701 — Pérez (2024)",
    desc:"Siete kilómetros por las Ardenas belgas: el circuito más largo del calendario. Su combinación Eau Rouge–Raidillon se sube a ciegas y prácticamente a fondo. El microclima de la zona hace habitual que llueva en un sector y no en el otro." },
  { id:"zandvoort", name:"Circuit Zandvoort", country:"Países Bajos", countryIso:"NL", city:"Zandvoort",
    categories:["F1","DTM","F4","PorscheCup"], tags:["Permanente","Historico"], lat:52.3888, lon:4.5409, length:"4.259 km",
    desc:"Circuito costero holandés con curvas peraltadas —Hugenholtz y Arie Luyendyk— que permiten varias trazadas. Su anchura reducida y la arena de las dunas complican el agarre." },
  { id:"monza", name:"Autodromo Nazionale Monza", country:"Italia", countryIso:"IT", city:"Monza",
    categories:["F1","GTWS","ELMS","F4","PorscheCup"], tags:["Permanente","Historico"], lat:45.6156, lon:9.2811, length:"5.793 km", record:"1:20.901 — Norris (2025)",
    desc:"El Templo de la Velocidad, en uso desde 1922. Es el circuito más rápido del campeonato: rectas larguísimas, frenadas brutales en las chicanes y rebufos que deciden la vuelta. La Parabolica cierra el giro." },
  { id:"marina-bay", name:"Marina Bay Street Circuit", country:"Singapur", countryIso:"SG", city:"Singapur",
    categories:["F1"], tags:["Callejero"], lat:1.2914, lon:103.8640, length:"4.940 km",
    desc:"El primer gran premio nocturno de la historia. Callejero, húmedo y con más de veinte curvas: la carrera más exigente físicamente del calendario." },
  { id:"cota", name:"Circuit of the Americas", country:"EE.UU.", countryIso:"US", city:"Austin, Texas",
    categories:["F1","MotoGP","NASCAR","WEC"], tags:["Permanente"], lat:30.1328, lon:-97.6411, length:"5.513 km",
    desc:"Diseño de Hermann Tilke que homenajea curvas míticas de otros circuitos. Su curva 1, en subida ciega con unos 40 metros de desnivel, es de las frenadas más espectaculares del año." },
  { id:"hermanos-rodriguez", name:"Autódromo Hermanos Rodríguez", country:"México", countryIso:"MX", city:"Ciudad de México",
    categories:["F1","FormulaE"], tags:["Permanente"], lat:19.4042, lon:-99.0907, length:"4.304 km",
    desc:"A más de 2.200 metros de altitud, el aire enrarecido reduce la carga aerodinámica y la refrigeración. Su tramo final atraviesa el antiguo estadio de béisbol, con las gradas rodeando la pista." },
  { id:"interlagos", name:"Autódromo José Carlos Pace (Interlagos)", country:"Brasil", countryIso:"BR", city:"São Paulo",
    categories:["F1","WEC"], tags:["Permanente","Historico"], lat:-23.7036, lon:-46.6997, length:"4.309 km",
    desc:"Trazado antihorario y de fuerte desnivel en São Paulo. Su vuelta corta concentra el tráfico y el clima cambiante de la zona ha decidido varios campeonatos en la última carrera." },
  { id:"las-vegas", name:"Las Vegas Strip Circuit", country:"EE.UU.", countryIso:"US", city:"Las Vegas, Nevada",
    categories:["F1"], tags:["Callejero"], lat:36.1147, lon:-115.1728, length:"6.201 km",
    desc:"Callejero nocturno que recorre el Strip. Las rectas larguísimas y las temperaturas muy bajas convierten el calentamiento del neumático en el gran problema de la noche." },
  { id:"lusail", name:"Lusail International Circuit", country:"Catar", countryIso:"QA", city:"Lusail",
    categories:["F1","MotoGP","WEC"], tags:["Permanente"], lat:25.4900, lon:51.4542, length:"5.380 km", record:"1:22.384 — Norris (2024)",
    desc:"Trazado catarí de curvas rápidas y enlazadas, muy exigente con el neumático. Alterna gran premio de F1 y de MotoGP." },
  { id:"yas-marina", name:"Yas Marina Circuit", country:"Emiratos Árabes Unidos", countryIso:"AE", city:"Abu Dabi",
    categories:["F1","F4","PorscheCup"], tags:["Permanente"], lat:24.4672, lon:54.6031, length:"5.281 km",
    desc:"El circuito de Abu Dabi corre de día a noche: la temperatura del asfalto cae durante la carrera y cambia por completo el comportamiento del neumático." },
  { id:"suzuka", name:"Suzuka International Racing Course", country:"Japón", countryIso:"JP", city:"Suzuka",
    categories:["F1","SuperFormula","F4","PorscheCup"], tags:["Permanente","Historico"], lat:34.8431, lon:136.5410, length:"5.807 km", record:"1:30.965 — Antonelli (2025)",
    desc:"Único trazado en forma de ocho del calendario, diseñado por John Hugenholtz en 1962. Las eses del primer sector y la curva 130R son referencia mundial, y es el favorito histórico de los pilotos." },
  { id:"baku", name:"Baku City Circuit", country:"Azerbaiyán", countryIso:"AZ", city:"Bakú",
    categories:["F1"], tags:["Callejero"], lat:40.3725, lon:49.8533, length:"6.003 km",
    desc:"Callejero de contrastes: un sector medieval estrechísimo junto a la muralla de Bakú y una recta de más de dos kilómetros frente al mar Caspio." },
  { id:"madring", name:"Madring", country:"España", countryIso:"ES", city:"Madrid (IFEMA – Valdebebas)",
    categories:["F1"], tags:["Callejero"], lat:40.4681, lon:-3.6155, length:"5.474 km",
    desc:"Nuevo trazado madrileño entre el recinto de IFEMA y Valdebebas, que combina tramos urbanos con secciones permanentes." },

  // ── MotoGP ──────────────────────────────────────────────────────────────
  { id:"buriram", name:"Chang International Circuit", country:"Tailandia", countryIso:"TH", city:"Buriram",
    categories:["MotoGP","PorscheCup"], tags:["Permanente"], lat:14.9468, lon:102.6322, length:"4.554 km" },
  { id:"termas", name:"Termas de Río Hondo", country:"Argentina", countryIso:"AR", city:"Santiago del Estero",
    categories:["MotoGP"], tags:["Permanente"], lat:-27.4906, lon:-64.8378, length:"4.806 km" },
  { id:"jerez", name:"Circuito de Jerez – Ángel Nieto", country:"España", countryIso:"ES", city:"Jerez de la Frontera",
    categories:["MotoGP","WorldSBK","F4"], tags:["Permanente","Historico"], lat:36.7083, lon:-6.0331, length:"4.423 km",
    desc:"Referencia del motociclismo español y sede habitual de test de pretemporada. Su curva final, la Dry Sack, y el anfiteatro natural de gradas lo hacen inconfundible." },
  { id:"le-mans-bugatti", name:"Circuit Bugatti (Le Mans)", country:"Francia", countryIso:"FR", city:"Le Mans",
    categories:["MotoGP"], tags:["Permanente","Historico"], lat:47.9572, lon:0.2076, length:"4.185 km",
    desc:"Circuito permanente que comparte la recta de meta y el paddock con el trazado de las 24 Horas, pero se pliega sobre sí mismo sin salir a carretera abierta." },
  { id:"mugello", name:"Autodromo Internazionale del Mugello", country:"Italia", countryIso:"IT", city:"Scarperia",
    categories:["MotoGP","F4","PorscheCup"], tags:["Permanente"], lat:43.9975, lon:11.3719, length:"5.245 km", record:"1:18.833 — Hamilton (2020)",
    desc:"Propiedad de Ferrari desde 1988, con más de 40 metros de desnivel y curvas rapidísimas encadenadas. Su recta principal supera el kilómetro." },
  { id:"sachsenring", name:"Sachsenring", country:"Alemania", countryIso:"DE", city:"Hohenstein-Ernstthal",
    categories:["MotoGP","DTM","PorscheCup"], tags:["Permanente"], lat:50.7917, lon:12.6889, length:"3.671 km",
    desc:"El trazado más corto del calendario de MotoGP y con mayoría de curvas a izquierdas, lo que castiga de forma muy desigual el neumático." },
  { id:"balaton", name:"Balaton Park Circuit", country:"Hungría", countryIso:"HU", city:"Balatonfőkajár",
    categories:["MotoGP","WorldSBK"], tags:["Permanente"], lat:46.8900, lon:17.8400, length:"4.115 km" },
  { id:"motegi", name:"Mobility Resort Motegi", country:"Japón", countryIso:"JP", city:"Motegi",
    categories:["MotoGP","SuperFormula","F4"], tags:["Permanente"], lat:36.5333, lon:140.2272, length:"4.801 km",
    desc:"Construido por Honda, combina rectas con horquillas muy cerradas: es un circuito de acelerar y frenar que castiga los frenos como ninguno." },
  { id:"autopolis", name:"Autopolis", country:"Japón", countryIso:"JP", city:"Hita, Ōita",
    categories:["SuperFormula","F4"], tags:["Permanente"], lat:33.0104, lon:131.0853, length:"4.674 km" },
  { id:"sugo", name:"Sportsland SUGO", country:"Japón", countryIso:"JP", city:"Murata, Miyagi",
    categories:["SuperFormula"], tags:["Permanente"], lat:38.1364, lon:140.7767, length:"3.704 km" },
  { id:"phillip-island", name:"Phillip Island Grand Prix Circuit", country:"Australia", countryIso:"AU", city:"Phillip Island",
    categories:["MotoGP","WorldSBK","F4"], tags:["Permanente","Historico"], lat:-38.4951, lon:145.2380, length:"4.445 km",
    desc:"Trazado costero australiano, rapidísimo y expuesto al viento del océano. Registra una de las medias de velocidad más altas del motociclismo." },
  { id:"sepang", name:"Sepang International Circuit", country:"Malasia", countryIso:"MY", city:"Sepang",
    categories:["MotoGP","PorscheCup"], tags:["Permanente"], lat:2.7608, lon:101.7383, length:"5.543 km",
    desc:"Circuito malasio de curvas amplias y dos rectas largas unidas por una horquilla. El calor extremo y las tormentas tropicales son parte de la carrera." },
  { id:"ricardo-tormo", name:"Circuit Ricardo Tormo", country:"España", countryIso:"ES", city:"Cheste",
    categories:["MotoGP","GTWS","F4"], tags:["Permanente"], lat:39.4859, lon:-0.6275, length:"4.005 km",
    desc:"Diseñado como anfiteatro: casi todo el trazado es visible desde cualquier grada. Sede fija de los test de pretemporada de MotoGP." },
  { id:"portimao", name:"Autódromo Internacional do Algarve", country:"Portugal", countryIso:"PT", city:"Portimão",
    categories:["MotoGP","WorldSBK","ELMS"], tags:["Permanente"], lat:37.2326, lon:-8.6275, length:"4.692 km",
    desc:"El Autódromo do Algarve es una montaña rusa: subidas y bajadas constantes, curvas ciegas y cambios de rasante que dejan al coche sin referencias visuales." },
  { id:"brno", name:"Automotodrom Brno", country:"Chequia", countryIso:"CZ", city:"Brno",
    categories:["MotoGP"], tags:["Permanente","Historico"], lat:49.2039, lon:16.4508, length:"5.403 km" },
  { id:"mandalika", name:"Pertamina Mandalika Circuit", country:"Indonesia", countryIso:"ID", city:"Lombok",
    categories:["MotoGP"], tags:["Permanente"], lat:-8.8961, lon:116.3050, length:"4.310 km" },
  { id:"goiania", name:"Autódromo Internacional Ayrton Senna", country:"Brasil", countryIso:"BR", city:"Goiânia",
    categories:["MotoGP"], tags:["Permanente"], lat:-16.7194, lon:-49.1936, length:"3.835 km" },

  // ── WorldSBK ────────────────────────────────────────────────────────────
  { id:"donington", name:"Donington Park", country:"Reino Unido", countryIso:"GB", city:"Castle Donington",
    categories:["WorldSBK","F4","PorscheCup"], tags:["Permanente","Historico"], lat:52.8306, lon:-1.3753, length:"4.020 km",
    desc:"Trazado británico con un sector rápido en bajada, el Craner Curves. Albergó un único GP de F1, el histórico Europa 1993 de Senna bajo la lluvia." },
  { id:"motorland-aragon", name:"MotorLand Aragón", country:"España", countryIso:"ES", city:"Alcañiz",
    categories:["WorldSBK","MotoGP"], tags:["Permanente"], lat:41.1647, lon:-0.5444, length:"5.344 km", record:"1:41.376 — Pic (2012)",
    desc:"Trazado aragonés diseñado con la colaboración de Hermann Tilke, conocido por su larguísima recta de meta y un sector técnico de curvas enlazadas." },
  { id:"assen", name:"TT Circuit Assen", country:"Países Bajos", countryIso:"NL", city:"Assen",
    categories:["WorldSBK","MotoGP"], tags:["Permanente","Historico"], lat:52.9608, lon:6.5236, length:"4.555 km",
    desc:"La Catedral del motociclismo: acoge carreras desde 1925 y es el único trazado que ha estado en el calendario de MotoGP todos los años desde 1949." },
  { id:"cremona", name:"Cremona Circuit", country:"Italia", countryIso:"IT", city:"San Martino del Lago",
    categories:["WorldSBK"], tags:["Permanente"], lat:45.1400, lon:10.0050, length:"3.768 km" },
  { id:"most", name:"Autodrom Most", country:"Chequia", countryIso:"CZ", city:"Most",
    categories:["WorldSBK"], tags:["Permanente"], lat:50.5192, lon:13.6083, length:"4.212 km" },
  { id:"magny-cours", name:"Circuit de Nevers Magny-Cours", country:"Francia", countryIso:"FR", city:"Magny-Cours",
    categories:["WorldSBK","GTWS","F4"], tags:["Permanente","Historico"], lat:46.8642, lon:3.1633, length:"4.411 km",
    desc:"Sede del GP de Francia entre 1991 y 2008. Su asfalto es de los más lisos de Europa y la curva Adelaide, una horquilla muy cerrada, es su punto de adelantamiento." },
  { id:"estoril", name:"Circuito do Estoril", country:"Portugal", countryIso:"PT", city:"Estoril",
    categories:["WorldSBK"], tags:["Permanente","Historico"], lat:38.7506, lon:-9.3942, length:"4.182 km" },

  // ── IndyCar ─────────────────────────────────────────────────────────────
  { id:"indianapolis", name:"Indianapolis Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Indianápolis, Indiana",
    categories:["IndyCar","NASCAR","IMSA"], tags:["Permanente","Historico"], lat:39.7950, lon:-86.2350, length:"4.023 km",
    desc:"El Brickyard, inaugurado en 1909 y sede de las 500 Millas desde 1911. Su óvalo de 2,5 millas conserva una franja simbólica de ladrillo en la línea de meta." },
  { id:"road-america", name:"Road America", country:"EE.UU.", countryIso:"US", city:"Elkhart Lake, Wisconsin",
    categories:["IndyCar","IMSA","PorscheCup"], tags:["Permanente","Historico"], lat:43.7977, lon:-87.9890, length:"6.515 km",
    desc:"Cuatro millas por los bosques de Wisconsin, sin apenas modificaciones desde 1955. Rectas muy largas y frenadas de alta velocidad." },
  { id:"long-beach", name:"Long Beach Street Circuit", country:"EE.UU.", countryIso:"US", city:"Long Beach, California",
    categories:["IndyCar","IMSA"], tags:["Callejero","Historico"], lat:33.7701, lon:-118.1937, length:"3.167 km",
    desc:"El callejero más veterano de Norteamérica en activo. Acogió F1 entre 1976 y 1983 y hoy es la cita urbana clásica de IndyCar." },
  { id:"st-petersburg", name:"St. Petersburg Street Circuit", country:"EE.UU.", countryIso:"US", city:"San Petersburgo, Florida",
    categories:["IndyCar"], tags:["Callejero"], lat:27.7677, lon:-82.6376, length:"2.897 km" },
  { id:"phoenix-raceway", name:"Phoenix Raceway", country:"EE.UU.", countryIso:"US", city:"Avondale, Arizona",
    categories:["IndyCar","NASCAR"], tags:["Permanente"], lat:33.3750, lon:-112.3111, length:"1.645 km" },
  { id:"arlington", name:"Arlington Street Circuit", country:"EE.UU.", countryIso:"US", city:"Arlington, Texas",
    categories:["IndyCar"], tags:["Callejero"], lat:32.7473, lon:-97.0945, length:"4.393 km" },
  { id:"barber", name:"Barber Motorsports Park", country:"EE.UU.", countryIso:"US", city:"Birmingham, Alabama",
    categories:["IndyCar"], tags:["Permanente"], lat:33.5306, lon:-86.6194, length:"3.830 km" },
  { id:"detroit-street", name:"Detroit Street Circuit", country:"EE.UU.", countryIso:"US", city:"Detroit, Míchigan",
    categories:["IndyCar","IMSA"], tags:["Callejero"], lat:42.3297, lon:-83.0401, length:"2.645 km" },
  { id:"gateway", name:"World Wide Technology Raceway", country:"EE.UU.", countryIso:"US", city:"Madison, Illinois",
    categories:["IndyCar","NASCAR"], tags:["Permanente"], lat:38.6511, lon:-90.1355, length:"2.012 km" },
  { id:"iowa-speedway", name:"Iowa Speedway", country:"EE.UU.", countryIso:"US", city:"Newton, Iowa",
    categories:["IndyCar","NASCAR"], tags:["Permanente"], lat:41.6740, lon:-93.0150, length:"1.407 km" },
  { id:"toronto", name:"Exhibition Place (Toronto)", country:"Canadá", countryIso:"CA", city:"Toronto",
    categories:["IndyCar"], tags:["Callejero"], lat:43.6339, lon:-79.4222, length:"2.874 km" },
  { id:"laguna-seca", name:"WeatherTech Raceway Laguna Seca", country:"EE.UU.", countryIso:"US", city:"Monterey, California",
    categories:["IndyCar","IMSA"], tags:["Permanente","Historico"], lat:36.5844, lon:-121.7533, length:"3.602 km",
    desc:"Famoso por el Sacacorchos, una bajada ciega que pierde unos 18 metros de altura en apenas dos curvas. Es uno de los tramos más reconocibles del automovilismo." },
  { id:"portland", name:"Portland International Raceway", country:"EE.UU.", countryIso:"US", city:"Portland, Oregón",
    categories:["IndyCar"], tags:["Permanente"], lat:45.5951, lon:-122.6944, length:"3.169 km" },
  { id:"milwaukee", name:"Milwaukee Mile", country:"EE.UU.", countryIso:"US", city:"West Allis, Wisconsin",
    categories:["IndyCar"], tags:["Permanente","Historico"], lat:43.0197, lon:-88.0126, length:"1.660 km" },
  { id:"nashville-ss", name:"Nashville Superspeedway", country:"EE.UU.", countryIso:"US", city:"Lebanon, Tennessee",
    categories:["IndyCar","NASCAR"], tags:["Permanente"], lat:36.0459, lon:-86.4085, length:"2.145 km" },

  // ── NASCAR ──────────────────────────────────────────────────────────────
  { id:"daytona", name:"Daytona International Speedway", country:"EE.UU.", countryIso:"US", city:"Daytona Beach, Florida",
    categories:["NASCAR","IMSA","PorscheCup"], tags:["Permanente","Historico"], lat:29.1853, lon:-81.0686, length:"4.023 km",
    desc:"Óvalo de 2,5 millas con peraltes de 31 grados. Acoge la Daytona 500 de NASCAR y, en su variante interior, las 24 Horas de Daytona." },
  { id:"talladega", name:"Talladega Superspeedway", country:"EE.UU.", countryIso:"US", city:"Talladega, Alabama",
    categories:["NASCAR"], tags:["Permanente"], lat:33.5722, lon:-86.0678, length:"4.281 km",
    desc:"El óvalo más largo y rápido de NASCAR. Las velocidades obligan a usar placas restrictoras y provocan carreras en pelotón cerrado." },
  { id:"sonoma", name:"Sonoma Raceway", country:"EE.UU.", countryIso:"US", city:"Sonoma, California",
    categories:["NASCAR"], tags:["Permanente"], lat:38.1614, lon:-122.4544, length:"3.911 km" },
  { id:"atlanta", name:"EchoPark Speedway (Atlanta)", country:"EE.UU.", countryIso:"US", city:"Hampton, Georgia",
    categories:["NASCAR"], tags:["Permanente"], lat:33.3866, lon:-84.3158, length:"2.478 km" },
  { id:"homestead", name:"Homestead-Miami Speedway", country:"EE.UU.", countryIso:"US", city:"Homestead, Florida",
    categories:["NASCAR","FormulaE"], tags:["Permanente"], lat:25.4518, lon:-80.4089, length:"2.414 km" },
  { id:"las-vegas-ms", name:"Las Vegas Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Las Vegas, Nevada",
    categories:["NASCAR"], tags:["Permanente"], lat:36.2720, lon:-115.0110, length:"2.414 km" },
  { id:"martinsville", name:"Martinsville Speedway", country:"EE.UU.", countryIso:"US", city:"Martinsville, Virginia",
    categories:["NASCAR"], tags:["Permanente","Historico"], lat:36.6341, lon:-79.8511, length:"0.847 km" },
  { id:"darlington", name:"Darlington Raceway", country:"EE.UU.", countryIso:"US", city:"Darlington, Carolina del Sur",
    categories:["NASCAR"], tags:["Permanente","Historico"], lat:34.2954, lon:-79.9046, length:"2.198 km" },
  { id:"bristol", name:"Bristol Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Bristol, Tennessee",
    categories:["NASCAR"], tags:["Permanente","Historico"], lat:36.5156, lon:-82.2570, length:"0.858 km" },
  { id:"north-wilkesboro", name:"North Wilkesboro Speedway", country:"EE.UU.", countryIso:"US", city:"North Wilkesboro, Carolina del Norte",
    categories:["NASCAR"], tags:["Permanente","Historico"], lat:36.1768, lon:-81.0654, length:"1.004 km" },
  { id:"texas-ms", name:"Texas Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Fort Worth, Texas",
    categories:["NASCAR"], tags:["Permanente"], lat:33.0372, lon:-97.2822, length:"2.414 km" },
  { id:"kansas", name:"Kansas Speedway", country:"EE.UU.", countryIso:"US", city:"Kansas City, Kansas",
    categories:["NASCAR"], tags:["Permanente"], lat:39.1155, lon:-94.8308, length:"2.414 km" },
  { id:"charlotte", name:"Charlotte Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Concord, Carolina del Norte",
    categories:["NASCAR"], tags:["Permanente","Historico"], lat:35.3522, lon:-80.6828, length:"2.414 km" },
  { id:"dover", name:"Dover Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Dover, Delaware",
    categories:["NASCAR"], tags:["Permanente"], lat:39.1897, lon:-75.5305, length:"1.609 km" },
  { id:"new-hampshire", name:"New Hampshire Motor Speedway", country:"EE.UU.", countryIso:"US", city:"Loudon, New Hampshire",
    categories:["NASCAR"], tags:["Permanente"], lat:43.3627, lon:-71.4614, length:"1.703 km" },
  { id:"michigan", name:"Michigan International Speedway", country:"EE.UU.", countryIso:"US", city:"Brooklyn, Míchigan",
    categories:["NASCAR"], tags:["Permanente"], lat:42.0648, lon:-84.2410, length:"3.219 km" },
  { id:"pocono", name:"Pocono Raceway", country:"EE.UU.", countryIso:"US", city:"Long Pond, Pensilvania",
    categories:["NASCAR"], tags:["Permanente"], lat:41.0546, lon:-75.5117, length:"4.023 km" },
  { id:"richmond", name:"Richmond Raceway", country:"EE.UU.", countryIso:"US", city:"Richmond, Virginia",
    categories:["NASCAR"], tags:["Permanente"], lat:37.5921, lon:-77.4197, length:"1.207 km" },
  { id:"san-diego-street", name:"San Diego Street Circuit (Naval Base Coronado)", country:"EE.UU.", countryIso:"US", city:"San Diego, California",
    categories:["NASCAR"], tags:["Callejero"], lat:32.6859, lon:-117.1936 },

  // ── WEC ─────────────────────────────────────────────────────────────────
  { id:"sarthe", name:"Circuit de la Sarthe", country:"Francia", countryIso:"FR", city:"Le Mans",
    categories:["WEC"], tags:["Permanente","Historico"], lat:47.9499, lon:0.2069, length:"13.626 km",
    desc:"El Circuit de la Sarthe de Le Mans utiliza carreteras públicas y supera los 13 km. La recta de Hunaudières, hoy partida por dos chicanes, llevó a los prototipos más allá de los 400 km/h en los años ochenta." },
  { id:"imola", name:"Autodromo Enzo e Dino Ferrari", country:"Italia", countryIso:"IT", city:"Imola",
    categories:["WEC","ELMS","F4","PorscheCup"], tags:["Permanente","Historico"], lat:44.3439, lon:11.7167, length:"4.909 km",
    desc:"Autodromo Enzo e Dino Ferrari, uno de los pocos trazados antihorarios del calendario. Rápido, con pianos altos y escapatorias cortas; Tamburello y la Variante Alta marcan su carácter." },
  { id:"fuji", name:"Fuji Speedway", country:"Japón", countryIso:"JP", city:"Oyama",
    categories:["WEC","SuperFormula","F4","PorscheCup"], tags:["Permanente","Historico"], lat:35.3717, lon:138.9272, length:"4.563 km",
    desc:"A los pies del monte Fuji, con una recta principal de 1,5 km, una de las más largas de Japón. La niebla de la zona es un factor recurrente." },
  { id:"watkins-glen", name:"Watkins Glen International", country:"EE.UU.", countryIso:"US", city:"Watkins Glen, Nueva York",
    categories:["IMSA","NASCAR","PorscheCup"], tags:["Permanente","Historico"], lat:42.3369, lon:-76.9272, length:"5.430 km",
    desc:"Trazado histórico del estado de Nueva York que acogió el GP de Estados Unidos entre 1961 y 1980. Hoy es cita fija de IMSA y NASCAR." },

  // ── IMSA ────────────────────────────────────────────────────────────────
  { id:"sebring", name:"Sebring International Raceway", country:"EE.UU.", countryIso:"US", city:"Sebring, Florida",
    categories:["IMSA","PorscheCup"], tags:["Permanente","Historico"], lat:27.4547, lon:-81.3492, length:"6.019 km",
    desc:"Antigua base aérea cuyo asfalto conserva las losas de hormigón originales de la pista de aviación. Sus baches son legendarios y castigan brutalmente a los prototipos." },
  { id:"mid-ohio", name:"Mid-Ohio Sports Car Course", country:"EE.UU.", countryIso:"US", city:"Lexington, Ohio",
    categories:["IMSA","IndyCar"], tags:["Permanente"], lat:40.6892, lon:-82.6325, length:"3.634 km" },
  { id:"ctmp", name:"Canadian Tire Motorsport Park (Mosport)", country:"Canadá", countryIso:"CA", city:"Bowmanville, Ontario",
    categories:["IMSA"], tags:["Permanente","Historico"], lat:44.0554, lon:-78.6756, length:"3.957 km" },
  { id:"vir", name:"Virginia International Raceway", country:"EE.UU.", countryIso:"US", city:"Alton, Virginia",
    categories:["IMSA"], tags:["Permanente"], lat:36.5606, lon:-79.2039, length:"5.263 km" },
  { id:"road-atlanta", name:"Michelin Raceway Road Atlanta", country:"EE.UU.", countryIso:"US", city:"Braselton, Georgia",
    categories:["IMSA"], tags:["Permanente","Historico"], lat:34.1481, lon:-83.8156, length:"4.088 km" },

  // ── GT World Challenge ──────────────────────────────────────────────────
  { id:"nurburgring-nordschleife", name:"Nürburgring-Nordschleife", country:"Alemania", countryIso:"DE", city:"Nürburg",
    categories:["GTWS","F4"], tags:["Permanente","Historico"], lat:50.3356, lon:6.9475, length:"20.832 km", record:"6:25.91 — Bellof (1983)",
    desc:"El Infierno Verde: más de 20 kilómetros y unas 73 curvas por el macizo del Eifel. La F1 dejó de correr allí tras el accidente de Lauda en 1976; hoy acoge resistencia y turismos." },
  { id:"paul-ricard", name:"Circuit Paul Ricard", country:"Francia", countryIso:"FR", city:"Le Castellet",
    categories:["GTWS","ELMS","F4"], tags:["Permanente","Historico"], lat:43.2506, lon:5.7917, length:"5.842 km",
    desc:"Reconocible por sus escapatorias pintadas a rayas azules y rojas, un asfalto abrasivo que frena en lugar de la grava. Su recta Mistral llega a 1,8 km." },
  { id:"misano", name:"Misano World Circuit Marco Simoncelli", country:"Italia", countryIso:"IT", city:"Misano Adriático",
    categories:["GTWS","WorldSBK","MotoGP","F4","PorscheCup"], tags:["Permanente"], lat:43.9617, lon:12.6844, length:"4.226 km",
    desc:"Circuito costero del Adriático rebautizado en honor a Marco Simoncelli. Se recorre en sentido antihorario desde 2007." },
  { id:"brands-hatch", name:"Brands Hatch", country:"Reino Unido", countryIso:"GB", city:"West Kingsdown, Kent",
    categories:["GTWS","F4","PorscheCup"], tags:["Permanente","Historico"], lat:51.3569, lon:0.2631, length:"3.916 km",
    desc:"Trazado británico de fuerte desnivel con dos configuraciones: el corto Indy y el largo Grand Prix, que se adentra en el bosque. Paddock Hill Bend es su curva insignia." },
  { id:"nurburgring-gp", name:"Nürburgring (GP-Strecke)", country:"Alemania", countryIso:"DE", city:"Nürburg",
    categories:["GTWS","DTM","PorscheCup"], tags:["Permanente"], lat:50.3320, lon:6.9420, length:"5.148 km",
    desc:"Trazado moderno construido junto al Nordschleife para sustituirlo en las grandes citas. Mucho más corto y seguro, con un estadio de curvas lentas en el sector final." },
  { id:"hockenheim", name:"Hockenheimring", country:"Alemania", countryIso:"DE", city:"Hockenheim",
    categories:["GTWS","DTM","ELMS","F4","PorscheCup"], tags:["Permanente","Historico"], lat:49.3278, lon:8.5656, length:"4.574 km",
    desc:"Perdió sus míticas rectas por el bosque en la remodelación de 2002, pero conserva el Motodrom, el estadio de curvas lentas rodeado de gradas." },

  // ── DTM ─────────────────────────────────────────────────────────────────
  { id:"lausitzring", name:"Lausitzring", country:"Alemania", countryIso:"DE", city:"Klettwitz",
    categories:["DTM","F4","PorscheCup"], tags:["Permanente"], lat:51.5333, lon:13.9333, length:"3.478 km" },
  { id:"norisring", name:"Norisring", country:"Alemania", countryIso:"DE", city:"Núremberg",
    categories:["DTM","PorscheCup"], tags:["Callejero"], lat:49.4267, lon:11.1136, length:"2.300 km",
    desc:"Callejero de Núremberg trazado alrededor de la antigua tribuna de Zeppelinfeld. Solo 2,3 km, prácticamente dos rectas unidas por horquillas." },
  { id:"oschersleben", name:"Motorsport Arena Oschersleben", country:"Alemania", countryIso:"DE", city:"Oschersleben",
    categories:["DTM","F4","PorscheCup"], tags:["Permanente"], lat:52.0297, lon:11.2806, length:"3.696 km" },

  // ── Supercars ───────────────────────────────────────────────────────────
  { id:"mount-panorama", name:"Mount Panorama Circuit (Bathurst)", country:"Australia", countryIso:"AU", city:"Bathurst",
    categories:["Supercars"], tags:["Permanente","Historico"], lat:-33.4511, lon:149.5517, length:"6.213 km",
    desc:"El circuito de Bathurst sube y baja una montaña real con 174 metros de desnivel y muros a ambos lados. Sede de los 1000 km, la carrera más importante de Supercars." },
  { id:"hidden-valley", name:"Hidden Valley Raceway", country:"Australia", countryIso:"AU", city:"Darwin",
    categories:["Supercars"], tags:["Permanente"], lat:-12.4453, lon:130.9583, length:"2.900 km" },
  { id:"symmons-plains", name:"Symmons Plains Raceway", country:"Australia", countryIso:"AU", city:"Launceston, Tasmania",
    categories:["Supercars"], tags:["Permanente"], lat:-41.6406, lon:147.2042, length:"2.411 km" },
  { id:"adelaide", name:"Adelaide Street Circuit", country:"Australia", countryIso:"AU", city:"Adelaida",
    categories:["Supercars"], tags:["Callejero","Historico"], lat:-34.9275, lon:138.6172, length:"3.219 km" },
  { id:"sydney-msp", name:"Sydney Motorsport Park", country:"Australia", countryIso:"AU", city:"Eastern Creek, Sídney",
    categories:["Supercars","F4"], tags:["Permanente"], lat:-33.8047, lon:150.8678, length:"3.930 km" },
  { id:"wanneroo", name:"Wanneroo Raceway", country:"Australia", countryIso:"AU", city:"Perth",
    categories:["Supercars"], tags:["Permanente"], lat:-31.6644, lon:115.7897, length:"2.411 km" },
  { id:"winton", name:"Winton Motor Raceway", country:"Australia", countryIso:"AU", city:"Benalla, Victoria",
    categories:["Supercars"], tags:["Permanente"], lat:-36.5164, lon:146.0864, length:"3.000 km" },
  { id:"townsville", name:"Townsville Street Circuit", country:"Australia", countryIso:"AU", city:"Townsville, Queensland",
    categories:["Supercars"], tags:["Callejero"], lat:-19.2664, lon:146.8057, length:"2.860 km" },
  { id:"queensland-raceway", name:"Queensland Raceway", country:"Australia", countryIso:"AU", city:"Ipswich, Queensland",
    categories:["Supercars"], tags:["Permanente"], lat:-27.6900, lon:152.6543, length:"3.126 km" },
  { id:"the-bend", name:"The Bend Motorsport Park", country:"Australia", countryIso:"AU", city:"Tailem Bend, Australia Meridional",
    categories:["Supercars"], tags:["Permanente"], lat:-35.1000, lon:139.4000, length:"4.950 km" },
  { id:"sandown", name:"Sandown International Raceway", country:"Australia", countryIso:"AU", city:"Melbourne",
    categories:["Supercars"], tags:["Permanente","Historico"], lat:-37.9494, lon:145.1650, length:"3.104 km" },
  { id:"surfers-paradise", name:"Surfers Paradise Street Circuit", country:"Australia", countryIso:"AU", city:"Gold Coast, Queensland",
    categories:["Supercars"], tags:["Callejero"], lat:-27.9931, lon:153.4265, length:"2.960 km" },
  { id:"taupo", name:"Taupō International Motorsport Park", country:"Nueva Zelanda", countryIso:"NZ", city:"Taupō",
    categories:["Supercars"], tags:["Permanente"], lat:-38.6600, lon:176.1167 },

  // ── Formula E (circuitos urbanos) ──────────────────────────────────────
  { id:"fe-sao-paulo", name:"E-Prix São Paulo", country:"Brasil", countryIso:"BR", city:"São Paulo",
    categories:["FormulaE"], tags:["Callejero"], lat:-23.5950, lon:-46.6300 },
  { id:"fe-berlin", name:"E-Prix Berlín (Tempelhof)", country:"Alemania", countryIso:"DE", city:"Berlín",
    categories:["FormulaE"], tags:["Callejero"], lat:52.4730, lon:13.4020 },
  { id:"fe-madrid", name:"E-Prix Madrid", country:"España", countryIso:"ES", city:"Madrid",
    categories:["FormulaE"], tags:["Callejero"], lat:40.4400, lon:-3.6000 },
  { id:"fe-sanya", name:"Sanya Street Circuit", country:"China", countryIso:"CN", city:"Sanya",
    categories:["FormulaE"], tags:["Callejero"], lat:18.2528, lon:109.5119 },
  { id:"fe-jakarta", name:"Jakarta International E-Prix Circuit", country:"Indonesia", countryIso:"ID", city:"Yakarta",
    categories:["FormulaE"], tags:["Callejero"], lat:-6.1256, lon:106.8408 },
  { id:"fe-london", name:"ExCeL London E-Prix Circuit", country:"Reino Unido", countryIso:"GB", city:"Londres",
    categories:["FormulaE"], tags:["Callejero"], lat:51.5083, lon:0.0297 },
  { id:"fe-tokyo", name:"Tokyo Street Circuit (Big Sight)", country:"Japón", countryIso:"JP", city:"Tokio",
    categories:["FormulaE"], tags:["Callejero"], lat:35.6300, lon:139.7940 },

  // ── Circuitos exclusivos de las series feeder (F4 y Porsche Cup regionales) ──
  { id:"vallelunga", name:"Autodromo Vallelunga Piero Taruffi", country:"Italia", countryIso:"IT", city:"Campagnano di Roma",
    categories:["F4","PorscheCup"], tags:["Permanente"], lat:42.1578, lon:12.3717, length:"4.085 km",
    desc:"Circuito romano de trazado compacto y asfalto abrasivo, sede habitual de los campeonatos italianos de monoplazas y GT." },
  { id:"navarra", name:"Circuito de Navarra", country:"España", countryIso:"ES", city:"Los Arcos",
    categories:["F4"], tags:["Permanente"], lat:42.5386, lon:-2.0192, length:"3.933 km" },
  { id:"ales", name:"Pôle Mécanique Alès Cévennes", country:"Francia", countryIso:"FR", city:"Saint-Martin-de-Valgalgues",
    categories:["F4"], tags:["Permanente"], lat:44.1551, lon:4.0707, length:"2.500 km", website:"https://www.pole-mecanique.fr" },
  { id:"oulton-park", name:"Oulton Park", country:"Reino Unido", countryIso:"GB", city:"Little Budworth, Cheshire",
    categories:["F4","PorscheCup"], tags:["Permanente","Historico"], lat:53.1806, lon:-2.6136, length:"4.332 km",
    desc:"Circuito de parque en Cheshire, estrecho, ondulado y sin apenas escapatorias. Su carácter de carretera rural lo hace muy exigente." },
  { id:"snetterton", name:"Snetterton Circuit", country:"Reino Unido", countryIso:"GB", city:"Norfolk",
    categories:["F4","PorscheCup"], tags:["Permanente"], lat:52.4644, lon:0.9483, length:"4.779 km",
    desc:"Antiguo aeródromo de Norfolk reconvertido en circuito. Su configuración de 300 combina rectas largas con un sector técnico muy lento." },
  { id:"okayama", name:"Okayama International Circuit", country:"Japón", countryIso:"JP", city:"Mimasaka",
    categories:["F4","SuperFormula"], tags:["Permanente"], lat:34.9153, lon:134.2208, length:"3.703 km",
    desc:"Antes conocido como TI Circuit Aida, acogió dos grandes premios de F1 en 1994 y 1995 bajo el nombre de GP del Pacífico." },
  { id:"anderstorp", name:"Scandinavian Raceway", country:"Suecia", countryIso:"SE", city:"Anderstorp",
    categories:["PorscheCup"], tags:["Permanente","Historico"], lat:57.2647, lon:13.6019, length:"4.025 km",
    desc:"El Scandinavian Raceway acogió el GP de Suecia de F1 entre 1973 y 1978. Su recta principal es literalmente la pista de un aeródromo." },
  { id:"knutstorp", name:"Ring Knutstorp", country:"Suecia", countryIso:"SE", city:"Kågeröd",
    categories:["PorscheCup"], tags:["Permanente"], lat:55.9950, lon:13.1650, length:"2.070 km",
    desc:"Trazado sueco corto y con mucho desnivel, montado sobre los terrenos de un castillo del siglo XVI." },
  { id:"mantorp", name:"Mantorp Park", country:"Suecia", countryIso:"SE", city:"Mantorp",
    categories:["PorscheCup"], tags:["Permanente"], lat:58.3536, lon:15.2842, length:"3.106 km" },
  { id:"rudskogen", name:"Rudskogen Motorsenter", country:"Noruega", countryIso:"NO", city:"Rakkestad",
    categories:["PorscheCup"], tags:["Permanente"], lat:59.3819, lon:11.2500, length:"3.250 km" },
  { id:"ahvenisto", name:"Ahvenisto Race Circuit", country:"Finlandia", countryIso:"FI", city:"Hämeenlinna",
    categories:["PorscheCup"], tags:["Permanente","Historico"], lat:61.0022, lon:24.4022, length:"2.876 km",
    desc:"Circuito finlandés trazado sobre una cresta glaciar, con desniveles pronunciados y un entorno boscoso muy cerrado." },
].map(c => ({
  ...c,
  // Orden: la foto escrita en la propia entrada manda; si no, la de la tabla
  // FOTOS_CIRCUITO; si tampoco, null y se busca en Wikipedia por nombre.
  image: c.image ?? FOTOS_CIRCUITO[c.id] ?? null,
  // Autor y licencia de esa foto: mostrarlos es condición de la licencia.
  credito: CREDITOS_FOTO[c.id] ?? null,
  // true = no preguntar a Wikipedia: devuelve algo equivocado y es preferible
  // quedarse con el trazado dibujado (ver SIN_FOTO).
  sinFoto: SIN_FOTO.has(c.id),
  website: c.website ?? null,  // sin web oficial — pendiente de fuente real, no inventada
  googleMaps: `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}`,
}));

export const ALL_CATEGORY_KEYS = Object.keys(CATEGORIES);
export const ALL_TAG_KEYS = Object.keys(TYPE_TAGS);

// Nombre del país en el idioma activo. `country` en los datos está siempre en
// español (es el idioma fuente); countryIso permite traducirlo sin mantener 33
// nombres × 6 idiomas a mano. Con caché por (idioma, iso): Intl.DisplayNames es
// razonablemente costoso de instanciar y esto se llama por cada circuito visible.
const cacheDisplayNames = new Map();
const cachePaises = new Map();
export function countryName(c, lang) {
  if (!c.countryIso) return c.country;
  const clave = `${lang}:${c.countryIso}`;
  if (cachePaises.has(clave)) return cachePaises.get(clave);
  let dn = cacheDisplayNames.get(lang);
  if (!dn) {
    try { dn = new Intl.DisplayNames([lang], { type: "region" }); }
    catch { dn = null; }
    cacheDisplayNames.set(lang, dn);
  }
  const nombre = dn?.of(c.countryIso) || c.country;
  cachePaises.set(clave, nombre);
  return nombre;
}

// Resumen breve del circuito para popups y fichas.
//
// Las 63 descripciones escritas a mano (`desc`) están en español: son contenido
// editorial, no interfaz, y traducirlas es una tarea aparte. Por eso solo se
// usan en español; en el resto de idiomas se compone un resumen con los datos
// que ya existen (tipo, longitud, ciudad, series), traducible y sin inventar
// nada. Cuando haya descripciones traducidas, bastará con darles prioridad.
export function circuitSummary(c, t, lang = "es") {
  if (c.desc && lang === "es") return c.desc;

  const callejero = c.tags.includes("Callejero");
  const historico = c.tags.includes("Historico");
  const tipo = t(`circuit.type.${callejero
    ? (historico ? "streetHistoric" : "street")
    : (historico ? "permanentHistoric" : "permanent")}`);

  const cats = c.categories.map(k => CATEGORIES[k]?.label || k);
  const catTxt = cats.length > 1
    ? `${cats.slice(0, -1).join(", ")} ${t("circuit.and")} ${cats[cats.length - 1]}`
    : cats[0];

  const vars = { tipo, len: c.length, city: c.city, country: countryName(c, lang), cats: catTxt };
  return c.length ? t("circuit.summary", vars) : t("circuit.summaryNoLen", vars);
}
