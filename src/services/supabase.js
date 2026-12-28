// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · services/supabase.js — cliente de autenticación y perfil
//  El cliente solo se crea si hay credenciales en el entorno; sin ellas la app
//  funciona igual en "modo local" (perfil y preferencias en localStorage).
//  Configuración (.env.local):
//    VITE_SUPABASE_URL=https://xxxx.supabase.co
//    VITE_SUPABASE_ANON_KEY=eyJ...   (clave "anon public" del panel de Supabase)
//  Para Google/GitHub: activar los proveedores en Authentication → Providers
//  del panel de Supabase y añadir la URL de la app en Redirect URLs.
//  El perfil del usuario se guarda en user_metadata (no requiere crear tablas).
// ════════════════════════════════════════════════════════════════════════════
import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

// Configuración a medias: antes caía al modo local en silencio y parecía que
// el código de cuentas no funcionaba. Ahora avisa en desarrollo.
if (import.meta.env.DEV && (url || anonKey) && !(url && anonKey)) {
  console.warn(
    "[Motorsphere] Supabase a medio configurar: falta " +
    (url ? "VITE_SUPABASE_ANON_KEY" : "VITE_SUPABASE_URL") +
    " en .env.local. La app sigue en modo local. Ver SUPABASE.md."
  );
}
if (import.meta.env.DEV && url && !/^https:\/\/.+\.supabase\.co\/?$/.test(url)) {
  console.warn(
    "[Motorsphere] VITE_SUPABASE_URL no tiene la forma https://xxxx.supabase.co — " +
    "copia el valor de Project Settings → Data API → Project URL."
  );
}

/** Cliente Supabase, o null si no hay credenciales configuradas. */
export const supabase = (url && anonKey) ? createClient(url, anonKey) : null;

export const isAuthConfigured = () => !!supabase;
