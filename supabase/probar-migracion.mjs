// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · supabase/probar-migracion.mjs
//
//  Aplica las migraciones del modelo sobre un Postgres de verdad (PGlite, que
//  corre dentro de Node) imitando lo que trae Supabase —auth.users, auth.uid()
//  y los roles anon y authenticated— y comprueba las reglas: alineaciones,
//  cierre por la hora del servidor, ligas, límites y visibilidad.
//
//  No es un test de vitest para no añadir PGlite a las dependencias. Se lanza
//  a mano antes de tocar la migración:
//    npm install --no-save @electric-sql/pglite
//    node supabase/probar-migracion.mjs
// ════════════════════════════════════════════════════════════════════════════
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";

const SQL = ["20261115_modelo_fantasy.sql", "20261116_ligas_personalizadas.sql", "20261121_rol_admin.sql", "20261122_mercado.sql", "20261205_semaforo_ranking.sql"]
  .map(n => fs.readFileSync(new URL("./migrations/" + n, import.meta.url), "utf8")).join(";\n");
const db = new PGlite();
let ok = 0, mal = 0;
const comprueba = (nombre, cond, extra = "") => { if (cond) ok++; else { mal++; console.log("  ✗", nombre, extra); } };

// ── Lo que Supabase ya tiene: auth.users, auth.uid() y los roles ────────────
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);

await db.exec(SQL);
await db.exec(SQL);   // se puede volver a ejecutar
comprueba("migración reejecutable", true);

const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b", C = "00000000-0000-0000-0000-00000000000c";
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${A}', 'ana@x.es', '{"display_name":"Ana"}'), ('${B}', 'bea.larguisimo.nombre.de.correo.que.no.cabe@x.es', '{}'), ('${C}', 'cris@x.es', '{}')`);
const usuarios = (await db.query("select id, nombre from usuario order by id")).rows;
comprueba("el alta crea el usuario", usuarios.length === 3);
comprueba("nombre inicial recortado a 30", usuarios.every((u) => u.nombre.length <= 30), JSON.stringify(usuarios));

// ── Catálogo (lo carga la service_role) ─────────────────────────────────────
await db.exec(`
  insert into modalidad values ('f1', 'Fórmula 1'), ('global', 'Global');
  insert into categoria values ('f1', 'Fórmula 1'), ('motogp', 'MotoGP');
  insert into admite values ('f1', 'f1', 1), ('global', 'f1', 1), ('global', 'motogp', 1);
  insert into fin_de_semana (fecha_domingo, fecha_cierre) values
    ('2099-11-22', '2099-11-20 00:00+00'), ('2000-01-02', '2000-01-01 00:00+00');
  insert into elemento (tipo, codigo) select 'piloto', 'p:' || n from generate_series(1, 10) n;
  insert into elemento (tipo, codigo) values ('escuderia', 'e:f1:a'), ('escuderia', 'e:f1:b'), ('escuderia', 'e:motogp:c'), ('escuderia', 'e:motogp:d');
  insert into piloto (id_elemento, nombre) select id, codigo from elemento where tipo = 'piloto';
  insert into escuderia (id_elemento, nombre, categoria) select id, codigo, split_part(codigo, ':', 2) from elemento where tipo = 'escuderia';
  -- p:1…p:6 corren en F1; p:6…p:10 en MotoGP (p:6 en las dos).
  insert into temporada values ('f1', 2099), ('motogp', 2099);
  insert into compite select id, 'f1', 2099 from elemento where codigo in ('p:1','p:2','p:3','p:4','p:5','p:6');
  insert into compite select id, 'motogp', 2099 from elemento where codigo in ('p:6','p:7','p:8','p:9','p:10');
`);
let falla = null;
try { await db.exec(`insert into escuderia (id_elemento, nombre, categoria) select id, 'x', 'f1' from elemento where codigo = 'p:1'`); }
catch (e) { falla = e.message; }
comprueba("un piloto no puede ser también escudería (exclusiva)", !!falla, falla);

