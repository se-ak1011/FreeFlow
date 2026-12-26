-- Someone's own business can be seen by their partner too, with everything in it. Changing it stays with whose it is.

create policy "a partner sees it" on public.businesses for select to authenticated using (public.is_partner(owner_id));

-- Until now, whoever saw a business could change what is in it. The rules for `businesses` itself decide who sees it.
do $$
declare
  t text;
  sees constant text := 'exists (select 1 from public.businesses b where b.id = business_id)';
  changes constant text := 'exists (select 1 from public.businesses b where b.id = business_id and (b.owner_id is null or b.owner_id = (select auth.uid())))';
begin
  foreach t in array array['business_tasks', 'business_entries', 'business_photos', 'business_events'] loop
    execute format('drop policy "whoever can see the business" on public.%I', t);
    execute format('create policy "whoever can see the business" on public.%I for select to authenticated using (%s)', t, sees);
    execute format('create policy "whose business it is adds" on public.%I for insert to authenticated with check (%s)', t, changes);
    execute format('create policy "whose business it is changes" on public.%I for update to authenticated using (%s) with check (%s)', t, changes, changes);
    execute format('create policy "whose business it is removes" on public.%I for delete to authenticated using (%s)', t, changes);
  end loop;
end $$;

/* Whether you may change the business that a file belongs to. Its id is the folder. */
create function public.is_my_business(folder text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.businesses b where b.id::text = folder and (b.owner_id is null or b.owner_id = auth.uid()));
$$;
revoke execute on function public.is_my_business(text) from public, anon;
grant execute on function public.is_my_business(text) to authenticated;

drop policy "receipts of businesses you can see" on storage.objects;
create policy "receipts of businesses you can see" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (select 1 from public.businesses b where b.id::text = (storage.foldername(objects.name))[1]));
create policy "receipts of your businesses, add" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_my_business((storage.foldername(name))[1]));
create policy "receipts of your businesses, change" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and public.is_my_business((storage.foldername(name))[1]))
  with check (bucket_id = 'receipts' and public.is_my_business((storage.foldername(name))[1]));
create policy "receipts of your businesses, remove" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_my_business((storage.foldername(name))[1]));
