-- ════════════════════════════════════════════════════════════════════════════
--  MOTORSPHERE · Modelo de datos del Fantasy
--
--  Implementa el modelo relacional del documento «Motorsphere - Modelo de
--  datos (E-R, relacional y normalizacion)». Sustituye a las tres migraciones
--  anteriores (fantasy, ligas, perfiles), que nunca llegaron a aplicarse.
--
--  Diferencias con el documento, todas por estar en Supabase:
--   · USUARIO se identifica con el uuid de auth.users, y el correo y la
--     contraseña se quedan allí: duplicarlos rompería la 3FN y expondría datos.
--   · El subtipo PREMIUM es la tabla `subscriptions`, que rellena Stripe: es la
--     opción «una tabla por subtipo». Ser premium se deduce de ella.
--   · ELEMENTO lleva además un `codigo` de texto único, el que usa la app
--     para nombrar pilotos y escuderías.
--   · COTIZA lleva la modalidad: el precio de un piloto en la Global no es el
--     mismo que en la de F1.
--
--  QUIÉN ESCRIBE QUÉ:
--   · El catálogo (categorías, fines de semana, pilotos, precios…) solo lo
--     escribe scripts/cargar-catalogo-supabase.mjs con la clave service_role.
--     Desde el navegador se lee, nunca se escribe.
--   · Las alineaciones solo entran por la función guardar_alineacion(), que
--     comprueba las reglas con la hora del servidor. No hay ninguna política
--     de INSERT/UPDATE sobre ellas: es imposible saltarse la función.
--
--  Aplicar: panel de Supabase → SQL Editor → pegar → Run. Se puede volver a
--  ejecutar sin duplicar nada.
-- ════════════════════════════════════════════════════════════════════════════

-- ── Usuarios ────────────────────────────────────────────────────────────────
create table if not exists public.usuario (
  id           uuid primary key references auth.users (id) on delete cascade,
  nombre       text not null default 'Anónimo' check (length(trim(nombre)) between 1 and 30),
  avatar       text,
  fecha_alta   date not null default current_date,
  invitado_por uuid references public.usuario (id) on delete set null,
  constraint no_autoinvitacion check (invitado_por is null or invitado_por <> id)
);
comment on table public.usuario is 'Lo que ven los demás de cada usuario. El correo vive en auth.users.';

-- Subtipo premium: la fila de Stripe. Igual que en STRIPE.md; aquí para que
-- una sola migración deje todo listo.
create table if not exists public.subscriptions (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  status                 text not null default 'none',
  current_period_end     timestamptz,
  updated_at             timestamptz not null default now()
);

-- ── Modalidades y categorías ───────────────────────────────────────────────
create table if not exists public.modalidad (
  codigo text primary key check (codigo ~ '^[a-z0-9_]{1,20}$'),
  nombre text not null
);
create table if not exists public.categoria (
  codigo text primary key check (codigo ~ '^[a-z0-9_]{1,30}$'),
  nombre text not null
);
create table if not exists public.admite (
  modalidad text not null references public.modalidad (codigo) on delete cascade,
  categoria text not null references public.categoria (codigo) on delete cascade,
  peso      numeric(3,2) not null check (peso > 0 and peso <= 1),
  primary key (modalidad, categoria)
);

-- ── Ligas ───────────────────────────────────────────────────────────────────
create table if not exists public.liga (
  codigo         char(6) primary key check (codigo ~ '^[A-HJ-NP-Z2-9]{6}$'),
  nombre         text not null check (length(trim(nombre)) between 2 and 40),
  fecha_creacion date not null default current_date,
  creador        uuid not null references public.usuario (id) on delete cascade,
  modalidad      text not null references public.modalidad (codigo)
);
create index if not exists liga_creador on public.liga (creador);

create table if not exists public.pertenece (
  id_usuario  uuid    not null references public.usuario (id) on delete cascade,
  codigo_liga char(6) not null references public.liga (codigo) on delete cascade,
  fecha_union date    not null default current_date,
  primary key (id_usuario, codigo_liga)
);
create index if not exists pertenece_liga on public.pertenece (codigo_liga);