// ── Como usuario ────────────────────────────────────────────────────────────
async function como(uid, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid || ""}', false); set role ${uid ? "authenticated" : "anon"};`);
  try { return { filas: (await db.query(sql, params)).rows }; }
  catch (e) { return { error: e.message }; }
  finally { await db.exec("reset role;"); }
}
const guardar = (uid, { finde = "2099-11-22", mod = "f1", p = ["p:1", "p:2", "p:3", "p:4", "p:5"], e = ["e:f1:a", "e:f1:b"], cap = "p:1" } = {}) =>
  como(uid, "select guardar_alineacion($1::date, $2, $3::text[], $4::text[], $5) as id", [finde, mod, p, e, cap]);

let r = await guardar(A);
comprueba("sin precios cargados no se guarda nada (falla cerrado)", r.error?.includes("elemento_sin_precio"), JSON.stringify(r));
// Precios de los dos fines de semana en las dos modalidades. En la de F1 no
// hay precio para la escudería de MotoGP: no se puede fichar ahí.
await db.exec(`insert into cotiza select e.id, f.id, m.codigo, 10 from elemento e, fin_de_semana f, modalidad m
  where not (m.codigo = 'f1' and e.codigo = 'e:motogp:c')`);
r = await guardar(A);
comprueba("alineación válida se guarda", r.filas?.[0]?.id, JSON.stringify(r));
r = await como(A, "select * from alineacion_detalle");
comprueba("la vista devuelve los códigos", r.filas?.[0]?.pilotos?.length === 5 && r.filas[0].capitan === "p:1", JSON.stringify(r));
r = await guardar(A, { p: ["p:2", "p:3", "p:4", "p:5", "p:6"], cap: "p:6" });
r = await como(A, "select count(*)::int n, max(capitan) c from alineacion_detalle");
comprueba("guardar otra vez sustituye, no duplica", r.filas?.[0]?.n === 1 && r.filas[0].c === "p:6", JSON.stringify(r));

const espera = async (nombre, opciones, error) => {
  const x = await guardar(A, opciones);
  comprueba(nombre, x.error?.includes(error), JSON.stringify(x));
};
await espera("cuatro pilotos no", { p: ["p:1", "p:2", "p:3", "p:4"] }, "hacen_falta_5_pilotos");
await espera("piloto repetido no", { p: ["p:1", "p:1", "p:3", "p:4", "p:5"] }, "hacen_falta_5_pilotos");
await espera("capitán fuera de la alineación no", { cap: "p:6" }, "capitan_fuera");
await espera("escudería de otra categoría no", { e: ["e:f1:a", "e:motogp:c"] }, "escuderia_no_admitida");
await db.exec(`delete from cotiza where modalidad = 'f1' and id_elemento = (select id from elemento where codigo = 'p:5')`);
await espera("un piloto sin precio en esta modalidad no", {}, "elemento_sin_precio");
await db.exec(`insert into cotiza select id, (select id from fin_de_semana where fecha_domingo = '2099-11-22'), 'f1', 10 from elemento where codigo = 'p:5'`);
r = await guardar(A, { mod: "global", e: ["e:f1:a", "e:motogp:c"] });
comprueba("en la Global sí entra la de MotoGP", !!r.filas?.[0]?.id, JSON.stringify(r));
await espera("jornada cerrada no", { finde: "2000-01-02" }, "jornada_cerrada");
await espera("piloto que no existe no", { p: ["p:1", "p:2", "p:3", "p:4", "p:99"] }, "piloto_desconocido");
r = await como(null, "select guardar_alineacion('2099-11-22', 'f1', array['p:1','p:2','p:3','p:4','p:5'], array['e:f1:a','e:f1:b'], 'p:1')");
comprueba("sin sesión no se puede", !!r.error, JSON.stringify(r));

// Presupuesto con precios cargados
await db.exec(`update cotiza set precio = 20`);
await espera("presupuesto excedido no (7 × 20 = 140)", {}, "presupuesto_excedido");
await db.exec(`update cotiza set precio = 10`);
r = await guardar(A);
comprueba("con presupuesto dentro, sí", r.filas?.[0]?.id, JSON.stringify(r));

