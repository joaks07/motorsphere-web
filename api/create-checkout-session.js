// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · /api/create-checkout-session — arranca el pago de Motorsphere Pro
//  El cliente manda su token de sesión de Supabase; este endpoint lo valida, crea
//  una Checkout Session de Stripe en modo suscripción y devuelve la URL a la que
//  redirigir. La clave secreta de Stripe vive solo aquí — nunca en el navegador.
//
//  Variables de entorno requeridas en el panel del hosting (SIN prefijo VITE_):
//    STRIPE_SECRET_KEY=sk_...
//    STRIPE_PRICE_ID=price_...        ← el precio recurrente de Motorsphere Pro
//    SUPABASE_URL=...
//    SUPABASE_SERVICE_ROLE_KEY=...
//  Ver STRIPE.md para cómo obtenerlas.
// ════════════════════════════════════════════════════════════════════════════
export const config = { runtime: "edge" };

import Stripe from "stripe";
import { supabaseAdmin } from "./_lib/supabaseAdmin.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

export default async function handler(request) {
  if (request.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const priceId = process.env.STRIPE_PRICE_ID;
  const admin = supabaseAdmin();

  if (!secretKey || !priceId || !admin) {
    return json({ error: "sin-configurar" }, 200);
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return json({ error: "Sin sesión" }, 401);

  // Verifica el token contra Supabase: no nos fiamos de nada que mande el cliente.
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData?.user) return json({ error: "Sesión no válida" }, 401);
  const user = userData.user;

  const stripe = new Stripe(secretKey, { httpClient: Stripe.createFetchHttpClient() });
  const origin = request.headers.get("origin") || new URL(request.url).origin;

  try {
    // Si ya hay un cliente de Stripe para este usuario, se reutiliza para no
    // duplicar clientes en cada intento de pago.
    const { data: existing } = await admin
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: user.id,
      customer: existing?.stripe_customer_id || undefined,
      customer_email: existing?.stripe_customer_id ? undefined : user.email,
      success_url: `${origin}/?pro=ok`,
      cancel_url: `${origin}/?pro=cancelado`,
    });

    return json({ url: session.url });
  } catch (e) {
    return json({ error: (e instanceof Error && e.message) || "Error creando el pago" }, 500);
  }
}
