-- ════════════════════════════════════════════════════════════════════════════
--  MOTORSPHERE · Ligas con mercado y saldo propio
--
--  Va DESPUÉS de las migraciones del 15, 16 y 21. Se puede volver a ejecutar.
--
--  Al crear una liga se elige cómo se juega:
--   · Clásica (como hasta ahora): cada jornada un equipo nuevo con 100 cr.
--   · Con mercado: cada miembro tiene su plantilla y su SALDO. Empieza con
--     100 cr, ficha y vende al precio del día, y si un piloto se revaloriza y
--     lo vende, gana la diferencia: puede pasar de 100 cr.
--
--  LEY DEL MERCADO. Un piloto puede tenerlo cualquiera, pero cuantos más lo
--  llevan, más caro cuesta y menos puntúa: no arriesgarse se paga dos veces.
--  Lo que cuenta es cuántos lo llevan POR ENCIMA DE LO NORMAL. Si en la liga
--  hay P equipos y en la parrilla N pilotos, lo normal es que cada piloto lo
--  lleven P·5/N (las escuderías, P·2/N). En una liga de F1 (22 pilotos)
--  coincidir es normal y castiga poco; en una de todas las categorías (cien
--  pilotos un fin de semana) coincidir es raro y castiga más.
--     exceso  = max(0, dueños − max(1, normal))
--     precio  = precio del día × (1 + 0,25 · exceso)
--     puntos  = puntos         / (1 + 0,25 · exceso)
--  Para el precio se cuentan los equipos de la ÚLTIMA jornada cerrada: es lo
--  mismo toda la semana y nadie puede abaratar ni encarecer a nadie poniéndose
--  de acuerdo. Los puntos los calcula la app (data/ligas.js) con los equipos
--  de esa misma jornada, que todos ven al cerrar.
--
--  El límite de miembros lo pone el creador y lo cambia cuando quiera.
--
--  En el modelo:
--   · LIGA gana `mercado` y `max_miembros`.
--   · CARTERA (usuario × liga): saldo y capitán. No se borra al salir: quien
--     vuelve recupera su saldo, no 100 cr nuevos.
--   · POSEE (liga × usuario × elemento): la plantilla de cada uno y lo que pagó.
--  El equipo de cada jornada lo escribe el servidor a partir de POSEE
--  (sincronizar_equipo) en cada fichaje o venta, en todos los fines de semana
--  aún abiertos.
-- ════════════════════════════════════════════════════════════════════════════

alter table public.liga add column if not exists mercado boolean not null default false;
alter table public.liga add column if not exists max_miembros smallint;
do $$ begin
  alter table public.liga add constraint max_miembros_valido check (max_miembros is null or max_miembros between 2 and 500);
exception when duplicate_object then null; end $$;

create table if not exists public.cartera (
  codigo_liga char(6) not null references public.liga (codigo) on delete cascade,
  id_usuario  uuid    not null references public.usuario (id) on delete cascade,
  saldo       numeric(8,1) not null default 100 check (saldo >= 0),
  capitan     integer references public.piloto (id_elemento) on delete set null,
  primary key (codigo_liga, id_usuario)
);

create table if not exists public.posee (
  codigo_liga   char(6) not null,
  id_usuario    uuid    not null,
  id_elemento   integer not null references public.elemento (id) on delete cascade,
  precio_compra numeric(6,1) not null check (precio_compra > 0),
  desde         timestamptz  not null default now(),
  primary key (codigo_liga, id_usuario, id_elemento),
  foreign key (codigo_liga, id_usuario) references public.cartera (codigo_liga, id_usuario) on delete cascade
);

alter table public.cartera enable row level security;
alter table public.posee enable row level security;
-- Cada uno ve su saldo y su plantilla. La de los demás se ve en sus equipos
-- de las jornadas cerradas, como en cualquier liga. Nadie escribe: solo las
-- funciones de abajo.
drop policy if exists "cartera: ver la mía" on public.cartera;
create policy "cartera: ver la mía" on public.cartera for select using (id_usuario = auth.uid());
drop policy if exists "posee: ver la mía" on public.posee;
create policy "posee: ver la mía" on public.posee for select using (id_usuario = auth.uid());

-- Borrar una liga pasa por borrar_liga(), que limpia también su modalidad.
drop policy if exists "liga: el creador la borra" on public.liga;

