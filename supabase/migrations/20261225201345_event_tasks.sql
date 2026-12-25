-- What has to happen before an event: tasks that know which one they are for. They stay when the event goes.
-- Deferred, because everything of a couple moves at once when spaces join, in whatever order.
alter table public.events add unique (id, relationship_id);
alter table public.tasks
  add column event_id uuid,
  add foreign key (event_id, relationship_id) references public.events (id, relationship_id)
    on update cascade on delete set null (event_id) deferrable initially deferred;
create index on public.tasks (event_id);

-- The same for a business. When its event moves to another business, they move along.
alter table public.business_events add unique (id, business_id);
alter table public.business_tasks
  add column event_id uuid,
  add foreign key (event_id, business_id) references public.business_events (id, business_id)
    on update cascade on delete set null (event_id) deferrable initially deferred;
create index on public.business_tasks (event_id);
