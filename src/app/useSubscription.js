// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useSubscription — estado de Motorsphere Pro del usuario actual
//  Autocontenido (llama a useAuth internamente) para poder usarse desde
//  cualquier pantalla — AdSlot, el historial de predicciones de Lab, el panel
//  de cuenta — sin tener que arrastrar `auth` como prop desde shell.jsx.
//  El estado de suscripción vive en la tabla `subscriptions` de Supabase, con
//  RLS: el usuario solo puede LEER su propia fila, nunca escribirla — la
//  escribe exclusivamente el webhook de Stripe con la clave service_role.
//  Ver STRIPE.md.
//
//  Un administrador (tabla `administrador`, ver la migración del rol) tiene
//  todo lo de Pro sin pasar por Stripe: isPro es true y además isAdmin.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../services/supabase.js";
import { useAuth } from "./useAuth.js";

const PRO_STATUSES = new Set(["active", "trialing"]);
const IDLE = { status: "none", isPro: false, isAdmin: false, loading: false };

export function useSubscription() {
  const { user } = useAuth();
  const [state, setState] = useState(IDLE);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!supabase || !user) { setState(IDLE); return; }
    setState(s => ({ ...s, loading: true }));
    const [{ data }, admin] = await Promise.all([
      supabase.from("subscriptions").select("status").eq("user_id", user.id).maybeSingle(),
      // Sin la migración del rol, la función no existe: entonces no es admin.
      supabase.rpc("soy_admin").then(r => r.data === true, () => false),
    ]);
    const status = data?.status || "none";
    setState({ status, isPro: admin || PRO_STATUSES.has(status), isAdmin: admin, loading: false });
  }, [user]);

  useEffect(() => { load(); }, [load, tick]);

  // Tras volver de Stripe Checkout conviene refrescar sin esperar al próximo
  // montaje — el webhook puede tardar un instante en llegar.
  const refresh = useCallback(() => setTick(t => t + 1), []);

  return { ...state, refresh };
}