-- ── Auxiliares (solo para otras funciones del servidor) ─────────────────────
-- ¿Es de alguna categoría que juega la liga?
create or replace function public.admitido_en_liga(p_liga char, p_elemento integer)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.liga l join public.admite a on a.modalidad = l.modalidad
    where l.codigo = p_liga and (
      exists (select 1 from public.escuderia s where s.id_elemento = p_elemento and s.categoria = a.categoria)
      or exists (select 1 from public.compite c where c.id_piloto = p_elemento and c.categoria = a.categoria)));
$$;

-- Precio de un elemento en la liga, con la ley del mercado aplicada.
--   base:   el precio del día (el del próximo fin de semana abierto con precio;
--           si no hay, el último conocido)
--   duenos: cuántos lo llevaban en la última jornada cerrada de la liga
create or replace function public.precio_liga(p_liga char, p_elemento integer,
  out precio numeric, out base numeric, out duenos integer, out normal numeric)
language plpgsql stable security definer set search_path = public as $$
declare
  modo text; precios text; tipo text; finde_precio integer; cerrado integer;
  equipos integer; parrilla integer;
begin
  select l.modalidad, coalesce(m.precios_de, m.codigo) into modo, precios
  from public.liga l join public.modalidad m on m.codigo = l.modalidad where l.codigo = p_liga;
  select e.tipo into tipo from public.elemento e where e.id = p_elemento;

  select c.precio, c.id_finde into base, finde_precio
  from public.cotiza c join public.fin_de_semana f on f.id = c.id_finde
  where c.modalidad = precios and c.id_elemento = p_elemento
  order by (f.fecha_cierre <= now()), case when f.fecha_cierre > now() then f.fecha_cierre end, f.fecha_cierre desc
  limit 1;
  if base is null then return; end if;

  -- Última jornada cerrada con equipos en esta liga.
  select a.id_finde into cerrado from public.alineacion a join public.fin_de_semana f on f.id = a.id_finde
  where a.modalidad = modo and f.fecha_cierre <= now() order by f.fecha_cierre desc limit 1;
  duenos := 0; normal := 1;
  if cerrado is not null then
    select count(*) into equipos from public.alineacion where modalidad = modo and id_finde = cerrado;
    select count(*) into duenos from public.alineacion a
    where a.modalidad = modo and a.id_finde = cerrado and (
      exists (select 1 from public.lleva x where x.id_alineacion = a.id and x.id_piloto = p_elemento)
      or exists (select 1 from public.incluye x where x.id_alineacion = a.id and x.id_escuderia = p_elemento));
    -- Tamaño de la parrilla: los de su tipo con precio ese fin de semana en
    -- las categorías de la liga.
    if tipo = 'piloto' then
      select count(distinct c.id_elemento) into parrilla from public.cotiza c
      join public.compite cp on cp.id_piloto = c.id_elemento
      join public.admite a on a.modalidad = modo and a.categoria = cp.categoria
      where c.modalidad = precios and c.id_finde = finde_precio;
    else
      select count(distinct c.id_elemento) into parrilla from public.cotiza c
      join public.escuderia s on s.id_elemento = c.id_elemento
      join public.admite a on a.modalidad = modo and a.categoria = s.categoria
      where c.modalidad = precios and c.id_finde = finde_precio;
    end if;
    normal := equipos::numeric * (case when tipo = 'piloto' then 5 else 2 end) / greatest(parrilla, 1);
  end if;
  precio := round(base * (1 + 0.25 * greatest(0, duenos - greatest(1, normal))), 1);
end $$;

