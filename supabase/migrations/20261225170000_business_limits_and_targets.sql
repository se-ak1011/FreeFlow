-- To-dos of a business get a time limit and an urgency, like the tasks at home but over weeks and months.
alter table public.business_tasks
  add column description text not null default '' check (char_length(description) <= 4000),
  add column due_on date,
  -- The day the limit was set. How far along it is decides the colour.
  add column limit_from date,
  add column start_urgency text not null default 'green' check (start_urgency in ('green', 'orange', 'red'));

-- Which page of Money a savings target is on. Savings targets took over from the wish list.
alter table public.money_pots add column horizon text not null default 'future' check (horizon in ('present', 'future', 'generations'));
