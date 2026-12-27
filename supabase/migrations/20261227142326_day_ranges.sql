-- Something of the routine can move between two times, such as lunch between 11 and 2. Without them it keeps close to its own time.
alter table public.routine_items
  add column earliest time,
  add column latest time,
  add constraint routine_range check ((earliest is null) = (latest is null) and (earliest is null or earliest < latest));
-- How long something takes on one day, if not as long as usual.
alter table public.day_marks add column minutes int check (minutes between 5 and 720);