-- Reescribe el equipo de un miembro en todos los fines de semana abiertos a
-- partir de su plantilla. Sin plantilla completa (5 + 2) y capitán, no hay.
create or replace function public.sincronizar_equipo(p_liga char, p_usuario uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  modo text; pil integer[]; esc integer[]; cap integer; f record; nueva bigint;
begin
  select modalidad into modo from public.liga where codigo = p_liga;
  if modo is null then return; end if;
  delete from public.alineacion a using public.fin_de_semana fs
  where a.id_finde = fs.id and fs.fecha_cierre > now() and a.id_usuario = p_usuario and a.modalidad = modo;

  select array_agg(p.id_elemento) filter (where e.tipo = 'piloto'),
         array_agg(p.id_elemento) filter (where e.tipo = 'escuderia')
  into pil, esc
  from public.posee p join public.elemento e on e.id = p.id_elemento
  where p.codigo_liga = p_liga and p.id_usuario = p_usuario;
  select capitan into cap from public.cartera where codigo_liga = p_liga and id_usuario = p_usuario;

  if coalesce(array_length(pil, 1), 0) <> 5 or coalesce(array_length(esc, 1), 0) <> 2
     or cap is null or not (cap = any (pil)) then
    return;
  end if;
  for f in select id from public.fin_de_semana where fecha_cierre > now() loop
    insert into public.alineacion (id_usuario, id_finde, modalidad, capitan)
    values (p_usuario, f.id, modo, cap) returning id into nueva;
    insert into public.lleva (id_alineacion, id_piloto) select nueva, unnest(pil);
    insert into public.incluye (id_alineacion, id_escuderia) select nueva, unnest(esc);
  end loop;
end $$;

-- Cuando el catálogo trae fines de semana nuevos, las plantillas de las ligas
-- con mercado juegan también en ellos sin que nadie tenga que tocar nada.
create or replace function public.al_llegar_findes()
returns trigger language plpgsql security definer set search_path = public as $$
declare k record;
begin
  for k in select c.codigo_liga, c.id_usuario from public.cartera c
           join public.liga l on l.codigo = c.codigo_liga and l.mercado
           join public.pertenece p on p.codigo_liga = c.codigo_liga and p.id_usuario = c.id_usuario
  loop
    perform public.sincronizar_equipo(k.codigo_liga, k.id_usuario);
  end loop;
  return null;
end $$;
drop trigger if exists al_llegar_findes on public.fin_de_semana;
create trigger al_llegar_findes after insert on public.fin_de_semana
  for each statement execute function public.al_llegar_findes();

-- Si alguien sale de la liga, su plantilla se vende sola al precio del día
-- (no pierde lo que valía) y su equipo de las jornadas abiertas desaparece.
-- Su saldo se queda guardado en CARTERA.
create or replace function public.al_salir_de_liga()
returns trigger language plpgsql security definer set search_path = public as $$
declare valor numeric;
begin
  -- Primero se bloquea su cartera, como en vender(): así una venta a la vez
  -- no cobra dos veces el mismo piloto. Y solo se abona lo que de verdad se
  -- ha borrado.
  perform 1 from public.cartera where codigo_liga = old.codigo_liga and id_usuario = old.id_usuario for update;
  with vendidos as (
    delete from public.posee where codigo_liga = old.codigo_liga and id_usuario = old.id_usuario
    returning id_elemento, precio_compra
  )
  select coalesce(sum(coalesce((public.precio_liga(old.codigo_liga, v.id_elemento)).precio, v.precio_compra)), 0) into valor
  from vendidos v;
  update public.cartera set saldo = saldo + valor, capitan = null
  where codigo_liga = old.codigo_liga and id_usuario = old.id_usuario;
  delete from public.alineacion a using public.fin_de_semana fs, public.liga l
  where l.codigo = old.codigo_liga and l.mercado and a.modalidad = l.modalidad and a.id_usuario = old.id_usuario
    and a.id_finde = fs.id and fs.fecha_cierre > now();
  return old;
end $$;
drop trigger if exists al_salir_de_liga on public.pertenece;
create trigger al_salir_de_liga after delete on public.pertenece
  for each row execute function public.al_salir_de_liga();

-- Lo común a las operaciones de mercado: la liga tiene mercado y soy
-- miembro. Bloquea mi cartera para que dos operaciones mías no se crucen.
create or replace function public.mi_cartera(p_liga char)
returns public.cartera language plpgsql security definer set search_path = public as $$
declare mi public.cartera;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.liga where codigo = p_liga and mercado) then raise exception 'liga_sin_mercado'; end if;
  if not public.soy_miembro(p_liga) then raise exception 'no_eres_miembro'; end if;
  select * into mi from public.cartera where codigo_liga = p_liga and id_usuario = auth.uid() for update;
  if not found then raise exception 'no_eres_miembro'; end if;
  return mi;
end $$;

create or replace function public.elemento_de(p_codigo text)
returns public.elemento language plpgsql stable security definer set search_path = public as $$
declare el public.elemento;
begin
  select * into el from public.elemento where codigo = p_codigo;
  if not found then raise exception 'elemento_desconocido'; end if;
  return el;
