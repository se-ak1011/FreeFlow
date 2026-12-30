-- Talks with Flow to get ready for a hard conversation. Private like the others: the partner never sees them.
alter table public.flow_talks drop constraint flow_talks_kind_check;
alter table public.flow_talks add constraint flow_talks_kind_check check (kind in ('flow', 'business', 'target', 'prepare'));
