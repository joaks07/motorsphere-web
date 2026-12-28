# Activar Motorsphere Pro (Stripe)

El código de la suscripción está terminado y probado en modo "sin configurar":
tabla de Supabase, función que crea el pago, función que escucha las
confirmaciones de Stripe, botón en el panel de cuenta y el gating de anuncios
y del historial de predicciones. Lo que falta es **crear la cuenta de Stripe,
el producto, la tabla en tu proyecto de Supabase y pegar cinco claves** — eso
tienes que hacerlo tú, porque implica registrarse y manejar credenciales de pago.

Sin estas claves la app no se rompe: el botón "Hazte Pro" muestra un aviso de
que la suscripción todavía no está activa.

## 1. Crear la tabla en Supabase (2 minutos)

La crea ya la migración del modelo de datos (paso 6 de `SUPABASE.md`). Si la
aplicaste, este paso sobra. Si no, en tu proyecto de Supabase: **SQL Editor →
New query**, pega esto y ejecútalo:

```sql
create table subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'none',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table subscriptions enable row level security;

-- Cada usuario puede leer su propia fila (para saber si es Pro)...
create policy "select_own" on subscriptions
  for select using (auth.uid() = user_id);

-- ...pero nadie puede escribirla desde el navegador. Solo el webhook de Stripe
-- escribe, usando la clave service_role, que salta RLS automáticamente — por
-- eso no hace falta ninguna política de insert/update.
```

> [!warning] Sin esta tabla, el flujo de pago crea la suscripción en Stripe
> pero Motorsphere nunca se entera de que el usuario es Pro. Ejecuta el SQL
> antes de probar nada.

## 2. Crear el producto en Stripe (5 minutos)

1. Entra en <https://stripe.com> y crea una cuenta.
2. **Product catalog → Add product**: nombre "Motorsphere Pro", precio
   recurrente (mensual o anual, lo que decidas) en modo **Live** cuando estés
   listo para cobrar de verdad, o en modo **Test** mientras pruebas.
3. Copia el **Price ID** del producto (empieza por `price_...`).

## 3. Copiar las claves

En el panel de Stripe: **Developers → API keys**

| Campo en Stripe | Variable en el hosting |
|---|---|
| Secret key | `STRIPE_SECRET_KEY` |
| Price ID del producto (paso 2) | `STRIPE_PRICE_ID` |

En Supabase: **Project Settings → API**

| Campo en Supabase | Variable en el hosting |
|---|---|
| Project URL | `SUPABASE_URL` |
| `service_role` `secret` | `SUPABASE_SERVICE_ROLE_KEY` |

> [!warning] La clave `service_role` salta todas las políticas de seguridad
> (RLS). Va **solo** en el panel del hosting, sin prefijo `VITE_`, nunca en
> `.env.local` si compartes ese archivo con nadie, y jamás en el navegador.

## 4. Configurar el webhook (3 minutos)

Stripe necesita avisar a Motorsphere cuando alguien paga, renueva o cancela.

1. **Developers → Webhooks → Add endpoint**.
2. URL: `https://tu-dominio.com/api/stripe-webhook`.
3. Eventos a escuchar: `checkout.session.completed`,
   `customer.subscription.updated`, `customer.subscription.deleted`.
4. Copia el **Signing secret** que te da (`whsec_...`) → variable
   `STRIPE_WEBHOOK_SECRET`.

No se puede probar el webhook contra `localhost` directamente — Stripe necesita
una URL pública. Para probarlo en desarrollo, la CLI de Stripe (`stripe listen
--forward-to localhost:5173/api/stripe-webhook`) reenvía los eventos a tu
máquina; ver <https://docs.stripe.com/stripe-cli>.

## 5. Comprobar que funciona

1. Pon las cinco variables en el panel del hosting (o en `.env.development.local`
   para probar en local — nunca en `.env.local`, que si acaba en un build de
   producción expondría las claves).
2. Reinicia el servidor.
3. Abre el panel de cuenta con sesión iniciada: debería verse la sección
   "Motorsphere Pro" con el botón "Hazte Pro" en vez del aviso de "no configurada".
4. Completa un pago de prueba (en modo Test de Stripe, con la tarjeta
   `4242 4242 4242 4242` y cualquier fecha/CVC futuros).
5. Tras el pago, Stripe redirige de vuelta a la app y el webhook debería marcar
   la suscripción como activa en la tabla `subscriptions` — recarga el panel
   de cuenta y debería verse "Ya eres Pro ✓".

Si algo falla, revisa **Developers → Webhooks → (tu endpoint) → intentos
recientes** en el panel de Stripe: ahí se ve el código de respuesta y el
motivo si `api/stripe-webhook` rechazó el evento.

## 6. Antes de cobrar de verdad

- Cambiar el producto y las claves de **Test** a **Live** en Stripe.
- Revisar el texto legal (`src/data/legal.js`) para que mencione la
  suscripción de pago — de momento solo describe la publicidad.
- Decidir la política de cancelación/reembolso y añadirla a Términos de uso.

## Dónde está el código

| Archivo | Qué hace |
|---|---|
| `api/_lib/supabaseAdmin.js` | Cliente de Supabase con `service_role`, solo para funciones serverless |
| `api/create-checkout-session.js` | Valida la sesión del usuario y crea la Checkout Session de Stripe |
| `api/stripe-webhook.js` | Verifica la firma de Stripe y actualiza `subscriptions` |
| `src/app/useSubscription.js` | Hook con el estado Pro del usuario actual |
| `src/app/components/AccountSheet.jsx` | Sección "Motorsphere Pro" (componente `ProSection`) en la pestaña Cuenta |
| `src/app/components/AdSlot.jsx` | No muestra anuncios a los usuarios Pro |
| `src/app/screens/Lab.jsx` | El historial completo de predicciones es solo para Pro |
