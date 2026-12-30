-- The fridge and the cupboard count down, and the shopping list fills itself.
alter table public.fridge_items
  -- How many there are when it is full: eggs, or the times that a bag of rice lasts. The level stays what counts. Nothing means that it is only full, half or gone.
  add column pack smallint check (pack between 1 and 50),
  -- Always wanted here, so it goes on the list by itself when it runs low.
  add column staple boolean not null default false;
-- Why it is on the list by itself: empty when it ran low, or else the meal it is for. Null is what someone wrote down.
alter table public.shopping_items add column why text check (char_length(why) <= 120);
-- What it took was taken off what there is. What is over by now was eaten before anyone counted.
alter table public.meals add column used boolean not null default false;
update public.meals set used = true where day < current_date;

-- The same as low() in src/features/fridge/kitchen.ts.
create function public.runs_low(level smallint, pack smallint) returns boolean language sql immutable set search_path = '' as $$
  select case when pack is null then level <= 25 else round(level * pack / 100.0) <= greatest(case when pack >= 3 then 1 else 0 end, round(pack * 0.2)) end
$$;

-- Puts something on the first list, unless it is on one already.
create function public.put_on_list(rel uuid, item text, reason text) returns void language plpgsql set search_path = '' as $$
declare
  list uuid;
begin
  if exists (select 1 from public.shopping_items where relationship_id = rel and purchased_at is null and lower(btrim(name)) = lower(btrim(item))) then return; end if;
  select id into list from public.shopping_lists where relationship_id = rel order by created_at limit 1;
  if list is null then insert into public.shopping_lists (relationship_id, name) values (rel, 'Shopping') returning id into list; end if;
  insert into public.shopping_items (relationship_id, list_id, name, why) values (rel, list, left(btrim(item), 200), left(reason, 120));
end $$;

-- On the list when it runs low, and off again when it turns out that there is enough.
create function public.shop_for_low() returns trigger language plpgsql set search_path = '' as $$
declare
  was boolean := tg_op <> 'INSERT' and old.staple and public.runs_low(old.level, old.pack);
  is_now boolean := tg_op <> 'DELETE' and new.staple and public.runs_low(new.level, new.pack);
begin
  if is_now and not was then
    perform public.put_on_list(new.relationship_id, new.name, '');
  elsif was and not is_now then
    delete from public.shopping_items where relationship_id = old.relationship_id and purchased_at is null and why = '' and lower(btrim(name)) = lower(btrim(old.name));
  end if;
  return null;
end $$;
create trigger shop_for_low after insert or delete or update of level, pack, staple on public.fridge_items for each row execute function public.shop_for_low();

-- What the meals took, and what the next ones need. Each meal counts once, whichever phone comes first.
-- eaten: [{"meal": id, "takes": [{"item": id, "uses": 2}]}], planned: [{"meal": id, "buy": ["Eggs"]}]
create function public.settle_kitchen(eaten jsonb, planned jsonb) returns void language plpgsql set search_path = '' as $$
declare
  m jsonb;
  t jsonb;
  done public.meals;
begin
  for m in select * from jsonb_array_elements(eaten) loop
    update public.meals set used = true where id = (m ->> 'meal')::uuid and not used returning * into done;
    if not found then continue; end if;
    for t in select * from jsonb_array_elements(m -> 'takes') loop
      update public.fridge_items set level = round(greatest(0, round(level * pack / 100.0) - greatest(1, (t ->> 'uses')::int)) * 100.0 / pack), level_before = null, changed_at = now()
        where id = (t ->> 'item')::uuid and relationship_id = done.relationship_id and pack is not null;
    end loop;
  end loop;
  for m in select * from jsonb_array_elements(planned) loop
    update public.meals set shopped = true where id = (m ->> 'meal')::uuid and not shopped returning * into done;
    if not found then continue; end if;
    perform public.put_on_list(done.relationship_id, name, done.title) from jsonb_array_elements_text(m -> 'buy') as name;
  end loop;
end $$;

revoke all on function public.runs_low(smallint, smallint), public.put_on_list(uuid, text, text), public.shop_for_low(), public.settle_kitchen(jsonb, jsonb) from public, anon;
grant execute on function public.runs_low(smallint, smallint), public.put_on_list(uuid, text, text), public.settle_kitchen(jsonb, jsonb) to authenticated;
