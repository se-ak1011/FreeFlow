-- Some to-dos are only for their day: missed is missed. The others stay on the list until they are done, as before.
alter table public.tasks add column let_go boolean not null default false;
-- Late costs something, such as taxes or a fine. Null: nobody said, so the app goes by the words.
alter table public.tasks add column serious boolean;
alter table public.business_tasks add column serious boolean;
-- Most bills go by themselves. Some have to be paid by someone, and those are open until they say so.
alter table public.money_items
  add column by_hand boolean not null default false,
  -- Everything due up to and including this day is paid, and when the last one was.
  add column paid_until date,
  add column paid_on date;
