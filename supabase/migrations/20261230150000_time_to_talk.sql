-- A suggestion can also be a time to talk about something hard. It is answered in the same way: yes, or another time.
alter table public.suggestions add column talk boolean not null default false;
comment on column public.suggestions.talk is 'A time for a hard conversation. The app never offers a flat no to it.';
grant insert (talk) on public.suggestions to authenticated;
