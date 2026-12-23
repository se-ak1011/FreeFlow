-- US: relationship management.

-- One profile per person. The partner can read it; only its owner can write it.
create table public.communication_profiles (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  communication_style text not null default '' check (char_length(communication_style) <= 2000),
  personality text not null default '' check (char_length(personality) <= 2000),
  emotional_needs text not null default '' check (char_length(emotional_needs) <= 2000),
  conflict_responses text not null default '' check (char_length(conflict_responses) <= 2000),
  communication_difficulties text not null default '' check (char_length(communication_difficulties) <= 2000),
  common_misunderstandings text not null default '' check (char_length(common_misunderstandings) <= 2000),
  sensitivities text not null default '' check (char_length(sensitivities) <= 2000),
  receiving_difficult_info text not null default '' check (char_length(receiving_difficult_info) <= 2000),
  stress_reactions text not null default '' check (char_length(stress_reactions) <= 2000),
  expressing_frustration text not null default '' check (char_length(expressing_frustration) <= 2000),
  conflict_resolution text not null default '' check (char_length(conflict_resolution) <= 2000),
  updated_at timestamptz not null default now()
);
create trigger touch before update on public.communication_profiles for each row execute function public.touch_updated_at();

-- Written only by the interpret Edge Function. Private to the author until shared.
create table public.interpretations (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid references public.relationships (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  direction text not null check (direction in ('outgoing', 'incoming')),
  message text not null,
  context text not null default '',
  result jsonb not null,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.interpretations (author_id, created_at desc);
create index on public.interpretations (relationship_id);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 12),
  completed_at timestamptz,
  -- Written only by the conversation Edge Function.
  summary jsonb,
  summarised_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.conversations (relationship_id, created_at desc);

create table public.conversation_responses (
  conversation_id uuid not null,
  relationship_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answers jsonb not null default '[]' check (jsonb_typeof(answers) = 'array'),
  submitted_at timestamptz,
  primary key (conversation_id, user_id),
  foreign key (conversation_id, relationship_id)
    references public.conversations (id, relationship_id) on update cascade on delete cascade
);

create table public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  relationship_id uuid not null,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, relationship_id)
    references public.conversations (id, relationship_id) on update cascade on delete cascade
);
create index on public.conversation_messages (conversation_id, created_at);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.check_ins (relationship_id, created_at desc);

create table public.check_in_responses (
  check_in_id uuid not null,
  relationship_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  feeling int check (feeling between 1 and 5),
  heard int check (heard between 1 and 5),
  supported int check (supported between 1 and 5),
  difficulties text not null default '' check (char_length(difficulties) <= 4000),
  appreciation text not null default '' check (char_length(appreciation) <= 4000),
  improve text not null default '' check (char_length(improve) <= 4000),
  commitments text not null default '' check (char_length(commitments) <= 4000),
  submitted_at timestamptz,
  primary key (check_in_id, user_id),
  foreign key (check_in_id, relationship_id)
    references public.check_ins (id, relationship_id) on update cascade on delete cascade,
  check (submitted_at is null or (feeling is not null and heard is not null and supported is not null))
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references public.relationships (id) on delete cascade,
  kind text not null check (kind in ('goal', 'agreement')),
  category text not null default 'other' check (category in ('communication', 'household', 'time_together', 'conflict', 'other')),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  target_on date,
  status text not null default 'active' check (status in ('active', 'completed')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, relationship_id)
);
create index on public.goals (relationship_id, status);
create trigger touch before update on public.goals for each row execute function public.touch_updated_at();

create table public.goal_commitments (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  relationship_id uuid not null,
  assigned_to uuid,
  body text not null check (char_length(body) between 1 and 500),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (goal_id, relationship_id)
    references public.goals (id, relationship_id) on update cascade on delete cascade,
  foreign key (relationship_id, assigned_to)
    references public.relationship_members (relationship_id, user_id) on delete set null (assigned_to)
);
create index on public.goal_commitments (goal_id);

create table public.goal_reviews (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  relationship_id uuid not null,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  rating text not null check (rating in ('struggling', 'mixed', 'on_track')),
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (goal_id, relationship_id)
    references public.goals (id, relationship_id) on update cascade on delete cascade
);
create index on public.goal_reviews (goal_id, created_at desc);

-- Reveal-together helpers -----------------------------------------------------
-- Individual answers stay hidden until both people have submitted, so neither
-- partner's answers can shape the other's.

create function public.i_submitted_conversation(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_responses
    where conversation_id = target and user_id = auth.uid() and submitted_at is not null);
$$;

create function public.i_submitted_check_in(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.check_in_responses
    where check_in_id = target and user_id = auth.uid() and submitted_at is not null);
$$;

