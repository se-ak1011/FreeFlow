-- Something of the routine can come back once a month as well, such as cleaning the oven on the 1st. In a shorter month that is its last day.
-- Apps from before this go by `days`, so those stay filled in.
alter table public.routine_items add column month_day int check (month_day between 1 and 31);
comment on column public.routine_items.month_day is 'Comes back on this day of the month. `days` means nothing then.';
