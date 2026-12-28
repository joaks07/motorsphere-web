-- ════════════════════════════════════════════════════════════════════════════
--  MOTORSPHERE · Ligas con las categorías que elija su creador
--
--  Va DESPUÉS de 20261115_modelo_fantasy.sql. Se puede volver a ejecutar.
--
--  Hasta ahora una liga jugaba una de dos modalidades fijas: F1 o Global (todo
--  lo que corre). Ahora su creador puede elegir las categorías, por ejemplo
--  DTM y GT World Challenge. En el modelo eso es una MODALIDAD más, con sus
--  filas en ADMITE: no hace falta ninguna tabla nueva para la liga.
--
--   · modalidad.precios_de: una modalidad personalizada no tiene precios
--     propios; usa los de la Global, que ya están calculados por categoría.
--     Las modalidades fijas lo tienen a null.
--   · COMPITE (piloto N:M temporada): en qué temporadas corre cada piloto.
--     Hace falta para comprobar que los cinco pilotos son de categorías que
--     la liga admite. Con los precios no basta: un piloto que corre en el WEC
--     tiene precio en la Global aunque la liga sea de DTM.
-- ════════════════════════════════════════════════════════════════════════════

alter table public.modalidad add column if not exists
  precios_de text references public.modalidad (codigo);
comment on column public.modalidad.precios_de is
  'Modalidad de la que toma los precios. Null = tiene los suyos (F1, Global).';

create table if not exists public.compite (
  id_piloto integer  not null references public.piloto (id_elemento) on delete cascade,
  categoria text     not null,
  anio      smallint not null,
  primary key (id_piloto, categoria, anio),
  foreign key (categoria, anio) references public.temporada (categoria, anio) on delete cascade
);
create index if not exists compite_temporada on public.compite (categoria, anio);

alter table public.compite enable row level security;
drop policy if exists "catalogo: leer" on public.compite;
create policy "catalogo: leer" on public.compite for select using (true);

-- ── Crear liga: fija o con categorías elegidas ──────────────────────────────
drop function if exists public.crear_liga(text, text);
create or replace function public.crear_liga(p_nombre text, p_modalidad text, p_categorias text[] default null)
returns char(6) language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  cod char(6);
  modo text := p_modalidad;
begin
  if yo is null then raise exception 'sin_sesion'; end if;
  if not public.es_premium(yo) and exists (select 1 from public.liga where creador = yo) then
    raise exception 'limite_ligas';
  end if;
  loop
    cod := (select string_agg(substr(letras, 1 + floor(random() * length(letras))::int, 1), '')
            from generate_series(1, 6));
    exit when not exists (select 1 from public.liga where codigo = cod);
  end loop;

  if p_categorias is not null then
    -- Una modalidad para esta liga. Solo categorías que la Global admite:
    -- son las que tienen precio cada fin de semana.
    -- El catálogo lo lee cualquiera, así que su código NO puede salir del de
    -- la liga: con él, cualquiera podría entrar. Va aparte y al azar.
    loop
      modo := 'l_' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
      exit when not exists (select 1 from public.modalidad where codigo = modo);
    end loop;
    insert into public.modalidad (codigo, nombre, precios_de) values (modo, 'Liga personalizada', 'global');
    insert into public.admite (modalidad, categoria, peso)
    select modo, a.categoria, a.peso from public.admite a
    where a.modalidad = 'global' and a.categoria = any (p_categorias);
    if not found then raise exception 'sin_categorias'; end if;
  elsif not exists (select 1 from public.modalidad where codigo = modo and precios_de is null) then
    -- Las personalizadas son de su liga: otra liga no puede reutilizarlas.
    raise exception 'modalidad_inexistente';
  end if;

  insert into public.liga (codigo, nombre, creador, modalidad) values (cod, trim(p_nombre), yo, modo);
  insert into public.pertenece (id_usuario, codigo_liga) values (yo, cod);
  return cod;
end $$;

-- ── Guardar alineación: precios heredados y pilotos de categorías admitidas ─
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
  -- Con la hora del servidor: el reloj del móvil no cuenta.
  if now() >= finde.fecha_cierre then raise exception 'jornada_cerrada'; end if;
  select * into modo from public.modalidad where codigo = p_modalidad;
  if not found then raise exception 'modalidad_inexistente'; end if;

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

  -- En una liga personalizada, cada piloto ha de ser de alguna categoría que
  -- admite, esa temporada: sus precios son los de la Global, que tiene a
  -- todos. En F1 y en la Global ya lo garantizan sus propios precios.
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

  -- Presupuesto, con los precios propios o con los de la modalidad de la que
  -- los hereda. Sin precio no hay alineación (falla cerrado).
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

revoke all on function public.crear_liga(text, text, text[]) from public, anon;
grant execute on function public.crear_liga(text, text, text[]) to authenticated;
revoke all on function public.guardar_alineacion(date, text, text[], text[], text) from public, anon;
grant execute on function public.guardar_alineacion(date, text, text[], text[], text) to authenticated;