// Escribir directamente, saltándose la función
r = await como(A, `insert into alineacion (id_usuario, id_finde, modalidad, capitan) values ('${A}', 1, 'global', 1)`);
comprueba("no se puede escribir en alineacion directamente", !!r.error, JSON.stringify(r));
r = await como(A, `insert into elemento (tipo, codigo) values ('piloto', 'p:trampa')`);
comprueba("no se puede escribir en el catálogo", !!r.error, JSON.stringify(r));
r = await como(A, `select count(*)::int n from piloto`);
comprueba("el catálogo se lee", r.filas?.[0]?.n === 10, JSON.stringify(r));
r = await como(null, `select count(*)::int n from piloto`);
comprueba("el catálogo se lee también sin cuenta", r.filas?.[0]?.n === 10, JSON.stringify(r));

// ── Ligas ───────────────────────────────────────────────────────────────────
r = await como(A, "select crear_liga('Amigos', 'f1') as c");
const liga = r.filas?.[0]?.c;
comprueba("crear liga devuelve un código válido", /^[A-HJ-NP-Z2-9]{6}$/.test(liga || ""), JSON.stringify(r));
r = await como(A, "select crear_liga('Otra', 'f1') as c");
comprueba("un usuario normal no crea una segunda liga", r.error?.includes("limite_ligas"), JSON.stringify(r));
await db.exec(`insert into subscriptions (user_id, status) values ('${A}', 'active')`);
r = await como(A, "select crear_liga('Otra', 'global') as c");
comprueba("un premium sí", !!r.filas?.[0]?.c, JSON.stringify(r));
r = await como(A, "select count(*)::int n from pertenece where id_usuario = auth.uid()");
comprueba("el creador pertenece a sus ligas", r.filas?.[0]?.n === 2, JSON.stringify(r));

// ── Liga con categorías elegidas ────────────────────────────────────────────
r = await como(C, "select crear_liga('Nada', null, array['inventada']) as c");
comprueba("sin ninguna categoría válida no se crea", r.error?.includes("sin_categorias"), JSON.stringify(r));
r = await como(C, "select count(*)::int n from modalidad");
comprueba("y no deja una modalidad suelta", r.filas?.[0]?.n === 2, JSON.stringify(r));
r = await como(C, "select crear_liga('Motos', null, array['motogp', 'inventada']) as c");
const motos = r.filas?.[0]?.c;
comprueba("liga personalizada creada", /^[A-HJ-NP-Z2-9]{6}$/.test(motos || ""), JSON.stringify(r));
const modMotos = (await como(C, "select modalidad from liga where codigo = $1", [motos])).filas?.[0]?.modalidad;
r = await como(null, "select codigo, nombre from modalidad where precios_de is not null");
comprueba("el catálogo público no deja adivinar el código de la liga",
  r.filas?.length === 1 && !r.filas[0].codigo.includes(motos.toLowerCase()) && !r.filas[0].nombre.includes(motos), JSON.stringify(r));
r = await como(C, "select m.precios_de, array_agg(a.categoria) cats from modalidad m join admite a on a.modalidad = m.codigo where m.codigo = $1 group by 1", [modMotos]);
comprueba("su modalidad admite solo lo elegido y toma los precios de la Global",
  r.filas?.[0]?.precios_de === "global" && r.filas[0].cats.join() === "motogp", JSON.stringify(r));
r = await como(C, "select modalidad from liga where codigo = $1", [motos]);
comprueba("la liga juega esa modalidad", r.filas?.[0]?.modalidad === modMotos, JSON.stringify(r));
const motoGP = { mod: modMotos, p: ["p:6", "p:7", "p:8", "p:9", "p:10"], e: ["e:motogp:c", "e:motogp:d"], cap: "p:7" };
r = await guardar(C, motoGP);
comprueba("alineación de la liga personalizada, con precios de la Global", !!r.filas?.[0]?.id, JSON.stringify(r));
r = await guardar(C, { ...motoGP, p: ["p:1", "p:7", "p:8", "p:9", "p:10"] });
comprueba("un piloto de F1 en la liga de MotoGP no", r.error?.includes("piloto_no_admitido"), JSON.stringify(r));
r = await guardar(C, { ...motoGP, e: ["e:f1:a", "e:motogp:d"] });
comprueba("una escudería de F1 en la liga de MotoGP no", r.error?.includes("escuderia_no_admitida"), JSON.stringify(r));
r = await como(A, "select crear_liga('Copia', $1) as c", [modMotos]);
comprueba("otra liga no puede reutilizar una modalidad personalizada", r.error?.includes("modalidad_inexistente"), JSON.stringify(r));

