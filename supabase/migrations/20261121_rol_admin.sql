-- ════════════════════════════════════════════════════════════════════════════
--  MOTORSPHERE · Rol de administrador
--
--  Va DESPUÉS de las migraciones del 15 y el 16. Se puede volver a ejecutar.
--
--  Un administrador tiene todo lo de una cuenta premium (ligas ilimitadas,
--  sin anuncios…) sin pasar por Stripe. En el modelo es otro subtipo de
--  USUARIO, como PREMIUM: una tabla con la misma clave.
--
--  QUIÉN NOMBRA ADMINISTRADORES: nadie desde la app. No hay ninguna política
--  de escritura: solo se puede añadir una fila desde el SQL Editor de Supabase
--  (o con la clave service_role). Así nadie puede hacerse admin a sí mismo.
--
--  Para nombrarte, en el SQL Editor, con TU correo:
--    insert into public.administrador (id_usuario)
--    select id from auth.users where email = 'tu-correo@ejemplo.com'
--    on conflict do nothing;
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.administrador (
  id_usuario uuid primary key references public.usuario (id) on delete cascade,
  desde      timestamptz not null default now()
);
comment on table public.administrador is
  'Subtipo de usuario con todos los permisos de premium. Solo se escribe desde el SQL Editor.';

alter table public.administrador enable row level security;
drop policy if exists "administrador: ver el mío" on public.administrador;
create policy "administrador: ver el mío" on public.administrador
  for select using (id_usuario = auth.uid());
revoke insert, update, delete on public.administrador from anon, authenticated;

create or replace function public.es_admin(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.administrador where id_usuario = uid);
$$;

-- Premium = suscripción activa en Stripe, o administrador.
create or replace function public.es_premium(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.es_admin(uid) or exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;

-- La app pregunta por sí misma, nunca por otro.
create or replace function public.soy_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.es_admin(auth.uid());
$$;
revoke all on function public.soy_admin() from public, anon;
grant execute on function public.soy_admin() to authenticated;
-- es_admin y es_premium aceptan cualquier uid: abiertas, servirían para
-- averiguar quién es admin o premium. Solo las llaman otras funciones del
-- servidor (crear_liga…), que se ejecutan como su dueño y no lo necesitan.
revoke all on function public.es_admin(uuid) from public, anon, authenticated;
revoke all on function public.es_premium(uuid) from public, anon, authenticated;
