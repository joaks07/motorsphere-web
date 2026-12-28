// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useProfile — el nombre que ven los demás
//
//  Hasta ahora el nombre vivía solo en user_metadata, que es privado: cada
//  usuario lee el suyo y nadie más. Por eso league_members guardaba una COPIA
//  del nombre al entrar en la liga, y quien se lo cambiaba seguía apareciendo
//  con el antiguo en todas sus ligas para siempre.
//
//  public.usuario (migración 20261115_modelo_fantasy) es la versión que los
//  compañeros de liga sí pueden leer. Este hook la lee y la escribe.
//
//  SE SIGUE ESCRIBIENDO user_metadata además del perfil. No es duplicación por
//  descuido: el perfil solo existe si la migración está aplicada, y mientras
//  no lo esté la app tiene que seguir funcionando igual que antes. Cuando la
//  migración lleve tiempo aplicada en todos los entornos, se puede quitar.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../services/supabase.js";
import { claveDeError, SIN_CONFIGURAR } from "./erroresAuth.js";

/** Postgres: la tabla no existe. Significa «migración sin aplicar», no un fallo. */
const SIN_TABLA = "42P01";

/**
 * @param {{id: string, user_metadata?: any, email?: string}|null} user
 */
export function useProfile(user) {
  const [perfil, setPerfil] = useState(null);
  // "off" sin sesión · "cargando" · "ok" · "sin-tabla" (falta la migración)
  const [estado, setEstado] = useState("off");

  const activo = !!supabase && !!user?.id;

  const cargar = useCallback(async () => {
    if (!activo) { setEstado("off"); setPerfil(null); return; }
    setEstado("cargando");
    const { data, error } = await supabase
      .from("usuario").select("id, nombre, avatar").eq("id", user.id).maybeSingle();

    if (error?.code === SIN_TABLA) { setEstado("sin-tabla"); setPerfil(null); return; }
    if (error) { setEstado("sin-tabla"); setPerfil(null); return; }

    // Sin fila: la cuenta es anterior a la migración y el relleno no la cogió,
    // o el trigger no llegó a correr. Se crea aquí en vez de dejar al usuario
    // invisible para sus ligas.
    if (!data) {
      const nombre = nombreDe(user);
      const { data: creado } = await supabase
        .from("usuario").insert({ id: user.id, nombre }).select("id, nombre, avatar").maybeSingle();
      setPerfil(creado || { id: user.id, nombre, avatar: null });
      setEstado("ok");
      return;
    }
    setPerfil(data);
    setEstado("ok");
  }, [activo, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar(); }, [cargar]);

  /** Cambia el nombre visible. Escribe perfil y user_metadata. */
  const cambiarNombre = useCallback(async (nombre) => {
    const limpio = (nombre || "").trim().slice(0, 30);
    if (!limpio) return { error: "valida.nombreVacio" };
    if (!activo) return { error: SIN_CONFIGURAR };

    // user_metadata primero: es lo que funcionaba antes y no depende de que la
    // migración esté aplicada.
    const { error: eMeta } = await supabase.auth.updateUser({ data: { display_name: limpio } });
    if (eMeta) return { error: claveDeError(eMeta) };

    // update y no upsert: desde el navegador solo se pueden tocar el nombre y
    // el avatar, y un upsert intentaría escribir también el id.
    const { error: ePerfil } = await supabase
      .from("usuario").update({ nombre: limpio }).eq("id", user.id);
    // Que falte la tabla no es motivo para decirle al usuario que no se
    // guardó: su nombre sí se guardó, solo que sus ligas aún no lo verán.
    if (ePerfil && ePerfil.code !== SIN_TABLA) return { error: claveDeError(ePerfil) };

    setPerfil(p => ({ ...(p || { id: user.id, avatar: null }), nombre: limpio }));
    return { error: null, soloLocal: !!ePerfil };
  }, [activo, user?.id]);

  return { perfil, estado, cambiarNombre, recargar: cargar };
}

/** El mejor nombre disponible para una cuenta, en el mismo orden que el SQL. */
export function nombreDe(user) {
  const m = user?.user_metadata || {};
  const candidato = [m.display_name, m.full_name, m.name]
    .map(v => (typeof v === "string" ? v.trim() : ""))
    .find(Boolean) || (user?.email || "").split("@")[0];
  return (candidato || "Anónimo").slice(0, 30);
}
