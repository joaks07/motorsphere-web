// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useRankingSemaforo — clasificación mundial del Semáforo
//
//  Lee y escribe solo con las funciones de la migración 20261205_semaforo_
//  ranking (ranking_semaforo, registrar_semaforo, borrar_mi_marca_semaforo):
//  la tabla no se toca desde aquí. Sin Supabase o sin la migración aplicada,
//  el juego sigue igual y la tabla mundial dice que no está disponible.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from "react";
import { supabase } from "../services/supabase.js";

// Función que no existe todavía (migración sin aplicar): Postgres 42883 o el
// PGRST202 de PostgREST.
const SIN_FUNCION = new Set(["42883", "PGRST202"]);

/** Texto del error del servidor → clave de traducción. */
export function claveErrorRanking(fallo) {
  const m = `${fallo?.message || ""}`;   // solo para elegir la clave: nunca se enseña
  if (m.includes("demasiado_rapido")) return "games.semaforo.world.err.rapido";
  if (m.includes("alias_invalido")) return "games.semaforo.world.err.alias";
  if (m.includes("marca_imposible")) return "games.semaforo.world.err.marca";
  if (m.includes("sin_sesion")) return "games.semaforo.world.login";
  return "games.semaforo.world.err.otro";
}

export function useRankingSemaforo(logueado) {
  // "off" sin Supabase · "cargando" · "ok" · "sin-tabla" · "error"
  const [estado, setEstado] = useState(supabase ? "cargando" : "off");
  const [filas, setFilas] = useState([]);

  const cargar = useCallback(async () => {
    if (!supabase) return;
    setEstado("cargando");
    const { data, error } = await supabase.rpc("ranking_semaforo", { limite: 20 });
    if (error) { setEstado(SIN_FUNCION.has(error.code) ? "sin-tabla" : "error"); return; }
    setFilas(data || []);
    setEstado("ok");
  }, []);

  // Al entrar o salir de la sesión cambia qué fila es «mía».
  useEffect(() => { cargar(); }, [cargar, logueado]);

  const mia = filas.find(f => f.mio) || null;

  /** Publica una marca. Devuelve { ok, mejora } o { error: claveDeTraduccion }. */
  const publicar = useCallback(async (ms, alias) => {
    if (!supabase) return { error: "games.semaforo.world.err.otro" };
    const { data, error } = await supabase.rpc("registrar_semaforo", { p_ms: ms, p_alias: alias });
    if (error) return { error: claveErrorRanking(error) };
    await cargar();
    return { ok: true, mejora: !!data?.[0]?.mejora };
  }, [cargar]);

  const borrar = useCallback(async () => {
    if (!supabase) return;
    await supabase.rpc("borrar_mi_marca_semaforo");
    await cargar();
  }, [cargar]);

  return { estado, filas, mia, publicar, borrar, recargar: cargar };
}
