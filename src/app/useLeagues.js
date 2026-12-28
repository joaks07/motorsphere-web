// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useLeagues — ligas privadas del Fantasy
//
//  Dos hooks:
//   · useLeagues(): mis ligas, y crear, entrar y salir.
//   · useLigaMiembros(liga): los miembros de una liga, con sus equipos y sus
//     puntos, para la clasificación y para ver los equipos rivales.
//
//  La clasificación NO se descarga: se calcula aquí (data/ligas.js). Del
//  servidor bajan los miembros y sus alineaciones, y cada cliente las puntúa
//  con el mismo código y los mismos datos públicos, así que todos ven el mismo
//  número. Si el marcador viajara por la red, bastaría una petición a mano
//  para ganar la liga.
//
//  Cada liga juega una modalidad: F1, Global o la suya propia con las
//  categorías que eligió su creador. Las alineaciones de los demás solo llegan
//  de fines de semana ya cerrados: lo filtra el servidor (RLS). Crear una liga
//  y entrar en ella son funciones del servidor, que comprueban el límite de
//  ligas de los usuarios normales.
//
//  Sin Supabase configurado o sin sesión iniciada no hacen nada y la pantalla
//  enseña el aviso correspondiente. El Fantasy sigue funcionando en local.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../services/supabase.js";
import { useAuth } from "./useAuth.js";
import { detalleMiembro, popularidadDeLiga, resumenDeTemporada, anioDeJornada } from "../data/ligas.js";
import { esPersonalizada, formatoDe } from "../data/codigosFantasy.js";

/** Motivo de un rechazo del servidor, si es uno que la pantalla sabe explicar. */
export const ERRORES_LIGA = ["limite_ligas", "liga_inexistente", "sin_categorias", "liga_llena", "limite_no_valido",
  "no_eres_creador", "saldo_insuficiente", "plantilla_llena", "ya_es_tuyo", "no_admitido",
  "elemento_sin_precio", "no_es_tuyo"];
export const motivo = (e) => ERRORES_LIGA.find(x => (e?.message || "").includes(x)) || e?.message || "red";

/** Lo que la app necesita saber de una liga. */
const conFormato = (l, categorias) => ({
  ...l,
  // «mercado»: plantilla y saldo propios, ley del mercado (FantasyMercado.jsx).
  formato: l.mercado ? "mercado" : formatoDe(l.modalidad),
  // null = todas las de su modalidad fija (F1 o Global)
  categorias: esPersonalizada(l.modalidad) ? (categorias || []) : null,
});

