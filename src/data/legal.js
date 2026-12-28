// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · Textos legales
//
//  ⚠️ BORRADORES. Están redactados a partir de lo que la aplicación hace de
//  verdad (Supabase para cuentas, localStorage para preferencias, flagcdn y
//  Wikipedia para imágenes, GNews vía proxy propio, Google AdSense en modo no
//  personalizado — ver MONETIZACION.md), pero NO son asesoramiento jurídico.
//  Antes de publicar hay que revisarlos con un profesional y confirmar que el aviso de
//  consentimiento de AdSense esté implementado antes de activar VITE_ADSENSE_CLIENT_ID.
//
//  Referencias oficiales: AEPD (aepd.es), RGPD (Reglamento UE 2016/679),
//  LOPDGDD (Ley Orgánica 3/2018) y LSSI-CE (Ley 34/2002).
// ════════════════════════════════════════════════════════════════════════════

// ── Identidad pública ───────────────────────────────────────────────────────
//
//  AQUÍ NO VAN DATOS PERSONALES. Nunca. Este fichero lo importa el panel de
//  cuenta, así que todo lo que contenga acaba dentro de un chunk de JavaScript
//  que cualquiera puede descargar y leer.
//
//  Poner un dato en `src/` lo publica aunque la interfaz no lo pinte: el módulo
//  entero viaja al navegador.
//
//  scripts/check-bundle.mjs revisa cada build y lo tumba si aparece alguno.
import { SITIO, CONTACTO_EMAIL, RESPONSABLE } from "../config/sitio.js";

export const CONTACTO_PUBLICO = {
  // Lo que se enseña como responsable. Es el nombre del servicio, no una
  // persona.
  responsable: RESPONSABLE,

  // ⚠️ PENDIENTE: este buzón todavía NO EXISTE. Hay que crearlo antes de
  // lanzar, o la política de privacidad ofrece un contacto muerto. Dos vías:
  //   · con dominio propio → un alias privacidad@tudominio que reenvíe;
  //   · sin dominio y en dos minutos → una cuenta de correo nueva cuyo nombre
  //     no te identifique (nada de nombre y apellidos en la dirección).
  email: CONTACTO_EMAIL,

  web: SITIO,
};

// Pasar de "por publicar" a una fecha QUITA el aviso de borrador del panel
// Legal y del pie de las páginas estáticas. Al ponerla se afirma que estos
// textos son la versión publicada y vigente, así que hay que actualizarla cada
// vez que cambie lo que la app hace de verdad: recoger un dato nuevo, añadir
// un tercero o cambiar una finalidad.
//
// Siguen SIN pasar por un profesional. Describen con exactitud lo que la app
// hace, que es lo que exige el artículo 13 del RGPD, pero una revisión legal
// antes de empezar a cobrar sigue siendo lo prudente.
//
// No mencionan ninguna suscripción a propósito: el plan Pro está construido
// pero apagado (ver src/config/pro.js). El día que se encienda hay que añadir
// precio, cancelación, reembolsos y desistimiento de 14 días.
export const ULTIMA_REVISION = "2026-10-25";

