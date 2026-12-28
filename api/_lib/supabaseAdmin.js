// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · api/_lib/supabaseAdmin — cliente de Supabase con service_role
//  SOLO para funciones serverless (api/*.js). Vive fuera de src/ a propósito:
//  Vite nunca construye nada fuera de src/ e index.html, así que esta clave no
//  puede acabar en el bundle del navegador aunque alguien se equivoque al
//  importar este archivo — a diferencia de un VITE_*, que si se usa mal sí
//  viaja al cliente (ver el aviso de seguridad en LANZAMIENTO.md).
//
//  Variables de entorno requeridas en el panel del hosting (SIN prefijo VITE_):
//    SUPABASE_URL=...                 ← mismo valor que VITE_SUPABASE_URL
//    SUPABASE_SERVICE_ROLE_KEY=...    ← Project Settings → API → service_role.
//                                        Salta las políticas RLS: jamás debe
//                                        salir del servidor ni acercarse a un VITE_*.
// ════════════════════════════════════════════════════════════════════════════
import { createClient } from "@supabase/supabase-js";

export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
