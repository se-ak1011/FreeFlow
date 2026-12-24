-- Jobs that earn the kids points, what they are saving up for, and a login for a child's own tablet.

-- A tablet of a child signs in as itself: an account without an email of anyone, which can only reach that child's space.
create table public.child_devices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  child_id uuid not null,
  relationship_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.child_devices (child_id);
create table public.child_codes (
  code text primary key,
  child_id uuid not null,
  relationship_id uuid not null,
  expires_at timestamptz not null default now() + interval '15 minutes',
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.child_codes (child_id);

create function public.is_child(child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.child_devices where child_id = child and user_id = auth.uid());
$$;
/* Whether this is a tablet of one of the children there. */
create function public.is_child_in(relationship uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.child_devices where relationship_id = relationship and user_id = auth.uid());
$$;

-- What a child can do to earn points. Without a child it is for all of them.
create table public.kid_jobs (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  child_id uuid,
  title text not null check (char_length(title) between 1 and 80),
  points int not null check (points between 1 and 1000),
  -- Every day again, or done after one time.
  daily boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.kid_jobs (relationship_id);

-- What a child is saving up for. A child asks for it, and a parent says how many points it costs.
create table public.kid_wishes (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  child_id uuid not null,
  title text not null check (char_length(title) between 1 and 80),
  cost int check (cost between 1 and 100000),
  -- The child has enough points and would like it now.
  asked_at timestamptz,
  got_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.kid_wishes (child_id);

-- Every job a child did. It counts once a parent has said yes.
create table public.kid_points (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  child_id uuid not null,
  job_id uuid references public.kid_jobs (id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  points int not null check (points between 1 and 1000),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (child_id, relationship_id) references public.children (id, relationship_id) on update cascade on delete cascade
);
create index on public.kid_points (child_id, created_at desc);
create index on public.kid_points (job_id);

do $$
declare t text;
begin
  foreach t in array array['kid_jobs', 'kid_wishes', 'kid_points'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "members manage" on public.%I for all to authenticated
      using (public.is_member(relationship_id)) with check (public.is_member(relationship_id))', t);
  end loop;
end $$;
alter table public.child_devices enable row level security;
alter table public.child_codes enable row level security; -- no policies: only through the functions below
revoke all on public.child_devices, public.child_codes from anon, authenticated;
grant select, delete on public.child_devices to authenticated;
create policy "parents see and disconnect" on public.child_devices for all to authenticated using (public.is_member(relationship_id));
create policy "the tablet sees itself" on public.child_devices for select to authenticated using (user_id = (select auth.uid()));

-- What a child's own tablet can reach, and nothing else. It can ask, but not give itself points or prices.
create policy "own profile" on public.children for select to authenticated using (public.is_child(id));
create policy "videos and photos" on public.kid_items for select to authenticated using (public.is_child_in(relationship_id));
create policy "own progress" on public.kid_progress for insert to authenticated with check (public.is_child(child_id));
create policy "own jobs" on public.kid_jobs for select to authenticated using (public.is_child(child_id) or (child_id is null and public.is_child_in(relationship_id)));
create policy "own wishes" on public.kid_wishes for select to authenticated using (public.is_child(child_id));
create policy "wish for something" on public.kid_wishes for insert to authenticated with check (public.is_child(child_id) and cost is null and asked_at is null and got_at is null);
create policy "own points" on public.kid_points for select to authenticated using (public.is_child(child_id));

-- Seeing a photo or video is enough to remove it for a parent, but not for a child's tablet.
create function public.is_child_tablet() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.child_devices where user_id = auth.uid());
$$;
revoke execute on function public.is_child_tablet() from public, anon;
grant execute on function public.is_child_tablet() to authenticated;
alter policy "add files of your own" on storage.objects
  with check (bucket_id in ('voice', 'kids') and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_child_tablet()));
alter policy "remove files of rows you can see" on storage.objects
  using (bucket_id in ('voice', 'kids') and not (select public.is_child_tablet())
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_open_file(bucket_id, name)));

create view public.kid_balances with (security_invoker = true) as
  select c.id as child_id,
    coalesce((select sum(points) from public.kid_points p where p.child_id = c.id and p.approved_at is not null), 0)::int
    - coalesce((select sum(cost) from public.kid_wishes w where w.child_id = c.id and w.got_at is not null), 0)::int as points
  from public.children c;
revoke all on public.kid_balances from anon, authenticated;
grant select on public.kid_balances to authenticated;

-- From the kids' space: "I did it". The points come from the job, whoever asks, and once a day at most. `day_start` is midnight where they are.
create function public.did_job(job uuid, child uuid, day_start timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  j public.kid_jobs;
begin
  -- One at a time, so two quick taps count once.
  select * into j from public.kid_jobs where id = job for update;
  if j.id is null or not exists (select 1 from public.children where id = child and relationship_id = j.relationship_id)
     or (j.child_id is not null and j.child_id <> child) or not (public.is_child(child) or public.is_member(j.relationship_id)) then
    raise exception 'not_allowed';
  end if;
  if exists (select 1 from public.kid_points where job_id = job and child_id = child
             and (not j.daily or created_at >= greatest(day_start, now() - interval '24 hours'))) then return; end if;
  insert into public.kid_points (relationship_id, child_id, job_id, title, points) values (j.relationship_id, child, job, j.title, j.points);
end;
$$;

-- "I'd like it now", when there are enough points.
create function public.ask_for_wish(wish uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  w public.kid_wishes;
begin
  select * into w from public.kid_wishes where id = wish and got_at is null and cost is not null;
  if w.id is null or not (public.is_child(w.child_id) or public.is_member(w.relationship_id)) then raise exception 'not_allowed'; end if;
  if (select points from public.kid_balances where child_id = w.child_id) >= w.cost then
    update public.kid_wishes set asked_at = coalesce(asked_at, now()) where id = wish;
  end if;
end;
$$;

-- A parent hands it over: the points are used up. Never more than there are.
create function public.give_wish(wish uuid) returns void
language plpgsql set search_path = '' as $$
declare
  w public.kid_wishes;
begin
  -- Two parents handing out two things at the same time take turns.
  perform 1 from public.children where id = (select child_id from public.kid_wishes where id = wish) for update;
  select * into w from public.kid_wishes where id = wish and got_at is null and cost is not null for update;
  if w.id is null then return; end if;
  if (select points from public.kid_balances where child_id = w.child_id) < w.cost then raise exception 'not_enough_points'; end if;
  update public.kid_wishes set got_at = now() where id = wish;
end;
$$;

-- Connecting a tablet: a parent makes a code, and the child-login function turns it into an account.
create function public.create_child_code(child uuid) returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  rel uuid := (select relationship_id from public.children where id = child);
  new_code text := '';
  i int;
begin
  if rel is null or not public.is_member(rel) then raise exception 'not_allowed'; end if;
  delete from public.child_codes c where c.child_id = child or c.expires_at < now();
  -- Bytes 6 and 8 of a random uuid are partly fixed.
  foreach i in array array[0, 1, 2, 3, 4, 5, 9, 10] loop
    new_code := new_code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  return query insert into public.child_codes as c (code, child_id, relationship_id) values (new_code, child, rel) returning c.code, c.expires_at;
end;
$$;
create function public.check_child_code(given text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.child_codes where code = given and expires_at > now());
$$;
create function public.claim_child_code(given text, device uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  c public.child_codes;
begin
  delete from public.child_codes where code = given and expires_at > now() returning * into c;
  if c.code is null then return false; end if;
  insert into public.child_devices (user_id, child_id, relationship_id) values (device, c.child_id, c.relationship_id);
  return true;
end;
$$;

-- Without its child a tablet has nothing left to open, so its account goes too.
create function public.remove_child_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = old.user_id;
  return null;
end;
$$;
create trigger gone after delete on public.child_devices for each row execute function public.remove_child_account();

-- A tablet can't start a couple of its own, join one, or use Flow.
create function public.no_children() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.child_devices where user_id = new.user_id) then raise exception 'not_allowed'; end if;
  return new;
end;
$$;
create trigger no_children before insert or update on public.relationship_members for each row execute function public.no_children();
create trigger no_children before insert on public.ai_requests for each row execute function public.no_children();

revoke execute on function public.is_child(uuid), public.is_child_in(uuid), public.did_job(uuid, uuid, timestamptz), public.ask_for_wish(uuid), public.give_wish(uuid),
  public.create_child_code(uuid), public.check_child_code(text), public.claim_child_code(text, uuid), public.remove_child_account(), public.no_children() from public, anon, authenticated;
grant execute on function public.is_child(uuid), public.is_child_in(uuid), public.did_job(uuid, uuid, timestamptz), public.ask_for_wish(uuid), public.give_wish(uuid),
  public.create_child_code(uuid) to authenticated;
grant execute on function public.check_child_code(text), public.claim_child_code(text, uuid) to service_role;

-- As before. Wishes, points and what is there for the kids now move along into the joint space too.
create or replace function public.accept_invitation(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.partner_invitations;
  rel public.relationships;
  mine uuid;
  returning_member boolean;
  t text;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  select * into invite from public.partner_invitations
    where code = upper(regexp_replace(invite_code, '[^A-Za-z0-9]', '', 'g'))
    for update;
  if invite.id is null or invite.accepted_at is not null or invite.expires_at < now() then
    raise exception 'invalid_invitation';
  end if;
  if invite.created_by = me then raise exception 'own_invitation'; end if;

  select * into rel from public.relationships where id = invite.relationship_id for update;
  if (select count(*) from public.relationship_members where relationship_id = rel.id and left_at is null) <> 1 then
    raise exception 'invalid_invitation';
  end if;
  returning_member := exists (
    select 1 from public.relationship_members where relationship_id = rel.id and user_id = me);
  if rel.closed and not returning_member then raise exception 'relationship_closed'; end if;

  select relationship_id into mine from public.relationship_members
    where user_id = me and left_at is null;
  if mine is not null then
    if exists (select 1 from public.relationship_members where relationship_id = mine and user_id <> me)
       or (select closed from public.relationships where id = mine) then
      raise exception 'already_connected';
    end if;
    -- I had only been preparing a space on my own: bring its contents along.
    delete from public.relationship_members where relationship_id = mine and user_id = me;
  end if;

  insert into public.relationship_members (relationship_id, user_id) values (rel.id, me)
    on conflict (relationship_id, user_id) do update set left_at = null, joined_at = now();

  if mine is not null then
    foreach t in array array['tasks', 'shopping_lists', 'event_tags', 'events', 'household_notes',
                             'goals', 'conversations', 'check_ins', 'interpretations', 'quick_notes',
                             'money_items', 'money_pots', 'money_steps', 'wishes', 'businesses',
                             'children', 'kid_items', 'kid_jobs', 'kid_wishes'] loop
      execute format('update public.%I set relationship_id = $1 where relationship_id = $2', t) using rel.id, mine;
    end loop;
    delete from public.relationships where id = mine;
  end if;

  update public.partner_invitations set accepted_by = me, accepted_at = now() where id = invite.id;
  return rel.id;
end;
$$;
