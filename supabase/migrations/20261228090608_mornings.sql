-- When someone's day started, because they told Flow so in the morning. Their routine moves along with it, and Flow learns when they usually get up.
-- Nobody else can read it. Only the time the first parent got up is used for the kids' part of the routine, see below.
create table public.mornings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- The day and the time on their phone.
  day date not null,
  up time not null,
  felt text check (felt in ('good', 'tired', 'poorly')),
  primary key (user_id, day)
);
alter table public.mornings enable row level security;
revoke all on public.mornings from anon, authenticated;
grant select, insert, update, delete on public.mornings to authenticated;
create policy "own" on public.mornings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

/* When the first parent got up, so that breakfast waits for them on a child's tablet too. Not who it was. */
create function public.day_started(rel uuid, on_day date) returns time
language sql stable security definer set search_path = '' as $$
  select min(m.up) from public.mornings m join public.relationship_members r on r.user_id = m.user_id
    join public.relationships s on s.id = r.relationship_id and s.kind <> 'housemates'
  where r.relationship_id = rel and m.day = on_day and (public.is_member(rel) or public.is_child_in(rel));
$$;
revoke execute on function public.day_started(uuid, date) from public, anon;
grant execute on function public.day_started(uuid, date) to authenticated;
