# Activar las cuentas de usuario (Supabase)

El código de autenticación está terminado y probado: registro y acceso por email,
Google, GitHub, recuperación de contraseña y perfil sincronizado. Lo único que falta
es **crear el proyecto y pegar dos claves** — eso tienes que hacerlo tú, porque
implica registrarse y manejar credenciales.

Sin estas claves la app no se rompe: funciona en **modo local**, con el perfil y las
preferencias guardados en el navegador de cada usuario.

> [!warning] Estado a 24/10/2026: el proyecto que había ya no existe
> Las variables configuradas en Vercel apuntan a `cjxmcicenhtmlkpdaaqk.supabase.co`,
> y ese host **no resuelve** (NXDOMAIN, comprobado en tres resolutores). Los
> proyectos gratuitos de Supabase se pausan a los 7 días sin actividad y se
> borran después; este se borró.
>
> El efecto en producción es que el panel de cuenta muestra el formulario con
> normalidad —la sesión se lee de localStorage y no necesita red— y cualquier
> intento de registrarse o entrar falla con un error de red.
>
> **Hay que crear un proyecto nuevo** (pasos 1 y 2) y actualizar
> `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel. Después, crear la
> base de datos (paso 6) y cargar el catálogo (paso 7).

## 1. Crear el proyecto (5 minutos)

1. Entra en <https://supabase.com> y crea una cuenta (el plan gratuito sobra: incluye
   50.000 usuarios activos al mes).
2. **New project** → ponle nombre (`motorsphere`), elige región **West EU (Ireland)**
   por cercanía, y guarda la contraseña de base de datos que te genere.
3. Espera a que termine de aprovisionar (1-2 min).

## 2. Copiar las dos claves

En el panel del proyecto: **Project Settings → API**

| Campo en Supabase | Variable en `.env.local` |
|---|---|
| Project URL | `VITE_SUPABASE_URL` |
| `anon` `public` | `VITE_SUPABASE_ANON_KEY` |

Tu `.env.local` queda así:

```
VITE_SUPABASE_URL=https://abcdefghijk.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

> [!warning] Copia la clave **anon public**, nunca la `service_role`.
> La `anon` está pensada para vivir en el navegador; la `service_role` salta toda la
> seguridad y jamás debe salir de un servidor.

Reinicia el servidor de desarrollo después de tocar `.env.local` — Vite solo lee las
variables al arrancar.

## 3. Comprobar que funciona

Abre la app y pulsa el botón de cuenta (arriba a la derecha). Si ves el formulario de
**Crear cuenta / Iniciar sesión** en vez del aviso de «modo local», ya está.

Si algo falla, la consola del navegador avisa en desarrollo: falta una de las dos
variables, o la URL no tiene la forma esperada.

## 4. Google y GitHub (opcional)

Los botones ya están en la interfaz, pero cada proveedor hay que habilitarlo:

1. **Authentication → Providers** → activa Google y/o GitHub.
2. Cada uno pide un *client ID* y un *client secret* que se sacan de la consola del
   proveedor (Google Cloud Console / GitHub Developer Settings).
3. **Authentication → URL Configuration → Redirect URLs**: añade tus URLs.
   Para desarrollo `http://localhost:5173`, y la del dominio real al desplegar.

Si no los configuras, esos dos botones darán error al pulsarlos. El acceso por email
funciona sin tocar nada más.

## 5. Antes de lanzar en público

- **Confirmación por email**: viene activada por defecto (Authentication → Providers →
  Email). El plan gratuito envía desde el servidor de Supabase con un límite bajo de
  correos por hora; para producción conviene conectar un SMTP propio en
  **Project Settings → Auth → SMTP Settings**.
- **Redirect URLs**: añade el dominio definitivo, o los enlaces de verificación y
  recuperación llevarán a localhost.
- **Datos personales**: en cuanto guardes emails necesitas política de privacidad y
  base legal (RGPD). Está anotado como pendiente en `TODO-datos.md`.

## Dónde está el código

| Archivo | Qué hace |
|---|---|
| `src/services/supabase.js` | Crea el cliente solo si hay credenciales |
| `src/app/useAuth.js` | Registro, acceso, OAuth, recuperación, perfil |
| `src/app/components/AccountSheet.jsx` | Panel de cuenta y preferencias |
| `src/app/usePrefs.js` | Preferencias locales, se sincronizan si hay sesión |

