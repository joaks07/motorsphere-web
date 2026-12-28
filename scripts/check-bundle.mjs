// ════════════════════════════════════════════════════════════════════════════
//  Verifica que el bundle de producción no filtra secretos.
//  Se ejecuta automáticamente después de `npm run build`: si algo se cuela, el
//  build falla en vez de publicarse.
//
//  El riesgo es real y silencioso: Vite sustituye cualquier import.meta.env.VITE_*
//  por su valor literal en tiempo de compilación, así que basta con tener una
//  clave en un .env que se lea durante el build para que acabe publicada.
// ════════════════════════════════════════════════════════════════════════════
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIST = "dist";
if (!existsSync(DIST)) {
  console.error("check-bundle: no existe dist/. Ejecuta primero el build.");
  process.exit(1);
}

function listar(dir, exts) {
  const salida = [];
  (function recorrer(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (exts.test(e.name)) salida.push(p);
    }
  })(dir);
  return salida;
}

// Lo construido: aquí se busca TODO, secretos y datos personales, porque es lo
// que acaba publicado en internet.
const archivos = listar(DIST, /\.(js|css|html|map)$/);

// El código fuente: aquí se buscan SOLO datos personales, y por una razón
// distinta. Un dato escrito en un comentario o en un test no llega a dist —los
// tests no se empaquetan— pero sí queda en el repositorio y en el historial de
// git para siempre.
//
// No se buscan secretos aquí: el fuente menciona «service_role» en comentarios
// que explican la arquitectura, y los tests usan correos inventados. Mezclarlo
// daría falsos positivos y un guardia que avisa de más acaba ignorándose.
const fuente = [
  ...(existsSync("src") ? listar("src", /\.(js|jsx|css|md)$/) : []),
  ...(existsSync("scripts") ? listar("scripts", /\.(js|mjs)$/) : []),
].filter(p => !p.endsWith("check-bundle.mjs"));   // el escáner casa consigo mismo

// Patrones de secreto. Se buscan formas, no valores concretos, para que siga
// funcionando cuando cambien las claves.
const PATRONES = [
  { nombre: "clave de GNews en la URL de la API",
    re: /gnews\.io[^"'`\s]*apikey=[A-Za-z0-9]{8,}/ },
  { nombre: "variable de clave de noticias con valor",
    re: /VITE_NEWS_API_KEY["'\s:=]+[A-Za-z0-9]{16,}/ },
  { nombre: "clave service_role de Supabase",
    re: /service_role/ },
  { nombre: "token de acceso personal de GitHub",
    re: /\bghp_[A-Za-z0-9]{20,}/ },
  { nombre: "clave de API de OpenAI",
    re: /\bsk-[A-Za-z0-9]{20,}/ },

  ...PERSONALES(),
];

// ── Datos personales ────────────────────────────────────────────
// Un dato puesto en src/ se publica aunque no se renderice.
//
// Se buscan FORMAS, no valores concretos, para que el guardia siga sirviendo
// si cambian — y para no tener que guardar aquí el dato que se quiere ocultar,
// que sería el mismo error otra vez.
//
// El nombre propio NO se busca: con 51 campeonatos de pilotos en los datos,
// cualquier patrón de «nombre y apellidos» daría cientos de falsos positivos.
// Esa parte la cubre el test de legal.js y, al final, la revisión humana.
function PERSONALES() {
  return [
    { nombre: "NIF/DNI español",
      re: /\b\d{8}[A-HJ-NP-TV-Z]\b/ },
    { nombre: "correo personal (gmail, hotmail, outlook…)",
      re: /[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook|yahoo|icloud)\.[a-z]{2,}/i },
    { nombre: "domicilio postal con código postal español",
      re: /\b(calle|avenida|avda|plaza|paseo)\s[^"'`<>]{3,40}\b\d{5}\b/i },
  ];
}

const fallos = [];
const revisar = (lista, patrones, etiqueta) => {
  for (const f of lista) {
    const txt = readFileSync(f, "utf8");
    for (const p of patrones) {
      const m = p.re.exec(txt);
      if (m) fallos.push(`  ${f}${etiqueta}\n    ${p.nombre}: ${m[0].slice(0, 60)}…`);
    }
  }
};

revisar(archivos, PATRONES, "");
// En el fuente, solo datos personales (ver la nota de arriba del listado).
revisar(fuente, PERSONALES(), "  [código fuente]");

if (fallos.length) {
  console.error("\n✖ check-bundle: el build contiene secretos\n");
  console.error(fallos.join("\n"));
  console.error(
    "\nLas claves nunca deben ir en variables VITE_*: acaban dentro del bundle.\n" +
    "Los secretos de desarrollo van en .env.development.local (no se lee al\n" +
    "construir) y los de producción en el servidor. Ver LANZAMIENTO.md.\n"
  );
  process.exit(1);
}

console.log(
  `✓ check-bundle: ${archivos.length} del build (secretos y datos personales) ` +
  `y ${fuente.length} del fuente (datos personales), todo limpio`
);