-- ── Competición ─────────────────────────────────────────────────────────────
create table if not exists public.temporada (
  categoria text     not null references public.categoria (codigo) on delete cascade,
  anio      smallint not null check (anio >= 1950),
  primary key (categoria, anio)
);
create table if not exists public.circuito (
  id          integer generated always as identity primary key,
  nombre      text not null,
  pais        text not null,
  longitud_km numeric(6,3) check (longitud_km > 0)
);
create table if not exists public.fin_de_semana (
  id            integer generated always as identity primary key,
  fecha_domingo date not null unique,
  fecha_cierre  timestamptz not null
);
create table if not exists public.ronda (
  categoria   text     not null,
  anio        smallint not null,
  numero      smallint not null check (numero >= 1),
  nombre_gp   text     not null,
  fecha_hora  timestamptz not null,
  id_circuito integer  not null references public.circuito (id),
  id_finde    integer  not null references public.fin_de_semana (id),
  primary key (categoria, anio, numero),
  foreign key (categoria, anio) references public.temporada (categoria, anio) on delete cascade
);

-- ── Elementos: jerarquía total y exclusiva, una tabla por entidad ───────────
-- La exclusividad se garantiza sin triggers: cada subtipo repite el tipo, fijo
-- por un CHECK, y su clave ajena apunta al par (id, tipo) del supertipo. Un
-- elemento de tipo «piloto» no puede tener fila en ESCUDERIA.
create table if not exists public.elemento (
  id     integer generated always as identity primary key,
  tipo   text not null check (tipo in ('piloto', 'escuderia')),
  codigo text not null unique,
  unique (id, tipo)
);
create table if not exists public.piloto (
  id_elemento      integer primary key,
  tipo             text not null default 'piloto' check (tipo = 'piloto'),
  nombre           text not null,
  apellido1        text,          -- opcional: hay pilotos con seudónimo
  apellido2        text,
  nacionalidad     char(2),
  fecha_nacimiento date,
  foreign key (id_elemento, tipo) references public.elemento (id, tipo) on delete cascade
);
create table if not exists public.piloto_dorsal (
  id_piloto integer  not null references public.piloto (id_elemento) on delete cascade,
  dorsal    smallint not null check (dorsal >= 0),
  primary key (id_piloto, dorsal)
);
create table if not exists public.escuderia (
  id_elemento    integer primary key,
  tipo           text not null default 'escuderia' check (tipo = 'escuderia'),
  nombre         text not null,
  color          char(7) check (color ~ '^#[0-9A-Fa-f]{6}$'),
  logo           text,
  fecha_creacion date,
  categoria      text not null references public.categoria (codigo),
  foreign key (id_elemento, tipo) references public.elemento (id, tipo) on delete cascade
);
create table if not exists public.escuderia_titulo (
  id_escuderia integer  not null references public.escuderia (id_elemento) on delete cascade,
  anio         smallint not null,
  primary key (id_escuderia, anio)
);
create table if not exists public.corre (
  id_piloto    integer not null references public.piloto (id_elemento) on delete cascade,
  id_escuderia integer not null references public.escuderia (id_elemento) on delete cascade,
  primary key (id_piloto, id_escuderia)
);
create table if not exists public.participa (
  id_piloto integer  not null references public.piloto (id_elemento) on delete cascade,
  categoria text     not null,
  anio      smallint not null,
  numero    smallint not null,
  posicion  smallint check (posicion >= 1),
  abandono  boolean  not null default false,
  primary key (id_piloto, categoria, anio, numero),
  foreign key (categoria, anio, numero) references public.ronda (categoria, anio, numero) on delete cascade,
  constraint resultado_coherente check ((abandono and posicion is null) or (not abandono and posicion is not null))
);
create table if not exists public.cotiza (
  id_elemento integer not null references public.elemento (id) on delete cascade,
  id_finde    integer not null references public.fin_de_semana (id) on delete cascade,
  modalidad   text    not null references public.modalidad (codigo) on delete cascade,
  precio      numeric(4,1) not null check (precio > 0),
  primary key (id_elemento, id_finde, modalidad)
);

