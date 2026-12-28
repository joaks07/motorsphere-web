// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · scripts/retirados.js — ¿sigue corriendo este piloto?
//
//  Lógica sin red de actualizar-retirados.mjs. Que un piloto no aparezca en
//  ninguna de nuestras tablas no dice que se haya retirado: puede correr en
//  una serie que no seguimos o haberse quedado sin volante un año. Lo que se
//  usa es lo que dice la primera frase de su artículo de Wikipedia, que es
//  donde se escribe: «is a German former racing driver».
//
//  Se marca retirado solo con eso dicho y sin nada que lo contradiga en la
//  entradilla («former Formula One driver who currently competes in…» es un
//  piloto en activo). Lo que no está claro se queda sin marcar: es preferible
//  no decir nada a retirar a alguien que sigue corriendo.
// ════════════════════════════════════════════════════════════════════════════

// Lo que hace de la entradilla la de un piloto (y no la de un futbolista que
// se llama igual).
const OFICIO = /\b(racing|race car|racecar|motorcycle|motorsport|rally|stock car|sports car|endurance|kart)\b[^.]{0,40}?\b(driver|racer|rider|competitor)s?\b|\b(formula one|formula 1|formula e|indycar|nascar|motogp|superbike|rally)\b[^.]{0,20}?\b(driver|racer|rider)s?\b|\b(driver|rider)\b[^.]{0,40}\b(formula|nascar|indycar|motogp|superbike|championship|series)\b/i;
const RETIRADO = /(?<!semi-)\b(former|retired)\b[^.;]{0,60}?\b(driver|racer|rider|motorcyclist)\b/i;
const EN_ACTIVO = /\b(currently|competes|competing|who races|races (in|for)|drives (in|for)|rides (in|for)|is set to|will (race|drive|compete)|returned to|has returned)\b/i;

// Un artículo de otra cosa no dice nada de este piloto: Jon Armstrong, de
// rallies, salía retirado por un corredor de speedway que se llama igual. Y un
// ex del Mundial de motos que aquí corre en coches sigue en activo.
const SPEEDWAY = /\bspeedway\b[^.]{0,20}\brider\b/i;
const DE_MOTO = /\b(motorcycle|motorcyclist|superbike|motocross|rider)\b/i;
const DE_COCHE = /\b(racing|rally|race car|racecar|stock car|sports car|formula \w+|endurance)\b[^.]{0,40}?\bdriver\b/i;

const otraDisciplina = (frase, enMoto) => {
  if (SPEEDWAY.test(frase)) return true;
  if (enMoto === undefined) return false;
  const moto = DE_MOTO.test(frase), coche = DE_COCHE.test(frase);
  return enMoto ? coche && !moto : moto && !coche;
};

// El artículo los da por retirados y aquí han corrido (o estaban inscritos)
// después: Takagi en la F4 de Japón de 2026, Kox en la resistencia asiática de
// 2022. Lo que no está claro no se marca.
export const NO_MARCAR = new Set(["toranosuketakagi", "peterkox"]);

/** Las dos primeras frases del texto (las que dicen quién es). */
export function entradilla(texto) {
  const limpio = (texto || "").replace(/\([^()]*\)/g, " ").replace(/\s+/g, " ").trim();
  return limpio.split(/(?<=[a-z0-9)\]]\.)\s+(?=[A-Z])/).slice(0, 2).join(" ");
}

/**
 * @param {string} texto  la entradilla del artículo (texto plano)
 * @param {boolean} [enMoto]  si su última temporada aquí es de motos
 * @returns {"retirado"|"activo"|null}  null si no es un piloto o no está claro
 */
export function estadoSegunEntradilla(texto, enMoto) {
  const e = entradilla(texto);
  if (!e || !OFICIO.test(e)) return null;
  const primera = e.split(/(?<=\.)\s+/)[0];
  if (otraDisciplina(primera, enMoto)) return null;
  if (/\bwas an?\b/i.test(primera) && !/\bis an?\b/i.test(primera)) return null;   // fallecido
  // «is an Italian racing driver, former motorcycle racer»: lo que es AHORA va
  // antes de «former».
  const antes = (primera.match(/\bis an?\b(.*?)(?<!semi-)\b(former|retired)\b/i) || [])[1] || "";
  const sigue = /\b(driver|racer|rider)\b/i.test(antes);
  if (RETIRADO.test(primera) && !EN_ACTIVO.test(e) && !sigue) return "retirado";
  if (sigue) return "activo";
  if (/\bis an?\b/i.test(primera) && (!RETIRADO.test(primera) || EN_ACTIVO.test(e))) return "activo";
  return null;
}

/** El fichero src/data/retirados.auto.js. */
export function ficheroRetirados(retirados) {
  const lineas = Object.entries(retirados).sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  return `// GENERADO por scripts/actualizar-retirados.mjs. No editar a mano.
//
// Pilotos que han corrido en alguna de nuestras series (temporada en curso o
// Histórico) y cuyo artículo de Wikipedia (CC BY-SA 4.0) los presenta como
// retirados («former racing driver»). Clave: claveNombre del nombre.
// \`ultima\`: su última temporada en nuestros datos.
export const RETIRADOS = {
${lineas.join("\n")}
};
`;
}