r = await como(B, `select * from liga`);
comprueba("quien no es miembro no ve la liga", r.filas?.length === 0, JSON.stringify(r));
r = await como(B, "select entrar_en_liga($1) as c", [liga.toLowerCase()]);
comprueba("entrar con el código (en minúsculas también)", r.filas?.[0]?.c === liga, JSON.stringify(r));
r = await como(B, "select entrar_en_liga('ZZZZZZ')");
comprueba("código inexistente da error", r.error?.includes("liga_inexistente"), JSON.stringify(r));
r = await como(B, `select nombre from usuario order by nombre`);
comprueba("ve su nombre y el de su compañera de liga, no el de un desconocido", r.filas?.length === 2, JSON.stringify(r));
r = await como(B, `select * from alineacion_detalle`);
comprueba("no ve la alineación de un fin de semana abierto", r.filas?.length === 0, JSON.stringify(r));
await db.exec(`update fin_de_semana set fecha_cierre = now() - interval '1 minute' where fecha_domingo = '2099-11-22'`);
r = await como(B, `select * from alineacion_detalle`);
comprueba("sí la ve cuando ese fin de semana ha cerrado", r.filas?.length === 2 && r.filas.every(f => f.pilotos.length === 5), JSON.stringify(r));
r = await como(C, `select * from alineacion_detalle where id_usuario <> auth.uid()`);
comprueba("quien no comparte liga no la ve nunca", r.filas?.length === 0, JSON.stringify(r));
r = await guardar(A);
comprueba("y ya no se puede cambiar", r.error?.includes("jornada_cerrada"), JSON.stringify(r));

// ── Administrador ───────────────────────────────────────────────────────────
r = await como(C, "select crear_liga('Segunda', 'f1') as c");
comprueba("sin ser admin ni premium, C no crea una segunda liga", r.error?.includes("limite_ligas"), JSON.stringify(r));
r = await como(C, `insert into administrador (id_usuario) values ('${C}')`);
comprueba("nadie se nombra admin desde la app", !!r.error, JSON.stringify(r));
r = await como(C, "select soy_admin() as a");
comprueba("soy_admin() dice que no", r.filas?.[0]?.a === false, JSON.stringify(r));
await db.exec(`insert into administrador (id_usuario) values ('${C}')`);   // desde el SQL Editor
r = await como(C, "select soy_admin() as a");
comprueba("nombrado desde el SQL Editor, soy_admin() dice que sí", r.filas?.[0]?.a === true, JSON.stringify(r));
r = await como(C, "select crear_liga('Segunda', 'f1') as c");
comprueba("un admin tiene lo de premium: crea más ligas", !!r.filas?.[0]?.c, JSON.stringify(r));
r = await como(B, "select * from administrador");
comprueba("los demás no ven quién es admin", r.filas?.length === 0, JSON.stringify(r));
r = await como(B, `select es_admin('${C}') as a`);
comprueba("ni pueden preguntarlo por otro", !!r.error, JSON.stringify(r));
r = await como(B, `select es_premium('${C}') as a`);
comprueba("ni averiguarlo a través de es_premium()", !!r.error, JSON.stringify(r));
r = await como(C, `delete from administrador where id_usuario = auth.uid() returning 1`);
comprueba("ni el propio admin toca la tabla", !!r.error || r.filas?.length === 0, JSON.stringify(r));

