// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/palmares.js — el palmarés, corregido con el Histórico
//
//  El palmarés de cada serie se escribió a mano y tiene errores. Para los años
//  cuya clasificación final está archivada (seasonArchive.auto.js, leída de
//  Wikipedia y revisada), su campeón sustituye al escrito a mano cuando no
//  coinciden, y entra el año que faltaba. La nota («star») de una entrada
//  corregida se quita: hablaba de otro piloto.
// ════════════════════════════════════════════════════════════════════════════

/**
 * @param {Record<string, Array<{y:number, d:string, n:string, t:string, w:number|null, star?:string}>>} manual
 * @param {Record<string, Record<number, {d:string, n:string, t:string, w:number|null}>>} correcciones
 */
// La tabla final de algunos años no trae el equipo del campeón.
// En una copa monomarca el «equipo» es el de la serie: vale el del palmarés.
const MONOMARCA = new Set(["rookies_cup"]);
const EQUIPO_QUE_FALTA = {
  dtm: { 2024: "SSR Performance" },
  frec: { 2023: "PREMA Racing" },
  imsa: { 2018: "Whelen Engineering Racing", 2019: "Acura Team Penske" },
};

// Años sin temporada: no son un hueco. La del WEC de 2018–19 cuenta como 2019.
const SIN_TEMPORADA = { wec: [2018] };

export function corregirPalmares(manual, correcciones) {
  const salida = {};
  for (const serie of new Set([...Object.keys(manual), ...Object.keys(correcciones)])) {
    const lista = manual[serie] || [];
    const corr = Object.fromEntries(Object.entries(correcciones[serie] || {}).map(([y, c]) => [y, c.t ? c : {
      ...c, t: EQUIPO_QUE_FALTA[serie]?.[y] || (MONOMARCA.has(serie) ? lista.find((e) => e.y === +y)?.t || lista[0]?.t : "") || "—",
    }]));
    const anios = new Set(lista.map((c) => c.y));
    const corregida = lista.map((c) => (corr[c.y] ? { y: c.y, ...corr[c.y] } : c));
    // Los años que faltan entran si caen dentro del palmarés o lo alargan hacia
    // atrás sin dejar huecos (un año suelto de 2015 no, si no está 2016).
    const anterior = (y) => (SIN_TEMPORADA[serie]?.includes(y - 1) ? y - 2 : y - 1);
    let primero = Math.min(...anios);
    for (const [y, c] of Object.entries(corr).sort(([a], [b]) => b - a)) {
      if (anios.has(+y)) continue;
      if (+y < primero && +y !== anterior(primero)) continue;
      corregida.push({ y: +y, ...c });
      if (+y < primero) primero = +y;
    }
    // Sin entradas a mano, una serie no tiene palmarés que mostrar: no se crea
    // solo con los años archivados (quedaría a medias).
    if (lista.length) salida[serie] = corregida.sort((a, b) => b.y - a.y);
  }
  return salida;
}