## 6. Crear la base de datos del Fantasy

Una sola migración crea todo el modelo: usuarios, ligas, modalidades, el
catálogo de la competición y las alineaciones. Es la implementación del
documento «Motorsphere - Modelo de datos (E-R, relacional y normalizacion)».
Sustituye a las tres migraciones que había antes (fantasy, ligas y perfiles),
que nunca llegaron a aplicarse.

1. Panel de Supabase → **SQL Editor** → **New query**.
2. Pega el contenido de [`supabase/migrations/20261115_modelo_fantasy.sql`](supabase/migrations/20261115_modelo_fantasy.sql) y pulsa **Run**.
3. Debe terminar con «Success. No rows returned». Se puede volver a ejecutar sin
   duplicar nada.
4. Repite lo mismo con [`supabase/migrations/20261116_ligas_personalizadas.sql`](supabase/migrations/20261116_ligas_personalizadas.sql),
   **después** de la anterior: deja que cada liga elija sus categorías. Luego
   vuelve a cargar el catálogo (paso 7), que ahora también dice en qué
   categorías compite cada piloto.
5. Y la del rol de administrador, [`supabase/migrations/20261121_rol_admin.sql`](supabase/migrations/20261121_rol_admin.sql).
   Un administrador tiene todo lo de premium sin Stripe. Solo se nombra desde
   el SQL Editor, con tu correo:
   ```sql
   insert into public.administrador (id_usuario)
   select id from auth.users where email = 'tu-correo@ejemplo.com'
   on conflict do nothing;
   ```
6. Y la del mercado, [`supabase/migrations/20261122_mercado.sql`](supabase/migrations/20261122_mercado.sql):
   ligas con plantilla y saldo propios (se puede pasar de 100 cr vendiendo pilotos
   que se revalorizan) y la ley del mercado: cuantos más llevan a un piloto, más
   cuesta y menos puntúa. Añade las tablas `cartera` y `posee`, el límite de
   miembros que fija el creador y las funciones `fichar`, `vender`,
   `elegir_capitan`, `mercado_liga`, `cambiar_limite` y `borrar_liga`.

Qué crea:

| | |
|---|---|
| 22 tablas | Las del modelo relacional, con sus claves, restricciones y RLS en todas |
| `usuario` | Se rellena sola al registrarse (trigger). El correo se queda en `auth.users` |
| `subscriptions` | El subtipo premium, que escribe el webhook de Stripe (ver STRIPE.md) |
| `guardar_alineacion()` | La única forma de guardar una alineación. Comprueba 5 pilotos y 2 escuderías, el capitán, el presupuesto y que la jornada siga abierta **con la hora del servidor** |
| `crear_liga()`, `entrar_en_liga()` | Ligas con código; un usuario normal crea como máximo una. Una liga puede jugar F1, Global o las categorías que elija su creador (una modalidad propia que toma los precios de la Global) |
| `compite` | En qué categorías corre cada piloto cada temporada: así una liga de DTM no acepta a un piloto del WEC |
| `alineacion_detalle` | Vista de lectura para la app |

**Quién ve qué.** El catálogo (pilotos, escuderías, precios, fines de semana)
lo lee cualquiera. Tu alineación la ves tú siempre; los de tus ligas, solo
cuando ese fin de semana ya ha cerrado. Nadie puede escribir en las tablas
directamente: el catálogo solo lo escribe el script del paso 7 y las
alineaciones solo entran por `guardar_alineacion()`.

> [!note] Comprobado contra Postgres (PGlite), no solo escrito
> `node supabase/probar-migracion.mjs` aplica las migraciones dos veces sobre una base
> limpia que imita Supabase y prueba 93 casos: alta de usuarios, reglas de la
> alineación, cierre por la hora del servidor, límite de ligas, visibilidad
> entre compañeros, que no se pueda escribir saltándose la función ni tocar el
> catálogo, y que borrar la cuenta se lleve al usuario. Instrucciones en la
> cabecera del fichero.

## 7. Cargar el catálogo

Sin catálogo, el servidor no conoce a ningún piloto ni sabe cuándo cierra cada
fin de semana, así que rechaza todas las alineaciones.

**La primera vez, desde tu ordenador.** Necesitas la clave `service_role`
(Project Settings → API). Es la que salta toda la seguridad: no la pegues en
ningún chat, no la subas al repositorio y no la pongas en Vercel. Desde la
carpeta del proyecto, en PowerShell:

