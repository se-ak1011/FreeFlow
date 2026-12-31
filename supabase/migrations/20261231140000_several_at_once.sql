-- The dryer runs while someone eats: several things can go on at the same time, but each of them only once.
drop index public.one_at_a_time;
create unique index each_once on public.activities (person_id, item_id) where ended_at is null and item_id is not null;