end $$;

-- ── Operaciones de mercado ──────────────────────────────────────────────────
create or replace function public.fichar(p_liga text, p_codigo text)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  liga char(6) := upper(trim(p_liga));
  el public.elemento; mi public.cartera; coste numeric; tengo integer;
begin
  mi := public.mi_cartera(liga);
  el := public.elemento_de(p_codigo);
  if not public.admitido_en_liga(liga, el.id) then raise exception 'no_admitido'; end if;
  if exists (select 1 from public.posee where codigo_liga = liga and id_usuario = mi.id_usuario and id_elemento = el.id) then
    raise exception 'ya_es_tuyo';
  end if;
  select count(*) into tengo from public.posee p join public.elemento e on e.id = p.id_elemento
  where p.codigo_liga = liga and p.id_usuario = mi.id_usuario and e.tipo = el.tipo;
  if tengo >= (case when el.tipo = 'piloto' then 5 else 2 end) then raise exception 'plantilla_llena'; end if;
  coste := (public.precio_liga(liga, el.id)).precio;
  if coste is null then raise exception 'elemento_sin_precio'; end if;
  if mi.saldo < coste then raise exception 'saldo_insuficiente'; end if;
  update public.cartera set saldo = saldo - coste where codigo_liga = liga and id_usuario = mi.id_usuario;
  insert into public.posee (codigo_liga, id_usuario, id_elemento, precio_compra) values (liga, mi.id_usuario, el.id, coste);
  perform public.sincronizar_equipo(liga, mi.id_usuario);
  return mi.saldo - coste;
end $$;

-- Vender al precio del día en la liga: si ha subido, ganas la diferencia.
create or replace function public.vender(p_liga text, p_codigo text)
returns numeric language plpgsql security definer set search_path = public as $$
declare
  liga char(6) := upper(trim(p_liga));
  el public.elemento; mi public.cartera; mio public.posee; ingreso numeric;
begin
  mi := public.mi_cartera(liga);
  el := public.elemento_de(p_codigo);
  select * into mio from public.posee where codigo_liga = liga and id_usuario = mi.id_usuario and id_elemento = el.id;
  if not found then raise exception 'no_es_tuyo'; end if;
  ingreso := coalesce((public.precio_liga(liga, el.id)).precio, mio.precio_compra);
  delete from public.posee where codigo_liga = liga and id_usuario = mi.id_usuario and id_elemento = el.id;
  update public.cartera set saldo = saldo + ingreso,
    capitan = case when capitan = el.id then null else capitan end
  where codigo_liga = liga and id_usuario = mi.id_usuario;
  perform public.sincronizar_equipo(liga, mi.id_usuario);
  return mi.saldo + ingreso;
end $$;

create or replace function public.elegir_capitan(p_liga text, p_codigo text)
returns void language plpgsql security definer set search_path = public as $$
declare
  liga char(6) := upper(trim(p_liga));
  el public.elemento; mi public.cartera;
begin
  mi := public.mi_cartera(liga);
  el := public.elemento_de(p_codigo);
  if el.tipo <> 'piloto' or not exists (select 1 from public.posee
      where codigo_liga = liga and id_usuario = mi.id_usuario and id_elemento = el.id) then
    raise exception 'no_es_tuyo';
  end if;
  update public.cartera set capitan = el.id where codigo_liga = liga and id_usuario = mi.id_usuario;
  perform public.sincronizar_equipo(liga, mi.id_usuario);
end $$;

-- Todo lo que se puede fichar en la liga, con su precio (ley del mercado
-- incluida), cuántos lo llevaban en la última jornada y si es mío.
create or replace function public.mercado_liga(p_liga text)
returns table (codigo text, tipo text, precio numeric, base numeric, duenos integer, normal numeric,
  mio boolean, precio_compra numeric, mi_capitan boolean)
