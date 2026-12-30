-- Nothing needs a time any more. Apps from before this keep using `starts` and `minutes`, so those stay filled in.
alter table public.routine_items
  add column any_time boolean not null default false,
  add column open_end boolean not null default false,
  -- The kids get a heads-up at a time.
  add constraint routine_any_time check (not (any_time and for_kids));
comment on column public.routine_items.any_time is 'Comes back on its days, but nobody chose when. `starts` means nothing then.';
comment on column public.routine_items.open_end is 'Nobody said how long it takes. `minutes` is only a guess then.';

-- today: someone put a to-do on this day without a time.
alter table public.day_marks drop constraint day_marks_state_check;
alter table public.day_marks add constraint day_marks_state_check check (state in ('done', 'skipped', 'today'));