// ── Liga con mercado ────────────────────────────────────────────────────────
// Más parrilla de F1 (16 pilotos y 6 escuderías) y un fin de semana abierto con precios.
await db.exec(`
  insert into elemento (tipo, codigo) select 'piloto', 'p:' || n from generate_series(11, 20) n;
  insert into elemento (tipo, codigo) select 'escuderia', 'e:f1:' || x from unnest(array['c','d','e','f']) x;
  insert into piloto (id_elemento, nombre) select id, codigo from elemento where codigo ~ '^p:(1[1-9]|20)$';
  insert into escuderia (id_elemento, nombre, categoria) select id, codigo, 'f1' from elemento where codigo ~ '^e:f1:[c-f]$';
  insert into compite select id, 'f1', 2099 from elemento where codigo ~ '^p:(1[1-9]|20)$';
  insert into fin_de_semana (fecha_domingo, fecha_cierre) values ('2099-12-06', '2099-12-04 00:00+00');
  insert into cotiza select e.id, f.id, 'global', 10 from elemento e, fin_de_semana f where f.fecha_domingo = '2099-12-06';
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'd@x.es');
`);
const D = "00000000-0000-0000-0000-00000000000d";
r = await como(A, "select crear_liga('Mercado', 'f1', null, true, 3) as c");
const M = r.filas?.[0]?.c;
comprueba("liga con mercado de F1 creada", !!M, JSON.stringify(r));
r = await como(A, "select mercado, max_miembros, modalidad from liga where codigo = $1", [M]);
const modM = r.filas?.[0]?.modalidad;
comprueba("tiene mercado, el límite que puso el creador y modalidad propia", r.filas?.[0]?.mercado === true && r.filas[0].max_miembros === 3 && /^l_/.test(modM || ""), JSON.stringify(r));
for (const u of [B, C]) await como(u, "select entrar_en_liga($1)", [M]);
r = await como(D, "select entrar_en_liga($1)", [M]);
comprueba("llena, nadie más entra", r.error?.includes("liga_llena"), JSON.stringify(r));
r = await como(A, "select cambiar_limite($1, 2)", [M]);
comprueba("el límite no baja de los que ya están", r.error?.includes("limite_no_valido"), JSON.stringify(r));
r = await como(B, "select cambiar_limite($1, 10)", [M]);
comprueba("solo el creador cambia el límite", r.error?.includes("no_eres_creador"), JSON.stringify(r));
r = await como(A, "select cambiar_limite($1, 4)", [M]);
comprueba("el creador lo sube", !r.error, JSON.stringify(r));
r = await como(D, "select entrar_en_liga($1)", [M]);
comprueba("y ya cabe uno más", r.filas?.[0]?.entrar_en_liga === M, JSON.stringify(r));
r = await como(A, "select saldo from cartera where codigo_liga = $1", [M]);
comprueba("cada miembro empieza con 100 cr", Number(r.filas?.[0]?.saldo) === 100, JSON.stringify(r));