language plpgsql stable security definer set search_path = public as $$
declare liga char(6) := upper(trim(p_liga)); cap integer; precios text;
begin
  if not public.soy_miembro(liga) then raise exception 'no_eres_miembro'; end if;
  select k.capitan into cap from public.cartera k where k.codigo_liga = liga and k.id_usuario = auth.uid();
  select coalesce(m.precios_de, m.codigo) into precios
  from public.liga l join public.modalidad m on m.codigo = l.modalidad where l.codigo = liga;
  return query
  with candidatos as (
    -- Solo lo que alguna vez ha tenido precio y es de las categorías de la
    -- liga: así precio_liga() no se calcula para todo el catálogo.
    select e.* from public.elemento e
    where exists (select 1 from public.cotiza c where c.id_elemento = e.id and c.modalidad = precios)
      and public.admitido_en_liga(liga, e.id)
  )
  select e.codigo, e.tipo, pl.precio, pl.base, pl.duenos, round(pl.normal, 2),
         p.id_elemento is not null, p.precio_compra, e.id = cap
  from candidatos e
  cross join lateral public.precio_liga(liga, e.id) pl
  left join public.posee p on p.codigo_liga = liga and p.id_usuario = auth.uid() and p.id_elemento = e.id
  where pl.precio is not null;
end $$;

-- ── Crear, entrar, límite y borrar ──────────────────────────────────────────
drop function if exists public.crear_liga(text, text, text[]);
drop function if exists public.crear_liga(text, text, text[], boolean);
create or replace function public.crear_liga(p_nombre text, p_modalidad text, p_categorias text[] default null,
  p_mercado boolean default false, p_max_miembros integer default null)
returns char(6) language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  cod char(6);
  modo text := p_modalidad;
  cats text[] := p_categorias;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.es_premium(yo) and exists (select 1 from public.liga where creador = yo) then
    raise exception 'limite_ligas';
  end if;
  if p_max_miembros is not null and p_max_miembros not between 2 and 500 then raise exception 'limite_no_valido'; end if;
  loop
    cod := (select string_agg(substr(letras, 1 + floor(random() * length(letras))::int, 1), '')
            from generate_series(1, 6));
    exit when not exists (select 1 from public.liga where codigo = cod);
  end loop;

  -- Una liga con mercado siempre tiene su propia modalidad: su plantilla no
  -- se comparte con otra liga. Juega por fin de semana con los precios de la
  -- Global, sobre las categorías de F1, todas o las elegidas.
  if coalesce(p_mercado, false) and cats is null then
    cats := case when p_modalidad = 'f1' then array['f1']
                 else (select array_agg(categoria) from public.admite where modalidad = 'global') end;
  end if;

  if cats is not null then
    -- Su código no sale del de la liga: el catálogo lo lee cualquiera.
    loop
      modo := 'l_' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
      exit when not exists (select 1 from public.modalidad where codigo = modo);
    end loop;
    insert into public.modalidad (codigo, nombre, precios_de) values (modo, 'Liga personalizada', 'global');
    insert into public.admite (modalidad, categoria, peso)
    select modo, a.categoria, a.peso from public.admite a
    where a.modalidad = 'global' and a.categoria = any (cats);
    if not found then raise exception 'sin_categorias'; end if;
  elsif not exists (select 1 from public.modalidad where codigo = modo and precios_de is null) then
    raise exception 'modalidad_inexistente';
  end if;

  insert into public.liga (codigo, nombre, creador, modalidad, mercado, max_miembros)
  values (cod, trim(p_nombre), yo, modo, coalesce(p_mercado, false), p_max_miembros);
  insert into public.pertenece (id_usuario, codigo_liga) values (yo, cod);
  if coalesce(p_mercado, false) then
    insert into public.cartera (codigo_liga, id_usuario) values (cod, yo);
  end if;
  return cod;
end $$;

create or replace function public.entrar_en_liga(p_codigo text)
returns char(6) language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  cod char(6) := upper(trim(p_codigo));
  l public.liga;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  select * into l from public.liga where codigo = cod for update;
  if not found then raise exception 'liga_inexistente'; end if;
  if exists (select 1 from public.pertenece where codigo_liga = cod and id_usuario = yo) then return cod; end if;
  if l.max_miembros is not null and (select count(*) from public.pertenece where codigo_liga = cod) >= l.max_miembros then
    raise exception 'liga_llena';
  end if;
  insert into public.pertenece (id_usuario, codigo_liga) values (yo, cod);
  if l.mercado then
    -- Quien vuelve recupera su saldo de antes: on conflict no lo toca.
    insert into public.cartera (codigo_liga, id_usuario) values (cod, yo) on conflict do nothing;
  end if;
  return cod;