```powershell
$env:SUPABASE_URL = "https://xxxx.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "pega-aquí-la-clave-service_role"
node scripts/cargar-catalogo-supabase.mjs
```

Debe terminar con «Catálogo cargado.». Antes puedes ver qué cargaría sin
escribir nada con `node scripts/cargar-catalogo-supabase.mjs --probar`.

**Cada semana, solo.** Los precios y los fines de semana cambian. El flujo de
GitHub que propone las clasificaciones cada lunes carga también el catálogo si
el repositorio tiene dos secretos: GitHub → Settings → Secrets and variables →
Actions → **New repository secret**:

| Nombre | Valor |
|---|---|
| `SUPABASE_URL` | la Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | la clave service_role |

Los secretos de GitHub no los puede leer nadie, ni siquiera tú una vez
guardados, y no aparecen en los registros.

## 8. Comprobar que funciona

1. Inicia sesión en la app.
2. Fantasy → monta un equipo válido. Bajo los botones debe aparecer «guardado
   en tu cuenta». Si aparece «sin guardar en el servidor», el motivo va al lado.
3. En Supabase, **Table Editor → alineacion**: debe haber una fila tuya.
4. Fantasy → Ligas → crea una liga y entra con otra cuenta usando el código.

## 9. Correo de verificación (SMTP)

Supabase trae un servidor de correo propio, pero **es solo para probar**: está
limitado a unos pocos mensajes por hora, es compartido con el resto de proyectos
gratuitos y su propia documentación dice que no se use en producción. Con eso, en
cuanto se registren varias personas a la vez, unas recibirán el correo y otras no
— sin aviso.

**No montes un Gmail de empresa para esto.** Suena razonable y es la peor de las
opciones:

- Gmail limita a 500 envíos al día (2.000 con Workspace) y estrangula los envíos
  seguidos, que es justo el patrón de un correo de alta.
- Google trata el envío automatizado desde una cuenta normal como señal de abuso:
  puede pedir verificación o bloquear la cuenta, y entonces nadie puede registrarse.
- No hay registro de entregas ni gestión de rebotes, así que un correo que no
  llega simplemente no llega y no te enteras.
- Y aun así **necesitas un dominio propio** para que el remitente no acabe en spam,
  que es el requisito de verdad.

Lo que sí funciona es un proveedor transaccional. Plan gratuito suficiente para
empezar:

| Proveedor | Gratis | Nota |
|---|---|---|
| **Resend** | 3.000/mes, 100/día, 1 dominio | El más simple. Cifras de su propio blog |
| **Brevo** | 300/día | Más volumen, pero **confirma antes** si el transaccional entra en el plan gratuito: las fuentes de terceros se contradicen y solo su web lo aclara |
| **Mailgun**, **Postmark** | menor o solo prueba | Mejor entrega, pero se pasa a pago antes |

Para este caso —correos de alta y de recuperación, no boletines— **Resend es la
recomendación**: 100 al día sobran de largo para empezar, los límites están
confirmados en su propia documentación y la configuración es un formulario.

### El requisito real: un dominio

Todos piden verificar un dominio con registros DNS (SPF, DKIM) para que el correo
no caiga en spam, y **`motorsphere.vercel.app` no vale**: el DNS de `vercel.app` no
es tuyo. Hace falta un dominio propio — unos 10-12 €/año.

Un dominio además desbloquea otras dos cosas ya pendientes: AdSense no aprueba
subdominios de plataformas (ver [MONETIZACION.md](MONETIZACION.md)), y las URLs
propias valen más para posicionamiento.

### Mientras no haya dominio

El correo interno de Supabase sirve para probar el flujo completo con unas pocas
cuentas. Cambiar a SMTP propio después **no toca el código**: es un formulario en
Authentication → Emails → SMTP Settings del panel.

### Configuración necesaria en el panel (con dominio o sin él)

Authentication → **URL Configuration**:

| Campo | Valor |
|---|---|
| Site URL | `https://motorsphere.vercel.app` (o tu dominio) |
| Redirect URLs | la misma, y `http://localhost:5173` para desarrollo |

Sin esto, el enlace del correo de verificación lleva a `http://localhost:3000`,
que es el valor por defecto: quien se registre desde el móvil acaba en una página
que no existe. El código ya manda `emailRedirectTo`, pero Supabase lo rechaza si
el destino no está en esa lista.
