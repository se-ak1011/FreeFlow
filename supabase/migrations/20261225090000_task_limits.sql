-- A time limit makes a task more urgent by itself. The app works out the colour of each day from these.
alter table public.tasks
  -- How urgent it was made to begin with. It only goes up from there.
  add column start_urgency text not null default 'green' check (start_urgency in ('green', 'orange', 'red')),
  -- The day the limit was set, which tells a limit of 3 or 7 days from a date.
  add column limit_from date;
