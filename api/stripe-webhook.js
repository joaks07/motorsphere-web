// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · /api/stripe-webhook — Stripe avisa aquí de altas, renovaciones
//  y bajas de Motorsphere Pro. Verifica la firma antes de tocar nada (si no, es
//  imposible saber si el aviso viene de verdad de Stripe) y actualiza la tabla
//  `subscriptions` de Supabase con service_role, saltando RLS a propósito: el
//  cliente nunca puede escribir su propio estado de suscripción.
//
//  Variables de entorno requeridas en el panel del hosting (SIN prefijo VITE_):
//    STRIPE_SECRET_KEY=sk_...
//    STRIPE_WEBHOOK_SECRET=whsec_...  ← lo da Stripe al crear el webhook endpoint
//    SUPABASE_URL=...
//    SUPABASE_SERVICE_ROLE_KEY=...
//  Ver STRIPE.md para configurar el endpoint en el panel de Stripe.
//
//  Runtime Edge: la verificación de firma usa constructEventAsync + Web Crypto
//  (SubtleCrypto) en vez del constructEvent síncrono de Node, que no funciona
//  fuera de un runtime Node clásico. Es el patrón que documenta el propio Stripe
//  para Edge/Deno/Cloudflare Workers.
// ════════════════════════════════════════════════════════════════════════════
export const config = { runtime: "edge" };

import Stripe from "stripe";
import { supabaseAdmin } from "./_lib/supabaseAdmin.js";

async function guardarDesdeSesion(stripe, admin, session) {
  const userId = session.client_reference_id;
  if (!userId || !session.subscription) return;
  const sub = await stripe.subscriptions.retrieve(session.subscription);
  await admin.from("subscriptions").upsert({
    user_id: userId,
    stripe_customer_id: sub.customer,
    stripe_subscription_id: sub.id,
    status: sub.status,
    current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
}

async function guardarDesdeSuscripcion(admin, sub) {
  await admin.from("subscriptions")
    .update({
      stripe_subscription_id: sub.id,
      status: sub.status,
      current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_customer_id", sub.customer);
}

export default async function handler(request) {
  if (request.method !== "POST") return new Response("Método no permitido", { status: 405 });

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const admin = supabaseAdmin();
  if (!secretKey || !webhookSecret || !admin) {
    // Sin configurar todavía: se acepta con 200 para que Stripe no reintente
    // en bucle un endpoint que sabemos que no puede procesar nada.
    return new Response("sin-configurar", { status: 200 });
  }

  const stripe = new Stripe(secretKey, { httpClient: Stripe.createFetchHttpClient() });
  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();

  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody, signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider()
    );
  } catch {
    return new Response("Firma no válida", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await guardarDesdeSesion(stripe, admin, event.data.object);
        break;
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await guardarDesdeSuscripcion(admin, event.data.object);
        break;
      default:
        break; // otros eventos no nos afectan
    }
  } catch (e) {
    // Stripe reintenta automáticamente si no respondemos 200 — dejamos que lo haga.
    return new Response((e instanceof Error && e.message) || "Error procesando el evento", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