const fichar = (u, c) => como(u, "select fichar($1, $2) as s", [M, c]);
r = await fichar(A, "p:1");
comprueba("fichar descuenta el precio", Number(r.filas?.[0]?.s) === 90, JSON.stringify(r));
r = await fichar(B, "p:1");
comprueba("el mismo piloto lo puede tener otro", Number(r.filas?.[0]?.s) === 90, JSON.stringify(r));
r = await fichar(A, "p:1");
comprueba("pero no dos veces el mismo", r.error?.includes("ya_es_tuyo"), JSON.stringify(r));
r = await fichar(A, "p:7");
comprueba("un piloto de otra categoría no", r.error?.includes("no_admitido"), JSON.stringify(r));
for (const c of ["p:2", "p:3", "p:4", "p:5", "e:f1:a", "e:f1:b"]) await fichar(A, c);
r = await fichar(A, "p:11");
comprueba("plantilla llena: cinco pilotos", r.error?.includes("plantilla_llena"), JSON.stringify(r));
r = await como(A, "select count(*)::int n from alineacion_detalle where modalidad = $1", [modM]);
comprueba("sin capitán todavía no hay equipo", r.filas?.[0]?.n === 0, JSON.stringify(r));
await como(A, "select elegir_capitan($1, 'p:1')", [M]);
r = await como(A, "select * from alineacion_detalle where modalidad = $1", [modM]);
comprueba("con plantilla y capitán, el servidor escribe su equipo", r.filas?.length === 1 && r.filas[0].pilotos.length === 5 && r.filas[0].capitan === "p:1", JSON.stringify(r));
r = await como(A, "select guardar_alineacion('2099-12-06', $1, array['p:1','p:2','p:3','p:4','p:5'], array['e:f1:a','e:f1:b'], 'p:1')", [modM]);
comprueba("en una liga con mercado el equipo no se manda a mano", r.error?.includes("liga_con_mercado"), JSON.stringify(r));
// B y C, el mismo equipo que A; D, uno distinto.
for (const c of ["p:2", "p:3", "p:4", "p:5", "e:f1:a", "e:f1:b"]) await fichar(B, c);
for (const c of ["p:1", "p:2", "p:3", "p:4", "p:5", "e:f1:a", "e:f1:b"]) await fichar(C, c);
for (const c of ["p:11", "p:12", "p:13", "p:14", "p:15", "e:f1:c", "e:f1:d"]) await fichar(D, c);
await como(B, "select elegir_capitan($1, 'p:1')", [M]);
await como(C, "select elegir_capitan($1, 'p:1')", [M]);
await como(D, "select elegir_capitan($1, 'p:11')", [M]);
r = await como(B, "select count(*)::int n from cartera");
comprueba("cada uno solo ve su saldo", r.filas?.[0]?.n === 1, JSON.stringify(r));
r = await como(B, "select count(*)::int n from posee");
comprueba("y su plantilla", r.filas?.[0]?.n === 7, JSON.stringify(r));
r = await como(B, "insert into posee (codigo_liga, id_usuario, id_elemento, precio_compra) select $1, $2, id, 1 from elemento where codigo = 'p:16'", [M, B]);
comprueba("nadie escribe en posee directamente", !!r.error, JSON.stringify(r));

// Cierra la jornada y llega otra: el catálogo trae un fin de semana nuevo.
await db.exec(`update fin_de_semana set fecha_cierre = now() - interval '1 minute' where fecha_domingo = '2099-12-06';
  insert into fin_de_semana (fecha_domingo, fecha_cierre) values ('2099-12-13', '2099-12-11 00:00+00');
  insert into cotiza select e.id, f.id, 'global', 10 from elemento e, fin_de_semana f where f.fecha_domingo = '2099-12-13';`);
r = (await db.query("select count(*)::int n from alineacion a join fin_de_semana f on f.id = a.id_finde where a.modalidad = $1 and f.fecha_domingo = '2099-12-13'", [modM])).rows[0].n;
comprueba("las plantillas juegan solas el fin de semana nuevo", r === 4, String(r));
r = await como(A, "select codigo, precio, base, duenos, normal from mercado_liga($1) where codigo in ('p:1', 'p:11', 'p:16') order by codigo", [M]);
const fila = (c) => r.filas?.find(x => x.codigo === c);
// 4 equipos × 5 pilotos / 16 de parrilla = 1,25 por piloto. p:1 lo llevan 3:
// exceso 1,75 → 10 × (1 + 0,25 × 1,75) = 14,4.
comprueba("ley del mercado: el piloto que llevan tres cuesta más", Number(fila("p:1")?.precio) === 14.4 && Number(fila("p:1")?.base) === 10 && fila("p:1")?.duenos === 3, JSON.stringify(r));
comprueba("el que lleva uno solo, lo normal", Number(fila("p:11")?.precio) === 10, JSON.stringify(r));
comprueba("y el que no lleva nadie, también", Number(fila("p:16")?.precio) === 10, JSON.stringify(r));
r = await como(A, "select saldo from cartera where codigo_liga = $1", [M]);
const antes = Number(r.filas?.[0]?.saldo);
r = await como(A, "select vender($1, 'p:1') as s", [M]);
comprueba("vender al precio del día: lo popular se vende caro y el saldo pasa de lo que costó", Number(r.filas?.[0]?.s) === Math.round((antes + 14.4) * 10) / 10, JSON.stringify(r));
r = await como(A, "select count(*)::int n from alineacion_detalle a where id_usuario = auth.uid() and modalidad = $1 and fecha_cierre > now()", [modM]);
comprueba("con cuatro pilotos, su equipo de la jornada abierta desaparece", r.filas?.[0]?.n === 0, JSON.stringify(r));
r = await como(A, "select count(*)::int n from alineacion_detalle a where id_usuario = auth.uid() and modalidad = $1 and fecha_cierre <= now()", [modM]);
comprueba("pero la jornada cerrada no cambia", r.filas?.[0]?.n === 1, JSON.stringify(r));
r = await como(D, "select * from mercado_liga('ZZZZZZ')");
comprueba("el mercado solo lo ven los miembros", r.error?.includes("no_eres_miembro"), JSON.stringify(r));

