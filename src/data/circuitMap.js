// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE - data/circuitMap.js
//  Coordenadas de circuitos [lat, lon] + siluetas de continentes (equirectangular).
//  Migrado del mapa D3 de App.jsx, pero sin dependencia de d3/topojson:
//  proyección equirectangular directa sobre un viewBox 800×400.
//    x = (lon + 180) / 360 * 800
//    y = (90  - lat) / 180 * 400
// ════════════════════════════════════════════════════════════════════════════

export const MAP_W = 800;
export const MAP_H = 400;

export const project = (lon, lat) => [
  ((lon + 180) / 360) * MAP_W,
  ((90 - lat) / 180) * MAP_H,
];

// Circuitos por serie. `s` usa los códigos del mapa (F1, MotoGP, SBK, IndyCar, NASCAR, WEC, FE)
export const CIRCUIT_COORDS = [
  // F1
  { n:"Bahrain",         s:"F1",      lat:26.03,  lon:50.51 },
  { n:"Jeddah",          s:"F1",      lat:21.63,  lon:39.10 },
  { n:"Melbourne",       s:"F1",      lat:-37.85, lon:144.97 },
  { n:"Shanghai",        s:"F1",      lat:31.34,  lon:121.22 },
  { n:"Miami",           s:"F1",      lat:25.96,  lon:-80.24 },
  { n:"Mónaco",          s:"F1",      lat:43.74,  lon:7.43 },
  { n:"Montréal",        s:"F1",      lat:45.51,  lon:-73.52 },
  { n:"Barcelona",       s:"F1",      lat:41.57,  lon:2.26 },
  { n:"Spielberg",       s:"F1",      lat:47.22,  lon:14.76 },
  { n:"Silverstone",     s:"F1",      lat:52.07,  lon:-1.02 },
  { n:"Hungaroring",     s:"F1",      lat:47.58,  lon:19.25 },
  { n:"Spa",             s:"F1",      lat:50.44,  lon:5.97 },
  { n:"Zandvoort",       s:"F1",      lat:52.39,  lon:4.54 },
  { n:"Monza",           s:"F1",      lat:45.62,  lon:9.29 },
  { n:"Singapore",       s:"F1",      lat:1.29,   lon:103.86 },
  { n:"COTA Austin",     s:"F1",      lat:30.13,  lon:-97.64 },
  { n:"Ciudad de México",s:"F1",      lat:19.40,  lon:-99.09 },
  { n:"São Paulo",       s:"F1",      lat:-23.70, lon:-46.70 },
  { n:"Las Vegas",       s:"F1",      lat:36.11,  lon:-115.17 },
  { n:"Lusail",          s:"F1",      lat:25.49,  lon:51.45 },
  { n:"Yas Marina",      s:"F1",      lat:24.47,  lon:54.60 },
  // MotoGP
  { n:"Buriram",            s:"MotoGP", lat:14.95,  lon:102.52 },
  { n:"Termas de Río Hondo",s:"MotoGP", lat:-27.48, lon:-64.94 },
  { n:"COTA (MotoGP)",      s:"MotoGP", lat:30.13,  lon:-97.64 },
  { n:"Jerez",              s:"MotoGP", lat:36.71,  lon:-6.03 },
  { n:"Le Mans (MotoGP)",   s:"MotoGP", lat:47.96,  lon:0.21 },
  { n:"Mugello",            s:"MotoGP", lat:43.99,  lon:11.37 },
  { n:"Sachsenring",        s:"MotoGP", lat:50.79,  lon:12.68 },
  { n:"Balaton Park",       s:"MotoGP", lat:46.89,  lon:17.84 },
  { n:"Red Bull Ring",      s:"MotoGP", lat:47.22,  lon:14.76 },
  { n:"Motegi",             s:"MotoGP", lat:36.53,  lon:140.00 },
  { n:"Phillip Island",     s:"MotoGP", lat:-38.49, lon:145.24 },
  { n:"Sepang",             s:"MotoGP", lat:2.76,   lon:101.74 },
  { n:"Valencia",           s:"MotoGP", lat:39.49,  lon:-0.63 },
  { n:"Portimão",           s:"MotoGP", lat:37.23,  lon:-8.54 },
  // WorldSBK
  { n:"Phillip Island (SBK)",s:"SBK",   lat:-38.49, lon:145.24 },
  { n:"Donington Park",     s:"SBK",     lat:52.83,  lon:-1.37 },
  { n:"Aragón",             s:"SBK",     lat:41.16,  lon:-0.54 },
  { n:"Assen",              s:"SBK",     lat:52.96,  lon:6.52 },
  // IndyCar
  { n:"Indianapolis",       s:"IndyCar", lat:39.79,  lon:-86.24 },
  { n:"Road America",       s:"IndyCar", lat:43.80,  lon:-87.99 },
  { n:"Long Beach",         s:"IndyCar", lat:33.77,  lon:-118.19 },
  // NASCAR
  { n:"Daytona",            s:"NASCAR",  lat:29.19,  lon:-81.07 },
  { n:"Talladega",          s:"NASCAR",  lat:33.57,  lon:-86.07 },
  { n:"Sonoma",             s:"NASCAR",  lat:38.16,  lon:-122.45 },
  // WEC
  { n:"Circuit de la Sarthe",s:"WEC",    lat:47.96,  lon:0.21 },
  { n:"Imola (WEC)",        s:"WEC",     lat:44.34,  lon:11.72 },
  { n:"Fuji",               s:"WEC",     lat:35.37,  lon:138.93 },
  // Formula E
  { n:"E-Prix São Paulo",   s:"FE",      lat:-23.70, lon:-46.70 },
  { n:"E-Prix Berlín",      s:"FE",      lat:52.50,  lon:13.40 },
  { n:"E-Prix Madrid",      s:"FE",      lat:40.41,  lon:-3.70 },
];

// Colores por serie del mapa (códigos cortos del mapa)
export const MAP_SERIES_COLORS = {
  F1:"#ef4444", MotoGP:"#ff6b35", SBK:"#ec4899", IndyCar:"#a855f7",
  NASCAR:"#f2ca50", WEC:"#60a5fa", FE:"#2dd4bf",
};

// Siluetas de continentes para viewBox 800×400 (equirectangular). Trazos angulares
// — estética blueprint, no cartografía precisa. (Fallback del mapa D3 original.)
export const CONT_PATHS = [
  "M72,60 L235,48 L285,125 L270,200 L215,225 L145,218 L88,178 L62,124 Z",   // Norteamérica
  "M210,222 L295,220 L318,295 L285,360 L215,368 L192,308 Z",                // Sudamérica
  "M455,72 L558,60 L572,108 L548,130 L508,134 L464,122 L458,100 Z",         // Europa
  "M448,118 L558,115 L580,198 L558,305 L490,315 L440,250 Z",                // África
  "M558,62 L802,58 L825,138 L762,175 L685,200 L635,180 L578,158 L552,112 Z",// Asia
  "M698,262 L792,258 L812,315 L774,350 L696,334 Z",                         // Oceanía
  "M330,32 L425,28 L428,82 L378,92 L325,72 Z",                              // Groenlandia
];
