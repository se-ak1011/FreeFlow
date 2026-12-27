-- What each call to Claude used, to work out what the app costs. Nothing here says whose it was or what it was about.
create table public.ai_costs (
  id bigint generated always as identity primary key,
  -- Only the day, so that it can't be laid next to what someone did at that moment.
  day date not null default current_date,
  feature text not null,
  model text not null,
  input_tokens int not null,
  output_tokens int not null,
  cache_read_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  searches int not null default 0
);
alter table public.ai_costs enable row level security; -- no policies: service role only
revoke all on public.ai_costs from anon, authenticated;
grant select, insert on public.ai_costs to service_role;

-- In dollars, at the prices of December 2026 for a million tokens, and a cent for a search. Empty for a model whose price isn't here.
create view public.ai_cost_report with (security_invoker = true) as
  select day, feature, model, count(*) as calls,
    round(sum(input_tokens * p.input + output_tokens * p.output + cache_read_tokens * p.cache_read + cache_write_tokens * p.cache_write) / 1000000 + sum(searches) * 0.01, 4) as dollars
  from public.ai_costs left join (values ('claude-opus-5-6', 4.0, 20.0, 0.2, 5.0)) as p (name, input, output, cache_read, cache_write) on p.name = model
  group by day, feature, model;
revoke all on public.ai_cost_report from anon, authenticated;
grant select on public.ai_cost_report to service_role;