r = await como(D, "delete from pertenece where codigo_liga = $1 and id_usuario = auth.uid() returning 1", [M]);
comprueba("salir de la liga", r.filas?.length === 1, JSON.stringify(r));
r = await como(D, "select saldo from cartera where codigo_liga = $1", [M]);
comprueba("al salir, su plantilla se vende al precio del día", Number(r.filas?.[0]?.saldo) === 100, JSON.stringify(r));
r = await fichar(D, "p:16");
comprueba("fuera de la liga no se ficha aunque quede su saldo", r.error?.includes("no_eres_miembro"), JSON.stringify(r));
await como(B, "select fichar($1, 'p:16')", [M]);   // B gasta: no cambia nada para D
await como(D, "select entrar_en_liga($1)", [M]);
r = await como(D, "select saldo from cartera where codigo_liga = $1", [M]);
comprueba("volver a entrar recupera su saldo, no regala uno nuevo", Number(r.filas?.[0]?.saldo) === 100, JSON.stringify(r));

r = await como(B, "select borrar_liga($1)", [M]);
comprueba("solo el creador borra la liga", r.error?.includes("no_eres_creador"), JSON.stringify(r));
r = await como(A, "select borrar_liga($1)", [M]);
comprueba("el creador la borra", !r.error, JSON.stringify(r));
r = (await db.query("select (select count(*) from liga where codigo = $1)::int l, (select count(*) from modalidad where codigo = $2)::int m, (select count(*) from posee where codigo_liga = $1)::int p, (select count(*) from alineacion where modalidad = $2)::int a", [M, modM])).rows[0];
comprueba("y se lleva su modalidad, su mercado y sus equipos", r.l === 0 && r.m === 0 && r.p === 0 && r.a === 0, JSON.stringify(r));

// ── Perfil ──────────────────────────────────────────────────────────────────
r = await como(B, `update usuario set nombre = 'Bea' where id = auth.uid() returning nombre`);
comprueba("cambia su nombre", r.filas?.[0]?.nombre === "Bea", JSON.stringify(r));
r = await como(B, `update usuario set fecha_alta = '2000-01-01' where id = auth.uid()`);
comprueba("no puede cambiar su fecha de alta", !!r.error, JSON.stringify(r));
r = await como(B, `update usuario set nombre = 'Hackeada' where id = '${A}' returning id`);
comprueba("no puede renombrar a otro", (r.filas?.length ?? 0) === 0, JSON.stringify(r));
r = await como(B, `delete from pertenece where id_usuario = auth.uid() returning codigo_liga`);
comprueba("salir de la liga", r.filas?.length === 1, JSON.stringify(r));
r = await como(A, `select crear_liga('x', 'f1')`);
await db.exec(`delete from auth.users where id = '${B}'`);
r = (await db.query(`select count(*)::int n from usuario where id = '${B}'`)).rows[0].n;
comprueba("borrar la cuenta se lleva al usuario", r === 0);

console.log(`\n${ok} bien · ${mal} mal`);
process.exit(mal ? 1 : 0);