-- ── Alineaciones ────────────────────────────────────────────────────────────
create table if not exists public.alineacion (
  id                  bigint generated always as identity primary key,
  -- La hora la pone el servidor. Nunca llega del cliente.
  fecha_hora_registro timestamptz not null default now(),
  id_usuario          uuid    not null references public.usuario (id) on delete cascade,
  id_finde            integer not null references public.fin_de_semana (id),
  modalidad           text    not null references public.modalidad (codigo),
  capitan             integer not null references public.piloto (id_elemento),
  unique (id_usuario, id_finde, modalidad)
);
create table if not exists public.lleva (
  id_alineacion bigint  not null references public.alineacion (id) on delete cascade,
  id_piloto     integer not null references public.piloto (id_elemento),
  primary key (id_alineacion, id_piloto)
);
create table if not exists public.incluye (
  id_alineacion bigint  not null references public.alineacion (id) on delete cascade,
  id_escuderia  integer not null references public.escuderia (id_elemento),
  primary key (id_alineacion, id_escuderia)
);
-- El capitán es uno de los cinco: clave ajena compuesta hacia LLEVA. Se
-- comprueba al final de la transacción porque LLEVA, a su vez, apunta a
-- ALINEACION y no puede existir antes que ella.
do $$ begin
  alter table public.alineacion add constraint capitan_entre_sus_pilotos
    foreign key (id, capitan) references public.lleva (id_alineacion, id_piloto)
    deferrable initially deferred;
exception when duplicate_object then null; end $$;

-- ── Funciones auxiliares ────────────────────────────────────────────────────
create or replace function public.es_premium(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;

-- SECURITY DEFINER para que las políticas que la usan no se llamen a sí
-- mismas sin fin (pertenece consultándose dentro de su propia política).
create or replace function public.comparte_liga(otro uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.pertenece yo
    join public.pertenece el on el.codigo_liga = yo.codigo_liga
    where yo.id_usuario = auth.uid() and el.id_usuario = otro
  );
$$;

create or replace function public.soy_miembro(liga char)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pertenece where codigo_liga = liga and id_usuario = auth.uid());
$$;

-- ── El usuario se crea solo al registrarse ─────────────────────────────────
create or replace function public.nombre_inicial(meta jsonb, correo text)
returns text language sql immutable as $$
  select left(trim(coalesce(
    nullif(trim(meta ->> 'display_name'), ''),
    nullif(trim(meta ->> 'full_name'), ''),
    nullif(trim(meta ->> 'name'), ''),
    nullif(split_part(coalesce(correo, ''), '@', 1), ''),
    'Anónimo')), 30);
$$;

create or replace function public.crear_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.usuario (id, nombre)
  values (new.id, public.nombre_inicial(new.raw_user_meta_data, new.email))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_usuario();

-- Cuentas que ya existían antes de esta migración.
insert into public.usuario (id, nombre)
select u.id, public.nombre_inicial(u.raw_user_meta_data, u.email) from auth.users u
on conflict (id) do nothing;

-- ── Ligas: crear y entrar ───────────────────────────────────────────────────
create or replace function public.crear_liga(p_nombre text, p_modalidad text)
returns char(6) language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  cod char(6);
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  -- Un usuario normal crea como máximo una liga; uno premium, las que quiera.
  if not public.es_premium(yo) and exists (select 1 from public.liga where creador = yo) then
    raise exception 'limite_ligas';
  end if;
  loop
    cod := (select string_agg(substr(letras, 1 + floor(random() * length(letras))::int, 1), '')
            from generate_series(1, 6));
    exit when not exists (select 1 from public.liga where codigo = cod);
  end loop;
  insert into public.liga (codigo, nombre, creador, modalidad) values (cod, trim(p_nombre), yo, p_modalidad);
  -- Quien crea una liga pertenece a ella.
  insert into public.pertenece (id_usuario, codigo_liga) values (yo, cod);
  return cod;
end $$;

-- Entrar por código sin abrir la tabla de ligas a todo el mundo: con un SELECT
-- abierto se podrían listar todas las ligas y sus códigos.
create or replace function public.entrar_en_liga(p_codigo text)
returns char(6) language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  cod char(6) := upper(trim(p_codigo));
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.liga where codigo = cod) then raise exception 'liga_inexistente'; end if;
  insert into public.pertenece (id_usuario, codigo_liga) values (yo, cod) on conflict do nothing;
  return cod;
end $$;

