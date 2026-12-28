// El rol de administrador: lo que tiene que cumplir la migración y la app.
// Las reglas de verdad se prueban contra Postgres en supabase/probar-migracion.mjs.
import { describe, it, expect } from "vitest";
import fs from "node:fs";

const SQL = fs.readFileSync(new URL("../../../supabase/migrations/20261121_rol_admin.sql", import.meta.url), "utf8");
const HOOK = fs.readFileSync(new URL("../useSubscription.js", import.meta.url), "utf8");

describe("rol de administrador", () => {
  it("la tabla no tiene ninguna política de escritura: no se puede uno nombrar admin desde la app", () => {
    expect(SQL).toMatch(/enable row level security/);
    expect(SQL).not.toMatch(/on public\.administrador\s+for (insert|update|delete|all)/i);
  });
  it("un admin cuenta como premium en el servidor", () => {
    expect(SQL).toMatch(/public\.es_admin\(uid\) or exists/);
  });
  it("y en la app tiene lo de Pro", () => {
    expect(HOOK).toMatch(/isPro: admin \|\|/);
  });
});
