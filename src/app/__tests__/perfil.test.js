// El nombre de la cuenta tiene dos sitios donde vivir (user_metadata, privado,
// y public.usuario, que ven los compañeros de liga) y tres orígenes posibles
// (registro por correo, Google/GitHub, nada). Lo que estos tests fijan es que
// el cliente elija el mismo nombre que elegiría el SQL del trigger: si
// discreparan, el usuario vería un nombre en su panel y otro en sus ligas.
//
// La segunda parte revisa el texto de la migración. Su comportamiento contra
// un Postgres de verdad se prueba con supabase/probar-migracion.mjs.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { nombreDe } from "../useProfile.js";

describe("nombreDe: el mismo orden que el trigger de SQL", () => {
  it("prefiere display_name, que es lo que manda el registro por correo", () => {
    expect(nombreDe({ user_metadata: { display_name: "Marta", full_name: "Otro" },
                      email: "x@y.com" })).toBe("Marta");
  });

  it("con Google/GitHub usa full_name", () => {
    expect(nombreDe({ user_metadata: { full_name: "Ana Pérez" }, email: "a@y.com" })).toBe("Ana Pérez");
  });

  it("luego name", () => {
    expect(nombreDe({ user_metadata: { name: "Bea" }, email: "b@y.com" })).toBe("Bea");
  });

  it("sin metadatos, la parte del correo antes de la @", () => {
    expect(nombreDe({ user_metadata: {}, email: "pelado@example.com" })).toBe("pelado");
  });

  it("un nombre de solo espacios no cuenta como nombre", () => {
    expect(nombreDe({ user_metadata: { display_name: "   " }, email: "esp@y.com" })).toBe("esp");
  });

  it("sin nada en absoluto, Anónimo en vez de cadena vacía", () => {
    expect(nombreDe({})).toBe("Anónimo");
    expect(nombreDe(null)).toBe("Anónimo");
  });

  it("recorta a 30: un correo largo reventaba la restricción y con ella el alta", () => {
    const largo = "averyveryverylongemailaddressindeedyesreallylong@example.com";
    const r = nombreDe({ user_metadata: {}, email: largo });
    expect(r.length).toBe(30);
    expect(r).toBe("averyveryverylongemailaddressi");
  });
});

describe("la migración del modelo de datos", () => {
  const sql = readFileSync(
    resolve(import.meta.dirname, "../../../supabase/migrations/20261115_modelo_fantasy.sql"), "utf8");
  const tablas = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map(m => m[1]);
  const lista = (ancla) => sql.slice(sql.indexOf("foreach t in array array[", sql.indexOf(ancla) - 400)).split("]")[0];

  it("recorta el nombre inicial a 30, que es lo que admite la restricción", () => {
    // Sin esto, un correo largo hace fallar el INSERT del trigger y con él el
    // alta entera: registrarse da error sin explicación posible.
    expect(sql).toMatch(/left\(trim\(coalesce\(/);
    expect(sql).toMatch(/'Anónimo'\)\), 30\)/);
  });

  it("toda función SECURITY DEFINER fija su search_path", () => {
    // Sin search_path fijo, un esquema malicioso en el path del invocador
    // podría secuestrar las funciones que usa la función.
    const cabeceras = sql.split("create or replace function").slice(1).map(f => f.slice(0, f.indexOf("$$")));
    const definer = cabeceras.filter(c => c.includes("security definer"));
    expect(definer.length).toBeGreaterThanOrEqual(6);
    for (const c of definer) expect(c).toContain("set search_path = public");
  });

  it("se puede reejecutar: if not exists, or replace, on conflict", () => {
    expect(tablas.length).toBe(22);
    expect(sql).not.toMatch(/create table (?!if not exists)/);
    expect(sql).toContain("drop trigger if exists al_crear_usuario");
    expect(sql).toContain("on conflict (id) do nothing");
  });

  it("todas las tablas tienen RLS activado", () => {
    const conRls = lista("enable row level security");
    for (const t of tablas) expect(conRls, t).toContain(`'${t}'`);
  });

  it("solo el catálogo se lee sin restricciones", () => {
    const abiertas = lista(`"catalogo: leer"`);
    for (const privada of ["usuario", "subscriptions", "liga", "pertenece", "alineacion", "lleva", "incluye"]) {
      expect(abiertas, privada).not.toContain(`'${privada}'`);
    }
  });

  it("nadie escribe alineaciones si no es a través de guardar_alineacion", () => {
    expect(sql).not.toMatch(/on public\.(alineacion|lleva|incluye)\s+for (insert|update|all)/);
    expect(sql).toContain("fecha_hora_registro timestamptz not null default now()");
    expect(sql).toContain("if now() >= finde.fecha_cierre then raise exception 'jornada_cerrada'");
  });

  it("el usuario se borra con la cuenta, sin filas huérfanas", () => {
    expect(sql).toMatch(/id\s+uuid primary key references auth\.users \(id\) on delete cascade/);
  });
});