-- Says who has submitted, never what they wrote.
create function public.submission_status()
returns table (activity_id uuid, user_id uuid, submitted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.conversation_id, r.user_id, r.submitted_at from public.conversation_responses r
    where r.submitted_at is not null and public.is_member(r.relationship_id)
  union all
  select r.check_in_id, r.user_id, r.submitted_at from public.check_in_responses r
    where r.submitted_at is not null and public.is_member(r.relationship_id);
$$;

create function public.partner_submitted(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.submission_status() s
    where s.activity_id = target and s.user_id <> auth.uid());
$$;

-- Access ----------------------------------------------------------------------

alter table public.communication_profiles enable row level security;
alter table public.interpretations enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_responses enable row level security;
alter table public.conversation_messages enable row level security;
alter table public.check_ins enable row level security;
alter table public.check_in_responses enable row level security;
alter table public.goals enable row level security;
alter table public.goal_commitments enable row level security;
alter table public.goal_reviews enable row level security;

grant select, insert, update on public.communication_profiles to authenticated;
create policy "read self and partner" on public.communication_profiles for select to authenticated
  using (user_id = (select auth.uid()) or public.is_partner(user_id));
create policy "create own" on public.communication_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own" on public.communication_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete, update (shared) on public.interpretations to authenticated;
create policy "author, or members once shared" on public.interpretations for select to authenticated
  using (author_id = (select auth.uid()) or (shared and public.is_member(relationship_id)));
create policy "author shares" on public.interpretations for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "author deletes" on public.interpretations for delete to authenticated
  using (author_id = (select auth.uid()));

grant select, delete, insert (relationship_id, title, questions), update (completed_at) on public.conversations to authenticated;
create policy "members read" on public.conversations for select to authenticated using (public.is_member(relationship_id));
create policy "members start" on public.conversations for insert to authenticated with check (public.is_member(relationship_id));
create policy "members complete" on public.conversations for update to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));
create policy "creator discards before partner answers" on public.conversations for delete to authenticated
  using (created_by = (select auth.uid()) and public.is_member(relationship_id) and not public.partner_submitted(id));

grant select, insert, update on public.conversation_responses to authenticated;
create policy "own, or both once both submitted" on public.conversation_responses for select to authenticated
  using (user_id = (select auth.uid())
    or (submitted_at is not null and public.is_member(relationship_id) and public.i_submitted_conversation(conversation_id)));
create policy "create own" on public.conversation_responses for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(relationship_id));
create policy "edit own until submitted" on public.conversation_responses for update to authenticated
  using (user_id = (select auth.uid()) and submitted_at is null)
  with check (user_id = (select auth.uid()) and public.is_member(relationship_id));

grant select, delete, insert (conversation_id, relationship_id, body) on public.conversation_messages to authenticated;
create policy "members read" on public.conversation_messages for select to authenticated using (public.is_member(relationship_id));
create policy "members write" on public.conversation_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_member(relationship_id));
create policy "author deletes" on public.conversation_messages for delete to authenticated using (author_id = (select auth.uid()));

grant select, delete, insert (relationship_id) on public.check_ins to authenticated;
create policy "members read" on public.check_ins for select to authenticated using (public.is_member(relationship_id));
create policy "members start" on public.check_ins for insert to authenticated with check (public.is_member(relationship_id));
create policy "creator discards before partner answers" on public.check_ins for delete to authenticated
  using (created_by = (select auth.uid()) and public.is_member(relationship_id) and not public.partner_submitted(id));

grant select, insert, update on public.check_in_responses to authenticated;
create policy "own, or both once both submitted" on public.check_in_responses for select to authenticated
  using (user_id = (select auth.uid())
    or (submitted_at is not null and public.is_member(relationship_id) and public.i_submitted_check_in(check_in_id)));
create policy "create own" on public.check_in_responses for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(relationship_id));
create policy "edit own until submitted" on public.check_in_responses for update to authenticated
  using (user_id = (select auth.uid()) and submitted_at is null)
  with check (user_id = (select auth.uid()) and public.is_member(relationship_id));

grant select, insert, update, delete on public.goals, public.goal_commitments to authenticated;
create policy "members manage" on public.goals for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));
create policy "members manage" on public.goal_commitments for all to authenticated
  using (public.is_member(relationship_id)) with check (public.is_member(relationship_id));

grant select, insert (goal_id, relationship_id, rating, note) on public.goal_reviews to authenticated;
create policy "members read" on public.goal_reviews for select to authenticated using (public.is_member(relationship_id));
create policy "members review as themselves" on public.goal_reviews for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_member(relationship_id));

grant execute on function public.i_submitted_conversation(uuid), public.i_submitted_check_in(uuid),
  public.submission_status(), public.partner_submitted(uuid) to authenticated;