-- ── Alineaciones: la única puerta de entrada ────────────────────────────────
create or replace function public.guardar_alineacion(
  p_fecha_domingo date, p_modalidad text, p_pilotos text[], p_escuderias text[], p_capitan text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  finde public.fin_de_semana%rowtype;
  pilotos integer[];
  escuderias integer[];
  cap integer;
  precios integer;
  total numeric;
  nueva bigint;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  select * into finde from public.fin_de_semana where fecha_domingo = p_fecha_domingo;
  if not found then raise exception 'fin_de_semana_inexistente'; end if;
  -- Con la hora del servidor: el reloj del móvil no cuenta.
  if now() >= finde.fecha_cierre then raise exception 'jornada_cerrada'; end if;
  if not exists (select 1 from public.modalidad where codigo = p_modalidad) then raise exception 'modalidad_inexistente'; end if;

  if coalesce(array_length(p_pilotos, 1), 0) <> 5 or (select count(distinct x) from unnest(p_pilotos) x) <> 5 then
    raise exception 'hacen_falta_5_pilotos';
  end if;
  if coalesce(array_length(p_escuderias, 1), 0) <> 2 or (select count(distinct x) from unnest(p_escuderias) x) <> 2 then
    raise exception 'hacen_falta_2_escuderias';
  end if;
  if not (p_capitan = any (p_pilotos)) then raise exception 'capitan_fuera_de_la_alineacion'; end if;

  select array_agg(e.id) into pilotos
  from public.elemento e join public.piloto p on p.id_elemento = e.id where e.codigo = any (p_pilotos);
  if coalesce(array_length(pilotos, 1), 0) <> 5 then raise exception 'piloto_desconocido'; end if;

  -- Solo escuderías de categorías que admite la modalidad.
  select array_agg(e.id) into escuderias
  from public.elemento e join public.escuderia s on s.id_elemento = e.id
  join public.admite a on a.categoria = s.categoria and a.modalidad = p_modalidad
  where e.codigo = any (p_escuderias);
  if coalesce(array_length(escuderias, 1), 0) <> 2 then raise exception 'escuderia_no_admitida'; end if;

  select e.id into cap from public.elemento e where e.codigo = p_capitan;

  -- Presupuesto. Sin precio no hay alineación: el catálogo solo pone precio
  -- a quien se puede fichar en esa modalidad y ese fin de semana, así que esto
  -- comprueba a la vez el presupuesto y que cada elegido valga aquí. Si se
  -- saltara cuando faltan precios, un catálogo sin cargar dejaría pasar
  -- cualquier cosa.
  select count(*), coalesce(sum(precio), 0) into precios, total from public.cotiza
  where id_finde = finde.id and modalidad = p_modalidad and id_elemento = any (pilotos || escuderias);
  if precios <> 7 then raise exception 'elemento_sin_precio'; end if;
  if total > 100 then raise exception 'presupuesto_excedido'; end if;

  insert into public.alineacion (id_usuario, id_finde, modalidad, capitan)
  values (yo, finde.id, p_modalidad, cap)
  on conflict (id_usuario, id_finde, modalidad)
  do update set capitan = excluded.capitan, fecha_hora_registro = now()
  returning id into nueva;

  delete from public.lleva where id_alineacion = nueva;
  delete from public.incluye where id_alineacion = nueva;
  insert into public.lleva (id_alineacion, id_piloto) select nueva, unnest(pilotos);
  insert into public.incluye (id_alineacion, id_escuderia) select nueva, unnest(escuderias);
  return nueva;
end $$;

-- Lectura cómoda para la app: una fila por alineación con los códigos. Con
-- security_invoker, la vista respeta la seguridad de las tablas de debajo.
create or replace view public.alineacion_detalle with (security_invoker = true) as
select a.id, a.id_usuario, a.modalidad, a.fecha_hora_registro,
       f.fecha_domingo, f.fecha_cierre,
       (select e.codigo from public.elemento e where e.id = a.capitan) as capitan,
       array(select e.codigo from public.lleva l join public.elemento e on e.id = l.id_piloto
             where l.id_alineacion = a.id order by e.codigo) as pilotos,
       array(select e.codigo from public.incluye i join public.elemento e on e.id = i.id_escuderia
             where i.id_alineacion = a.id order by e.codigo) as escuderias
from public.alineacion a join public.fin_de_semana f on f.id = a.id_finde;

-- ── Seguridad (RLS) ─────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['usuario','subscriptions','modalidad','categoria','admite','liga','pertenece',
    'temporada','circuito','fin_de_semana','ronda','elemento','piloto','piloto_dorsal','escuderia',
    'escuderia_titulo','corre','participa','cotiza','alineacion','lleva','incluye']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- El catálogo lo lee cualquiera, también sin cuenta. Nadie lo escribe desde
  -- el navegador: no hay políticas de escritura, solo la service_role puede.
  foreach t in array array['modalidad','categoria','admite','temporada','circuito','fin_de_semana',
    'ronda','elemento','piloto','piloto_dorsal','escuderia','escuderia_titulo','corre','participa','cotiza']
  loop
    execute format('drop policy if exists "catalogo: leer" on public.%I', t);
    execute format('create policy "catalogo: leer" on public.%I for select using (true)', t);
  end loop;
end $$;

drop policy if exists "usuario: ver el mío y los de mis ligas" on public.usuario;
drop policy if exists "usuario: crear el mío" on public.usuario;
drop policy if exists "usuario: cambiar el mío" on public.usuario;
create policy "usuario: ver el mío y los de mis ligas" on public.usuario
  for select using (id = auth.uid() or public.comparte_liga(id));
create policy "usuario: crear el mío" on public.usuario
  for insert with check (id = auth.uid());
create policy "usuario: cambiar el mío" on public.usuario
  for update using (id = auth.uid()) with check (id = auth.uid());
-- Del propio usuario solo se pueden cambiar el nombre y el avatar: la fecha de
-- alta y quién lo invitó no se tocan desde el navegador.
revoke update on public.usuario from anon, authenticated;
grant update (nombre, avatar) on public.usuario to authenticated;

drop policy if exists "subscriptions: ver la mía" on public.subscriptions;
create policy "subscriptions: ver la mía" on public.subscriptions
  for select using (user_id = auth.uid());

drop policy if exists "liga: ver las mías" on public.liga;
drop policy if exists "liga: el creador la cambia" on public.liga;
drop policy if exists "liga: el creador la borra" on public.liga;
create policy "liga: ver las mías" on public.liga for select using (public.soy_miembro(codigo));
create policy "liga: el creador la cambia" on public.liga
  for update using (creador = auth.uid()) with check (creador = auth.uid());
create policy "liga: el creador la borra" on public.liga for delete using (creador = auth.uid());
revoke update on public.liga from anon, authenticated;
grant update (nombre) on public.liga to authenticated;

drop policy if exists "pertenece: ver las de mis ligas" on public.pertenece;
drop policy if exists "pertenece: salirme" on public.pertenece;
create policy "pertenece: ver las de mis ligas" on public.pertenece
  for select using (public.soy_miembro(codigo_liga));
create policy "pertenece: salirme" on public.pertenece for delete using (id_usuario = auth.uid());

-- Alineaciones: la propia, siempre. La de un compañero de liga, solo cuando
-- ese fin de semana ya ha cerrado: antes sería copiarla.
drop policy if exists "alineacion: ver" on public.alineacion;
create policy "alineacion: ver" on public.alineacion for select using (
  id_usuario = auth.uid()
  or (public.comparte_liga(id_usuario)
      and exists (select 1 from public.fin_de_semana f where f.id = id_finde and f.fecha_cierre <= now())));
drop policy if exists "lleva: ver" on public.lleva;
create policy "lleva: ver" on public.lleva for select using (
  exists (select 1 from public.alineacion a where a.id = id_alineacion));
drop policy if exists "incluye: ver" on public.incluye;
create policy "incluye: ver" on public.incluye for select using (
  exists (select 1 from public.alineacion a where a.id = id_alineacion));

-- Las funciones solo para usuarios con sesión.
revoke all on function public.crear_liga(text, text) from public, anon;
revoke all on function public.entrar_en_liga(text) from public, anon;
revoke all on function public.guardar_alineacion(date, text, text[], text[], text) from public, anon;
grant execute on function public.crear_liga(text, text) to authenticated;
grant execute on function public.entrar_en_liga(text) to authenticated;
grant execute on function public.guardar_alineacion(date, text, text[], text[], text) to authenticated;
grant select on public.alineacion_detalle to authenticated;
