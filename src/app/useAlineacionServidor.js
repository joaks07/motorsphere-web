// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · useAlineacionServidor — la alineación, guardada en Supabase
//
//  El Fantasy funciona igual sin cuenta y sin conexión: la alineación vive en
//  el dispositivo. Con sesión iniciada, este hook además:
//   · al entrar, baja las alineaciones guardadas de esa modalidad;
//   · a cada cambio válido, la manda a guardar_alineacion().
//
//  POR QUÉ UNA FUNCIÓN Y NO UN UPSERT. La función comprueba en el servidor las
//  reglas que importan para una liga —cinco pilotos y dos escuderías, el
//  capitán entre ellos, el presupuesto y, sobre todo, que la jornada siga
//  abierta según el reloj del servidor— y pone ella la hora. Lo que mande el
//  dispositivo no puede saltárselas.
//
//  Sin Supabase configurado, el hook no hace nada.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabase.js";
import { useAuth } from "./useAuth.js";

const ESPERA_MS = 1200;   // agrupa ráfagas de cambios en una sola subida

/** Motivos que el servidor da al rechazar y que la pantalla sabe explicar. */
export const ERRORES_CONOCIDOS = ["jornada_cerrada", "presupuesto_excedido", "elemento_sin_precio",
  "piloto_desconocido", "escuderia_no_admitida", "sin_tablas", "red"];
const motivo = (texto) => {
  const m = (texto || "").match(/[a-z_]{6,}/)?.[0];
  return ERRORES_CONOCIDOS.includes(m) ? m : "otro";
};

/**
 * @param {object} o
 * @param {string} o.modalidad       "f1" o "global"
 * @param {string|null} o.finde      AAAA-MM-DD del fin de semana abierto; null si no se puede guardar
 * @param {{pilotos:string[], escuderias:string[], capitan:string}|null} o.envio  null = nada válido que mandar
 * @param {(filas:object[]) => void} o.alBajar  recibe las filas de alineacion_detalle
 * @returns {{estado:string, error:string|null}}
 *   estado: "local" | "cargando" | "subiendo" | "ok" | "error"
 */
export function useAlineacionServidor({ modalidad, finde, envio, alBajar }) {
  const { user } = useAuth();
  const activo = !!supabase && !!user;
  const [estado, setEstado] = useState("local");
  const [error, setError] = useState(null);
  const ultimo = useRef(null);        // lo último que el servidor tiene
  const bajado = useRef(false);
  const alBajarRef = useRef(alBajar);
  alBajarRef.current = alBajar;

  // ── Al iniciar sesión: bajar lo guardado ──────────────────────────────────
  useEffect(() => {
    bajado.current = false;
    ultimo.current = null;
    if (!activo) { setEstado("local"); return; }
    let vivo = true;
    setEstado("cargando");
    (async () => {
      const { data, error: e } = await supabase.from("alineacion_detalle")
        .select("id, fecha_domingo, fecha_cierre, fecha_hora_registro, pilotos, escuderias, capitan")
        .eq("id_usuario", user.id).eq("modalidad", modalidad);
      if (!vivo) return;
      if (e) { setEstado("error"); setError(e.code === "42P01" ? "sin_tablas" : "red"); return; }
      const filas = data || [];
      const abierta = filas.find(f => String(f.fecha_domingo).slice(0, 10) === finde);
      if (abierta) ultimo.current = JSON.stringify({ finde, p: [...abierta.pilotos].sort(), e: [...abierta.escuderias].sort(), c: abierta.capitan });
      alBajarRef.current(filas);
      bajado.current = true;
      setEstado("ok");
      setError(null);
    })();
    return () => { vivo = false; };
    // finde no se incluye: cambiar de fin de semana no obliga a bajar otra vez.
  }, [activo, user?.id, modalidad]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ── A cada cambio válido: subir ───────────────────────────────────────────
  const clave = envio && finde
    ? JSON.stringify({ finde, p: [...envio.pilotos].sort(), e: [...envio.escuderias].sort(), c: envio.capitan })
    : null;

  useEffect(() => {
    if (!activo || !bajado.current || !clave || clave === ultimo.current) return;
    const reloj = setTimeout(async () => {
      setEstado("subiendo");
      const { error: e } = await supabase.rpc("guardar_alineacion", {
        p_fecha_domingo: finde, p_modalidad: modalidad,
        p_pilotos: envio.pilotos, p_escuderias: envio.escuderias, p_capitan: envio.capitan,
      });
      if (e) {
        // El servidor dice por qué en el mensaje: «jornada_cerrada»,
        // «presupuesto_excedido»… La pantalla lo traduce.
        setEstado("error");
        setError(motivo(e.message));
        return;
      }
      ultimo.current = clave;
      setEstado("ok");
      setError(null);
    }, ESPERA_MS);
    return () => clearTimeout(reloj);
  }, [activo, clave]);   // eslint-disable-line react-hooks/exhaustive-deps

  return { estado: activo ? estado : "local", error };
}
