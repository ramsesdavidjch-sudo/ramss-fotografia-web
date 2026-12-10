create schema if not exists private;

create table if not exists private.api_rate_limits (
  key_hash text primary key check (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

revoke all on private.api_rate_limits from public, anon, authenticated;
grant all on private.api_rate_limits to service_role;

create or replace function public.consume_private_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  allowed boolean;
begin
  if p_key_hash is null or p_key_hash !~ '^[a-f0-9]{64}$'
     or p_limit < 1 or p_limit > 10000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into private.api_rate_limits as current_limit
    (key_hash, window_started_at, request_count, updated_at)
  values
    (p_key_hash, now(), 1, now())
  on conflict (key_hash) do update
    set request_count = case
          when current_limit.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
          else current_limit.request_count + 1
        end,
        window_started_at = case
          when current_limit.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
          else current_limit.window_started_at
        end,
        updated_at = now()
  returning request_count <= p_limit into allowed;

  return allowed;
end;
$function$;

revoke all on function public.consume_private_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_private_rate_limit(text, integer, integer) to service_role;

create index if not exists client_galleries_created_by_idx
  on public.client_galleries (created_by) where created_by is not null;
create index if not exists gallery_audit_events_actor_user_id_idx
  on public.gallery_audit_events (actor_user_id) where actor_user_id is not null;
create index if not exists gallery_payment_events_performed_by_idx
  on public.gallery_payment_events (performed_by) where performed_by is not null;
create index if not exists gallery_video_versions_uploaded_by_idx
  on public.gallery_video_versions (uploaded_by) where uploaded_by is not null;
