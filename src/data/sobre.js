// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · data/sobre.js — «Sobre Motorsphere» y «Contacto»
//  Sin datos personales del titular: ver la nota de data/legal.js.
// ════════════════════════════════════════════════════════════════════════════
import { CONTACTO_EMAIL } from "../config/sitio.js";

export const SOBRE = {
  titulo: "Sobre Motorsphere",
  descripcion: "Qué es Motorsphere, de dónde salen sus datos y cómo se comprueban.",
  secciones: [
    { h: "Qué es", p: [
      "Seguir el motor es fácil si solo te interesa la Fórmula 1. En cuanto añades motos, resistencia, óvalos o las categorías de formación, acabas con diez pestañas abiertas: una para el calendario, otra para los puntos y otra para saber en qué canal se ve.",
      "Motorsphere junta todo eso en un solo sitio: calendario con el formato de cada fin de semana, clasificaciones, fichas de pilotos, equipos y circuitos, guía de televisión, un Fantasy y varios juegos. Cubre los grandes mundiales y también categorías como la F4, la Porsche Supercup o el British Superbike, que casi nunca salen en las webs generalistas.",
    ] },
    { h: "De dónde salen los datos", p: [
      "Las clasificaciones, los calendarios y las parrillas se toman sobre todo de los artículos de temporada de Wikipedia, publicados con licencia CC BY-SA 4.0. Los trazados de los circuitos proceden de Wikimedia Commons o están dibujados a partir de OpenStreetMap, y cada uno lleva su crédito.",
      "Los resultados se revisan de forma automática al acabar cada día de carreras del fin de semana, y una vez por semana se repasan todas las categorías.",
    ] },
    { h: "Cómo se comprueban", p: [
      "Antes de publicar una tabla se comprueba que las cuentas cuadren: que los puntos sigan el orden de la clasificación y que coincidan con los totales de la fuente. Si algo no encaja, la tabla se queda como estaba hasta que se revisa.",
      "La trayectoria de cada piloto se construye con esas mismas tablas. Cuando un dato no se puede comprobar, preferimos no mostrarlo. Por eso hay fichas sin podios o sin temporadas antiguas: falta el dato, no significa que sea cero.",
    ] },
    { h: "Qué no es", p: [
      "Motorsphere es un proyecto independiente. No tiene relación con la FIA, la Fórmula 1, Dorna, la NASCAR ni con ningún equipo o campeonato. No es una fuente oficial: para reglamentos, sanciones u horarios de última hora, consulta siempre la web del campeonato.",
      "El Fantasy y los juegos son gratuitos y no reparten premios en dinero.",
    ] },
  ],
};

export const CONTACTO = {
  titulo: "Contacto",
  descripcion: "Cómo avisar de un error en los datos o escribir a Motorsphere.",
  secciones: [
    { h: "Escríbenos", p: [`La dirección de contacto es **${CONTACTO_EMAIL}**. Sirve para cualquier consulta, también para ejercer tus derechos sobre tus datos personales.`] },
    { h: "Si has visto un error", p: ["Cuéntanos en qué página está, qué dato es incorrecto y, si puedes, dónde aparece el correcto. Un enlace a la clasificación oficial ahorra mucho tiempo."] },
    { h: "Fotos y derechos", p: ["Si eres autor de una imagen y crees que el crédito está mal o que no debería estar aquí, dinos cuál es y la revisamos."] },
  ],
};