export function useLeagues() {
  const { user } = useAuth();
  const [ligas, setLigas] = useState([]);
  const [estado, setEstado] = useState("off");   // off | cargando | ok | error
  const [error, setError] = useState(null);

  const activo = !!supabase && !!user;

  const cargarLigas = useCallback(async () => {
    if (!activo) { setLigas([]); setEstado("off"); return; }
    setEstado("cargando");
    const { data, error: e } = await supabase
      .from("pertenece")
      .select("codigo_liga, liga ( codigo, nombre, creador, modalidad, mercado, max_miembros )")
      .eq("id_usuario", user.id);
    if (e) { setError(e.message); setEstado("error"); return; }
    const lista = (data || []).map(r => r.liga).filter(Boolean);
    // Las categorías de las ligas personalizadas, de una vez.
    // Cuántos hay en cada una (para el límite).
    const cuantos = {};
    if (lista.length) {
      const { data: ps } = await supabase.from("pertenece").select("codigo_liga").in("codigo_liga", lista.map(l => l.codigo));
      for (const p of ps || []) cuantos[p.codigo_liga] = (cuantos[p.codigo_liga] || 0) + 1;
    }
    const propias = lista.map(l => l.modalidad).filter(esPersonalizada);
    let cats = {};
    if (propias.length) {
      const { data: ad } = await supabase.from("admite").select("modalidad, categoria").in("modalidad", propias);
      for (const a of ad || []) (cats[a.modalidad] ||= []).push(a.categoria);
    }
    setLigas(lista.map(l => ({ ...conFormato(l, cats[l.modalidad]), miembros: cuantos[l.codigo] ?? null }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setError(null);
    setEstado("ok");
  }, [activo, user?.id]);

  useEffect(() => { cargarLigas(); }, [cargarLigas]);

  /**
   * @param {string} nombre
   * @param {"f1"|"global"} modalidad  la fija; se ignora si hay categorías
   * @param {string[]|null} categorias  para una liga con categorías elegidas
   * @param {boolean} mercado  plantilla y saldo propios, con la ley del mercado
   * @param {number|null} maxMiembros  límite de miembros; null = sin límite
   * @returns {Promise<{codigo?:string, error?:string}>}
   */
  const crear = useCallback(async (nombre, modalidad = "f1", categorias = null, mercado = false, maxMiembros = null) => {
    if (!activo) return { error: "sinCuenta" };
    const { data, error: e } = await supabase.rpc("crear_liga", {
      p_nombre: nombre.trim(), p_modalidad: categorias ? null : modalidad, p_categorias: categorias,
      p_mercado: mercado, p_max_miembros: maxMiembros,
    });
    if (e) return { error: motivo(e) };
    await cargarLigas();
    return { codigo: data };
  }, [activo, cargarLigas]);

  const entrar = useCallback(async (codigo) => {
    if (!activo) return { error: "sinCuenta" };
    const { data, error: e } = await supabase.rpc("entrar_en_liga", { p_codigo: codigo.trim().toUpperCase() });
    if (e) return { error: motivo(e) };
    await cargarLigas();
    return { codigo: data };
  }, [activo, cargarLigas]);

  const salir = useCallback(async (codigo) => {
    if (!activo) return { error: "sinCuenta" };
    const { error: e } = await supabase.from("pertenece").delete().eq("codigo_liga", codigo).eq("id_usuario", user.id);
    if (e) return { error: motivo(e) };
    await cargarLigas();
    return {};
  }, [activo, user?.id, cargarLigas]);

  /** Solo el creador; null = sin límite. Nunca por debajo de los que ya están. */
  const cambiarLimite = useCallback(async (codigo, max) => {
    if (!activo) return { error: "sinCuenta" };
    const { error: e } = await supabase.rpc("cambiar_limite", { p_codigo: codigo, p_max: max });
    if (e) return { error: motivo(e) };
    await cargarLigas();
    return {};
  }, [activo, cargarLigas]);

  /** Solo el creador: la liga desaparece para todos. */
  const borrar = useCallback(async (codigo) => {
    if (!activo) return { error: "sinCuenta" };
    const { error: e } = await supabase.rpc("borrar_liga", { p_codigo: codigo });
    if (e) return { error: motivo(e) };
    await cargarLigas();
    return {};
  }, [activo, cargarLigas]);

  return { disponible: activo, yo: user?.id || null, estado, error, ligas, crear, entrar, salir, borrar, cambiarLimite, recargar: cargarLigas };
}

/**
 * Miembros de una liga con su equipo de cada jornada y sus puntos.
 * @param {object|null} liga  una de las de useLeagues().ligas
 * @param {number} temporada  la clasificación cuenta solo las jornadas de ese año
 * @returns {{clasificacion:object[], temporadas:number[], cargando:boolean, error:string|null}}
 *   Cada miembro: { user_id, nombre, soyYo, pos|null, puntos|null, motivo, jornadas }.
 */
export function useLigaMiembros(liga, temporada) {
  const { user } = useAuth();
  const [miembros, setMiembros] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const activo = !!supabase && !!user && !!liga;
  const cats = liga?.categorias ? liga.categorias.join() : "";

  useEffect(() => {
    if (!activo) { setMiembros([]); return; }
    let vivo = true;
    setCargando(true);
    (async () => {
      const { data: ms, error: e1 } = await supabase
        .from("pertenece").select("id_usuario, fecha_union").eq("codigo_liga", liga.codigo);
      if (!vivo) return;
      if (e1) { setError(e1.message); setCargando(false); return; }
      const ids = (ms || []).map(m => m.id_usuario);
      const [{ data: us }, { data: als }] = ids.length ? await Promise.all([
        supabase.from("usuario").select("id, nombre").in("id", ids),
        supabase.from("alineacion_detalle")
          .select("id_usuario, fecha_domingo, fecha_cierre, pilotos, escuderias, capitan")
          .eq("modalidad", liga.modalidad).in("id_usuario", ids),
      ]) : [{ data: [] }, { data: [] }];
      if (!vivo) return;
      const nombre = Object.fromEntries((us || []).map(u => [u.id, u.nombre]));
      const porUsuario = {};
      for (const a of als || []) (porUsuario[a.id_usuario] ||= []).push(a);
      // Con mercado, los puntos dependen de cuántos llevaban a cada uno.
      const pop = liga.formato === "mercado" ? popularidadDeLiga(als) : null;
      setMiembros(ids.map(id => {
        const filas = porUsuario[id] || [];
        const d = filas.length ? detalleMiembro(liga.modalidad, filas, liga.categorias, pop) : null;
        return {
          user_id: id,
          nombre: nombre[id] || "Anónimo",
          tieneFilas: filas.length > 0,
          soyYo: id === user.id,
          jornadas: d?.jornadas || [],
        };
      }));
      setError(null);
      setCargando(false);
    })();
    return () => { vivo = false; };
  }, [activo, liga?.codigo, liga?.modalidad, liga?.formato, cats, user?.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Los que no tienen jornadas puntuadas van al final, no a cero, para no
  // confundir "no ha jugado" con "ha jugado mal".
  const clasificacion = useMemo(() => {
    const deLaTemporada = miembros.map(m => {
      const r = resumenDeTemporada(m.jornadas, temporada);
      return {
        ...m,
        jornadas: m.jornadas.filter(j => anioDeJornada(j) === temporada),
        puntos: r.jugadas ? r.puntos : null,
        motivo: !m.tieneFilas ? "sinEquipo" : r.jugadas ? null : "sinJornadas",
      };
    });
    const conPuntos = deLaTemporada.filter(m => m.puntos != null).sort((a, b) => b.puntos - a.puntos);
    const sinPuntos = deLaTemporada.filter(m => m.puntos == null).sort((a, b) => a.nombre.localeCompare(b.nombre));
    return [...conPuntos, ...sinPuntos].map((m, i) => ({ ...m, pos: m.puntos != null ? i + 1 : null }));
  }, [miembros, temporada]);

  // Temporadas con alguna jornada en la liga, y siempre la que se juega.
  const temporadas = useMemo(() => [...new Set([temporada, ...miembros.flatMap(m => m.jornadas.map(anioDeJornada))])]
    .filter(Boolean).sort((a, b) => b - a), [miembros, temporada]);

  return { clasificacion, temporadas, cargando, error };
}