export const LEGAL = {
  privacidad: {
    titulo: "Política de privacidad",
    intro: "Qué datos trata Motorsphere, con qué base legal y durante cuánto tiempo.",
    secciones: [
      {
        // Aquí no va ningún dato personal: ni nombre, ni NIF, ni domicilio, ni
        // correo particular. Solo la marca y un buzón de contacto. El porqué y
        // lo que eso implica están en la nota de cumplimiento de la cabecera.
        h: "Responsable del tratamiento",
        p: [`Responsable: ${CONTACTO_PUBLICO.responsable} (${CONTACTO_PUBLICO.web}). Contacto: ${CONTACTO_PUBLICO.email}.`],
      },
      {
        h: "Qué datos se tratan",
        lista: [
          "**Cuenta de usuario** (solo si te registras): dirección de correo y, si lo indicas, un nombre visible. Si accedes con Google o GitHub, esos proveedores nos comunican tu correo y tu nombre público.",
          "**Preferencias**: tema claro/oscuro, tamaño de texto, series favoritas y pronósticos guardados. Se almacenan en tu propio navegador y solo se sincronizan si tienes sesión iniciada.",
          "**Datos técnicos**: el proveedor de alojamiento registra la dirección IP y el navegador en sus registros de servidor, como cualquier sitio web.",
        ],
      },
      {
        h: "Para qué y con qué base legal",
        lista: [
          "Gestionar tu cuenta y mantener la sesión abierta — ejecución de un contrato (art. 6.1.b RGPD).",
          "Recordar tus preferencias y favoritos — consentimiento, retirable en cualquier momento desde el panel de cuenta (art. 6.1.a).",
          "Mantener el servicio seguro y disponible — interés legítimo (art. 6.1.f).",
        ],
      },
      {
        h: "Quién más interviene",
        p: ["Motorsphere no vende ni cede datos personales. Para funcionar se apoya en estos proveedores, cada uno con su propia política:"],
        lista: [
          "**Supabase** — autenticación y almacenamiento de la cuenta.",
          "**Vercel** — alojamiento y funciones de servidor.",
          "**GNews** — titulares de actualidad. Las peticiones salen del servidor de Motorsphere, no de tu navegador: GNews no recibe tu dirección IP.",
          "**flagcdn.com** — imágenes de banderas de nacionalidad. Tu navegador las pide directamente, así que ese servicio sí recibe tu IP.",
          "**Wikimedia / Wikipedia** — fotografías de pilotos y circuitos, con la misma consideración.",
          "**Google AdSense** — anuncios en modo no personalizado: no perfilan tus intereses ni se comparten con otros servicios de seguimiento. Google puede tratar tu IP y datos técnicos del dispositivo para mostrar el anuncio, medir impresiones y prevenir fraude.",
        ],
      },
      {
        h: "Cuánto tiempo se conservan",
        p: ["Los datos de la cuenta, mientras la mantengas abierta. Al eliminarla se borran de Supabase sin copia posterior. Las preferencias guardadas en tu navegador desaparecen al borrar los datos del sitio."],
      },
      {
        h: "Tus derechos",
        p: [`Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a ${CONTACTO_PUBLICO.email}. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es) si consideras que el tratamiento no es correcto.`],
      },
      {
        h: "Menores",
        p: ["El servicio no está dirigido a menores de 14 años y no se les solicita ningún dato de forma consciente."],
      },
    ],
  },

  terminos: {
    titulo: "Términos de uso",
    intro: "Condiciones de acceso al servicio y límites de responsabilidad.",
    secciones: [
      {
        h: "Objeto",
        p: ["Motorsphere es un portal informativo sobre competiciones de motor: calendarios, clasificaciones, circuitos y actualidad. El acceso es libre; algunas funciones requieren cuenta."],
      },
      {
        h: "Proyecto independiente",
        p: ["Motorsphere no está asociado ni patrocinado por la FIA, Formula One, Dorna Sports, NASCAR, IndyCar, ACO ni ninguna otra organización de motorsport. Los nombres de campeonatos, equipos, pilotos y circuitos son marcas de sus respectivos titulares y se emplean únicamente con finalidad informativa."],
      },
      {
        h: "Exactitud de los datos",
        p: ["Las clasificaciones y calendarios se recopilan de fuentes públicas y pueden contener errores o quedar desfasados. No sustituyen a los resultados oficiales de cada campeonato, que son los únicos válidos. Cuando un dato no ha podido verificarse se muestra expresamente como no disponible en lugar de estimarlo."],
      },
      {
        h: "Uso permitido",
        lista: [
          "Está permitido el uso personal del servicio y compartir enlaces a sus páginas.",
          "No está permitido extraer los datos de forma automatizada ni reutilizar la base de datos completa sin autorización.",
          "No está permitido usar el servicio para actividades ilícitas ni intentar alterar su funcionamiento.",
        ],
      },
      {
        h: "Cuentas",
        p: ["Eres responsable de la confidencialidad de tus credenciales y de la actividad de tu cuenta. Puedes cerrarla cuando quieras desde el panel de cuenta."],
      },
      {
        h: "Disponibilidad y responsabilidad",
        p: ["El servicio se presta «tal cual», sin garantía de disponibilidad ininterrumpida. En la medida que permita la ley aplicable, no se asume responsabilidad por daños derivados del uso del servicio o de la imposibilidad de usarlo."],
      },
      {
        h: "Legislación aplicable",
        p: ["Estas condiciones se rigen por la legislación española."],
      },
    ],
  },

  cookies: {
    titulo: "Cookies y almacenamiento local",
    intro: "Qué guarda Motorsphere en tu dispositivo y por qué.",
    secciones: [
      {
        h: "Medición de visitas, sin seguimiento",
        p: ["Motorsphere mide cuántas visitas recibe cada pantalla con Vercel Web Analytics, el servicio del propio alojamiento. Es una medición **agregada y sin cookies**: no guarda ningún identificador en tu navegador, no te sigue de un sitio a otro y no crea perfiles de navegación. Si tu navegador envía la señal «Do Not Track» o «Global Privacy Control», no se carga siquiera.", "No usamos Google Analytics ni ninguna otra herramienta de perfilado. La única publicidad de terceros es Google AdSense en modo no personalizado — ver más abajo."],
      },
      {
        h: "Qué se guarda",
        lista: [
          "**Preferencias** (`ms_prefs`, `ms_theme`): tema, tamaño de texto, animaciones y favoritos.",
          "**Sesión** (solo si inicias sesión): el testigo de autenticación que gestiona Supabase para no pedirte la contraseña en cada visita.",
          "**Caché de contenido**: titulares e imágenes ya descargados, para no repetir peticiones y poder funcionar sin conexión.",
          "**Publicidad** (solo si Motorsphere ya tiene anuncios activos): cookies técnicas de Google AdSense para medir impresiones y prevenir fraude. En modo no personalizado no se usan para elaborar un perfil de tus intereses.",
        ],
      },
      {
        h: "Cómo eliminarlo",
        p: ["Todo se borra vaciando los datos del sitio desde tu navegador. Al hacerlo se cierra la sesión y las preferencias vuelven a sus valores por defecto."],
      },
      {
        h: "Consentimiento",
        p: ["Las preferencias, la sesión y la caché de contenido son técnicamente necesarias para el servicio que solicitas, así que conforme al artículo 22.2 de la LSSI-CE no requieren banner de consentimiento previo.",
            "La publicidad es distinta: es de un tercero (Google) y, si accedes desde el Espacio Económico Europeo, el Reino Unido o Suiza, antes de cargar cualquier anuncio se te pedirá tu consentimiento de forma expresa, conforme a la política de consentimiento de la UE de Google."],
      },
    ],
  },
};

export const LEGAL_KEYS = Object.keys(LEGAL);
