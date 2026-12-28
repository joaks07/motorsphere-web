-- ════════════════════════════════════════════════════════════════════════════
--  MOTORSPHERE · Clasificación mundial del Semáforo
--
--  Independiente de las demás migraciones (solo usa auth.users y auth.uid()).
--  Se puede volver a ejecutar.
--
--  UNA FILA POR USUARIO: su mejor marca. Entrar es voluntario: la app solo la
--  manda cuando el usuario pulsa «Publicar» y elige un alias. El alias es
--  aparte del nombre del perfil a propósito: ese nombre puede venir del
--  nombre real de Google o del principio del correo, y no debe acabar en una
--  tabla pública sin que nadie lo haya decidido.
--
--  NADIE TOCA LA TABLA DIRECTAMENTE. Se lee con ranking_semaforo() (que no
--  devuelve ids de usuario) y se escribe con registrar_semaforo(), que valida
--  la marca y limita la frecuencia. borrar_mi_marca_semaforo() la quita.
--
--  LÍMITE CONOCIDO: el tiempo lo mide el navegador. El servidor descarta lo
--  imposible (menos de 100 ms es anticipación, más de 5 s un despiste) y frena
--  el envío en bucle, pero no puede saber si alguien se inventa 150 ms.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.semaforo_marca (
  id_usuario      uuid primary key references auth.users (id) on delete cascade,
  alias           text not null check (char_length(alias) between 2 and 20),
  ms              integer not null check (ms between 100 and 5000),
  fecha           timestamptz not null default now(),
  ultimo_envio    timestamptz not null default now()
);
comment on table public.semaforo_marca is
  'Mejor reacción de cada usuario que la publicó. Solo se lee y escribe con las funciones semaforo.';
create index if not exists semaforo_marca_orden on public.semaforo_marca (ms, fecha);

alter table public.semaforo_marca enable row level security;
-- Sin políticas: con RLS activa y ninguna política, nadie lee ni escribe la
-- tabla desde la API. Además se le quitan los permisos que Supabase da por
-- defecto a las tablas nuevas.
revoke all on public.semaforo_marca from anon, authenticated;

-- ── Leer: el top y, si no está en él, la fila del que pregunta ─────────────
create or replace function public.ranking_semaforo(limite integer default 50)
returns table (puesto bigint, alias text, ms integer, fecha timestamptz, mio boolean)
language sql stable security definer set search_path = public as $$
  with todas as (
    select m.alias, m.ms, m.fecha, m.id_usuario,
           rank() over (order by m.ms, m.fecha) as puesto
    from public.semaforo_marca m
  )
  select t.puesto, t.alias, t.ms, t.fecha, (t.id_usuario = auth.uid()) as mio
  from todas t
  where t.puesto <= least(greatest(coalesce(limite, 50), 1), 100)
     or t.id_usuario = auth.uid()
  order by t.puesto;
$$;
revoke all on function public.ranking_semaforo(integer) from public;
grant execute on function public.ranking_semaforo(integer) to anon, authenticated;

-- ── Escribir: solo la propia, solo si mejora ───────────────────────────────
create or replace function public.registrar_semaforo(p_ms integer, p_alias text)
returns table (ms integer, mejora boolean)
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  limpio text := left(regexp_replace(trim(coalesce(p_alias, '')), '\s+', ' ', 'g'), 20);
  previa public.semaforo_marca%rowtype;
begin
  if yo is null then
    raise exception 'sin_sesion' using errcode = '28000';
  end if;
  if p_ms is null or p_ms < 100 or p_ms > 5000 then
    raise exception 'marca_imposible' using errcode = '22023';
  end if;
  if char_length(limpio) < 2 then
    raise exception 'alias_invalido' using errcode = '22023';
  end if;

  select * into previa from public.semaforo_marca where id_usuario = yo for update;

  if not found then
    insert into public.semaforo_marca (id_usuario, alias, ms) values (yo, limpio, p_ms);
    return query select p_ms, true;
    return;
  end if;

  -- Un envío cada 3 s: una salida de verdad tarda más (cinco luces y la
  -- espera al azar), así que esto solo frena a un script.
  if previa.ultimo_envio > now() - interval '3 seconds' then
    raise exception 'demasiado_rapido' using errcode = '53400';
  end if;

  if p_ms < previa.ms then
    update public.semaforo_marca
       set ms = p_ms, alias = limpio, fecha = now(), ultimo_envio = now()
     where id_usuario = yo;
    return query select p_ms, true;
  else
    -- No mejora: se guarda el alias (puede haberlo cambiado) y la hora del
    -- envío, pero la marca y su fecha se quedan.
    update public.semaforo_marca
       set alias = limpio, ultimo_envio = now()
     where id_usuario = yo;
    return query select previa.ms, false;
  end if;
end;
$$;
revoke all on function public.registrar_semaforo(integer, text) from public, anon;
grant execute on function public.registrar_semaforo(integer, text) to authenticated;

-- ── Salir de la clasificación ──────────────────────────────────────────────
create or replace function public.borrar_mi_marca_semaforo()
returns void language sql security definer set search_path = public as $$
  delete from public.semaforo_marca where id_usuario = auth.uid();
$$;
revoke all on function public.borrar_mi_marca_semaforo() from public, anon;
grant execute on function public.borrar_mi_marca_semaforo() to authenticated;
