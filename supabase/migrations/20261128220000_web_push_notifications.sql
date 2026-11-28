-- Web Push subscriptions and delivery deduplication for the existing reminder function.
-- Run as the table owner (Supabase SQL Editor: RESET ROLE in the same execution).
reset role;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  created_at timestamptz not null default now(),
  constraint push_subscriptions_endpoint_https
    check (endpoint like 'https://%')
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions(user_id);

create table if not exists public.lembretes_push_enviados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  tipo_evento public.tipo_evento not null,
  evento_id uuid not null,
  janela public.janela_lembrete not null,
  data_hora_evento timestamptz not null,
  enviado_em timestamptz not null default now(),
  unique (
    subscription_id,
    tipo_evento,
    evento_id,
    janela,
    data_hora_evento
  )
);

alter table public.push_subscriptions enable row level security;
alter table public.lembretes_push_enviados enable row level security;

revoke all on table public.push_subscriptions from public, anon, authenticated;
revoke all on table public.lembretes_push_enviados from public, anon, authenticated;
grant all on table public.push_subscriptions to service_role;
grant all on table public.lembretes_push_enviados to service_role;

create or replace function public.registrar_inscricao_push(
  p_endpoint text,
  p_p256dh text,
  p_auth_secret text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_host text;
  v_subscription_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sessão indisponível.' using errcode = '42501';
  end if;

  if length(p_endpoint) > 2048 or p_endpoint not like 'https://%' then
    raise exception 'Endpoint push inválido.' using errcode = '22023';
  end if;

  v_host := lower(split_part(split_part(p_endpoint, '://', 2), '/', 1));
  if v_host not in (
    'fcm.googleapis.com',
    'fcmregistrations.googleapis.com',
    'updates.push.services.mozilla.com',
    'push.services.mozilla.com',
    'web.push.apple.com'
  ) then
    raise exception 'Provedor push não reconhecido.' using errcode = '22023';
  end if;

  if p_p256dh !~ '^[A-Za-z0-9_-]+$'
    or p_auth_secret !~ '^[A-Za-z0-9_-]+$'
  then
    raise exception 'Chaves da inscrição push inválidas.' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (
    user_id,
    endpoint,
    p256dh,
    auth_secret,
    created_at
  ) values (
    v_user_id,
    p_endpoint,
    p_p256dh,
    p_auth_secret,
    now()
  )
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth_secret = excluded.auth_secret,
        created_at = now()
  returning id into v_subscription_id;

  return v_subscription_id;
end;
$$;

create or replace function public.remover_inscricao_push(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'Sessão indisponível.' using errcode = '42501';
  end if;

  delete from public.push_subscriptions
  where endpoint = p_endpoint
    and user_id = v_user_id;
end;
$$;

revoke all on function public.registrar_inscricao_push(text, text, text)
  from public, anon;
revoke all on function public.remover_inscricao_push(text)
  from public, anon;
grant execute on function public.registrar_inscricao_push(text, text, text)
  to authenticated;
grant execute on function public.remover_inscricao_push(text)
  to authenticated;
