-- What the household eats on which day, and what it takes. Both plan it.
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  day date not null,
  meal text not null default 'dinner' check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  title text not null check (char_length(title) between 1 and 120),
  -- One thing to buy or have in each, such as "500 g pasta".
  ingredients text[] not null default '{}' check (cardinality(ingredients) <= 40 and char_length(array_to_string(ingredients, '')) <= 4000),
  notes text not null default '' check (char_length(notes) <= 4000),
  -- For days with little energy.
  easy boolean not null default false,
  -- Whether the ingredients were put on a shopping list.
  shopped boolean not null default false,
  cook_id uuid,
  created_at timestamptz not null default now(),
  foreign key (relationship_id, cook_id) references public.relationship_members (relationship_id, user_id) on delete set null (cook_id)
);
create index on public.meals (relationship_id, day);
alter table public.meals enable row level security;
revoke all on public.meals from anon;
grant select, insert, update, delete on public.meals to authenticated;
create policy "members manage" on public.meals for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

-- When two people connect, their meals move along into the joint space too.
do $$
declare
  before text := pg_get_functiondef('public.accept_invitation(text)'::regprocedure);
  after text := replace(before, '''day_marks''', '''day_marks'', ''meals''');
begin
  if after = before then raise exception 'accept_invitation has changed'; end if;
  execute after;
end $$;

-- Pages that someone arranged get the new card once. From then on it is theirs to move or take off.
update public.personal_settings set layouts = jsonb_set(layouts, '{household}', layouts -> 'household' || '[{"id": "meals", "wide": true}]')
  where jsonb_typeof(layouts -> 'household') = 'array' and not layouts -> 'household' @> '[{"id": "meals"}]';
