-- A PIN for the locked notes with a code from an email, for who doesn't remember their password.
-- Typing that code is a new sign-in, and the token says how and when that was.
create function public.set_locked_pin_by_email(pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return jsonb_build_object('error', 'not_authenticated'); end if;
  if pin !~ '^[0-9]{4}$' then raise exception 'invalid_pin'; end if;
  if not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]' end) a
    where a ->> 'method' = 'otp' and to_timestamp((a ->> 'timestamp')::bigint) > now() - interval '10 minutes'
  ) then return jsonb_build_object('error', 'code_needed'); end if;
  insert into public.locked_tries (user_id, what, pin_hash) values (auth.uid(), 'pin', extensions.crypt(pin, extensions.gen_salt('bf', 10)))
    on conflict (user_id, what) do update set pin_hash = excluded.pin_hash, wrong = 0, blocked_until = null;
  return jsonb_build_object('notes', public.unsealed_notes());
end;
$$;
revoke execute on function public.set_locked_pin_by_email(text) from public, anon;
grant execute on function public.set_locked_pin_by_email(text) to authenticated;
