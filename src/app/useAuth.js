// @ts-check
// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useAuth — sesión de usuario (Supabase) con modo local
//  Estados: "disabled" (sin credenciales configuradas) · "loading" ·
//           "anon" (sin sesión) · "authed" (sesión activa) · "recovery"
//           (el usuario llegó desde un enlace de recuperación de contraseña).
//  La sesión persiste en localStorage (comportamiento por defecto del SDK) —
//  eso cubre "mantener sesión iniciada / recordarme".
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { supabase, isAuthConfigured } from "../services/supabase.js";
import { claveDeError, SIN_CONFIGURAR } from "./erroresAuth.js";

export function useAuth() {
  const [user, setUser] = useState(/** @type {any} */(null));
  const [status, setStatus] = useState(isAuthConfigured() ? "loading" : "disabled");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null);
      setStatus(s => (s === "recovery" ? s : data.session?.user ? "authed" : "anon"));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null);
      if (event === "PASSWORD_RECOVERY") setStatus("recovery");
      else setStatus(session?.user ? "authed" : "anon");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signUpEmail = useCallback(async (email, password, displayName) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.signUp({
      email, password,
      options: {
        data: { display_name: displayName || email.split("@")[0] },
        // Sin esto, el enlace del correo de verificación lleva a la «Site URL»
        // del panel de Supabase, que por defecto es http://localhost:3000:
        // quien se registrase desde el móvil acabaría en una página que no
        // existe. El dominio tiene que estar además en Redirect URLs del
        // panel, o Supabase rechaza el destino y cae en la Site URL igualmente.
        emailRedirectTo: window.location.origin,
      },
    });
    // Supabase envía correo de verificación automáticamente
    return { error: claveDeError(error), needsVerification: !error };
  }, []);

  const signInEmail = useCallback(async (email, password) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: claveDeError(error) };
  }, []);

  const signInOAuth = useCallback(async (provider /* "google" | "github" */) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.signInWithOAuth({
      provider, options: { redirectTo: window.location.origin },
    });
    return { error: claveDeError(error) };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return { error: claveDeError(error) };
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) setStatus("authed");
    return { error: claveDeError(error) };
  }, []);

  // Perfil (nombre, avatar, favoritos…) en user_metadata — sin tablas SQL
  const updateProfile = useCallback(async (data) => {
    if (!supabase) return { error: SIN_CONFIGURAR };
    const { error } = await supabase.auth.updateUser({ data });
    return { error: claveDeError(error) };
  }, []);

  return { user, status, signUpEmail, signInEmail, signInOAuth, signOut,
           resetPassword, updatePassword, updateProfile };
}