end $$;

-- El creador cambia el límite cuando quiera (null = sin límite), pero nunca
-- por debajo de los que ya están dentro.
create or replace function public.cambiar_limite(p_codigo text, p_max integer)
returns void language plpgsql security definer set search_path = public as $$
declare cod char(6) := upper(trim(p_codigo)); l public.liga;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into l from public.liga where codigo = cod for update;
  if not found then raise exception 'liga_inexistente'; end if;
  if l.creador <> auth.uid() then raise exception 'no_eres_creador'; end if;
  if p_max is not null and (p_max not between 2 and 500
      or p_max < (select count(*) from public.pertenece where codigo_liga = cod)) then
    raise exception 'limite_no_valido';
  end if;
  update public.liga set max_miembros = p_max where codigo = cod;
end $$;

-- Solo el creador. Se lleva la liga, sus miembros y su mercado; si tenía
-- modalidad propia, también sus alineaciones y la modalidad.
create or replace function public.borrar_liga(p_codigo text)
returns void language plpgsql security definer set search_path = public as $$
declare cod char(6) := upper(trim(p_codigo)); l public.liga;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  select * into l from public.liga where codigo = cod;
  if not found then raise exception 'liga_inexistente'; end if;
  if l.creador <> auth.uid() then raise exception 'no_eres_creador'; end if;
  delete from public.liga where codigo = cod;
  if exists (select 1 from public.modalidad where codigo = l.modalidad and precios_de is not null)
     and not exists (select 1 from public.liga where modalidad = l.modalidad) then
    delete from public.alineacion where modalidad = l.modalidad;
    delete from public.modalidad where codigo = l.modalidad;   -- admite y cotiza, en cascada
  end if;
end $$;

-- ── Guardar alineación: en las ligas con mercado no ──────────────────────────
-- Su equipo lo escribe sincronizar_equipo() a partir de la plantilla.
create or replace function public.guardar_alineacion(
  p_fecha_domingo date, p_modalidad text, p_pilotos text[], p_escuderias text[], p_capitan text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  finde public.fin_de_semana%rowtype;
  modo public.modalidad%rowtype;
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
  if now() >= finde.fecha_cierre then raise exception 'jornada_cerrada'; end if;
  select * into modo from public.modalidad where codigo = p_modalidad;
  if not found then raise exception 'modalidad_inexistente'; end if;
  if exists (select 1 from public.liga where modalidad = p_modalidad and mercado) then
    raise exception 'liga_con_mercado';
  end if;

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

  if modo.precios_de is not null and (select count(distinct c.id_piloto) from public.compite c
      join public.admite a on a.categoria = c.categoria and a.modalidad = p_modalidad
      where c.id_piloto = any (pilotos)
        and c.anio = extract(year from finde.fecha_domingo)) <> 5 then
    raise exception 'piloto_no_admitido';
  end if;

  select array_agg(e.id) into escuderias
  from public.elemento e join public.escuderia s on s.id_elemento = e.id
  join public.admite a on a.categoria = s.categoria and a.modalidad = p_modalidad
  where e.codigo = any (p_escuderias);
  if coalesce(array_length(escuderias, 1), 0) <> 2 then raise exception 'escuderia_no_admitida'; end if;

  select e.id into cap from public.elemento e where e.codigo = p_capitan;

  select count(*), coalesce(sum(precio), 0) into precios, total from public.cotiza
  where id_finde = finde.id and modalidad = coalesce(modo.precios_de, modo.codigo)
    and id_elemento = any (pilotos || escuderias);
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

-- ── Permisos ────────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  -- Auxiliares: solo el servidor.
  foreach f in array array['admitido_en_liga(character, integer)', 'precio_liga(character, integer)',
    'sincronizar_equipo(character, uuid)', 'mi_cartera(character)', 'elemento_de(text)', 'al_salir_de_liga()', 'al_llegar_findes()']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  -- Las que llama la app, solo con sesión.
  foreach f in array array['fichar(text, text)', 'vender(text, text)', 'elegir_capitan(text, text)',
    'mercado_liga(text)', 'crear_liga(text, text, text[], boolean, integer)', 'entrar_en_liga(text)',
    'cambiar_limite(text, integer)', 'borrar_liga(text)', 'guardar_alineacion(date, text, text[], text[], text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
