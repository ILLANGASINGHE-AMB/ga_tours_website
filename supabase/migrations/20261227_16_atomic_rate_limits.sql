-- =============================================================================
-- Migration 16: Atomic rate-limit counters
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Paste -> Run.
-- Safe to re-run (fully idempotent).
--
-- Before this, the app counted failed logins and request bursts with "read the count, add 1,
-- write it back". Requests sent at the same instant could all read the same count, so a burst of
-- guesses was only counted once. These functions add 1 inside a single locked database statement,
-- so every attempt is counted. The app uses them automatically once they exist, and falls back to
-- the old method until then.
-- =============================================================================

-- Failed attempt (login, 2FA, password change, feedback spam): count it and lock when over the limit.
-- Same rules as the app: lock for p_base_lock_seconds at p_max failures, p_escalated_lock_seconds at
-- 2 * p_max failures; the count starts again once the window has passed and no lock is active.
create or replace function public.rl_record_failure(
  p_key text,
  p_max integer,
  p_window_seconds integer,
  p_base_lock_seconds integer,
  p_escalated_lock_seconds integer
)
returns table (out_count integer, out_locked_until timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now    timestamptz := now();
  v_window interval    := make_interval(secs => p_window_seconds);
  v_count  integer;
  v_start  timestamptz;
  v_lock   timestamptz;
begin
  -- One statement: the row is locked while it is read and incremented.
  insert into public.rate_limits as r (key, count, window_start, locked_until, expires_at)
  values (p_key, 1, v_now, null, v_now + v_window + interval '1 minute')
  on conflict (key) do update set
    count = case
      when r.window_start + v_window < v_now and coalesce(r.locked_until, '-infinity'::timestamptz) <= v_now
        then 1
      else r.count + 1
    end,
    window_start = case
      when r.window_start + v_window < v_now and coalesce(r.locked_until, '-infinity'::timestamptz) <= v_now
        then v_now
      else r.window_start
    end,
    locked_until = case
      when r.window_start + v_window < v_now and coalesce(r.locked_until, '-infinity'::timestamptz) <= v_now
        then null
      else r.locked_until
    end
  returning r.count, r.window_start, r.locked_until into v_count, v_start, v_lock;

  if v_count >= p_max * 2 then
    v_lock := v_now + make_interval(secs => p_escalated_lock_seconds);
  elsif v_count >= p_max then
    v_lock := v_now + make_interval(secs => p_base_lock_seconds);
  end if;

  -- Same transaction as the insert above, so the row is still locked.
  update public.rate_limits
     set locked_until = v_lock,
         expires_at   = greatest(v_start + v_window, coalesce(v_lock, v_now)) + interval '1 minute'
   where key = p_key;

  return query select v_count, v_lock;
end;
$$;

-- Request burst counter used by the edge middleware (e.g. 12 login requests per 15 minutes per IP).
create or replace function public.rl_hit(
  p_key text,
  p_window_seconds integer
)
returns table (out_count integer, out_window_start timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now    timestamptz := now();
  v_window interval    := make_interval(secs => p_window_seconds);
  v_count  integer;
  v_start  timestamptz;
begin
  insert into public.rate_limits as r (key, count, window_start, locked_until, expires_at)
  values (p_key, 1, v_now, null, v_now + v_window + interval '1 minute')
  on conflict (key) do update set
    count        = case when r.window_start + v_window <= v_now then 1 else r.count + 1 end,
    window_start = case when r.window_start + v_window <= v_now then v_now else r.window_start end,
    expires_at   = case
                     when r.window_start + v_window <= v_now then v_now + v_window + interval '1 minute'
                     else r.expires_at
                   end
  returning r.count, r.window_start into v_count, v_start;

  return query select v_count, v_start;
end;
$$;

-- Server only: same lockdown as every other table and function (migration 07).
revoke all on function public.rl_record_failure(text, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.rl_record_failure(text, integer, integer, integer, integer) to service_role;

revoke all on function public.rl_hit(text, integer) from public, anon, authenticated;
grant execute on function public.rl_hit(text, integer) to service_role;

-- Let the API see the new functions right away.
notify pgrst, 'reload schema';
