-- The newest version of the app for each kind of phone. Added by hand once a build can be installed.
create table public.app_releases (
  -- Such as 'ios-production' or 'android-preview'.
  app text primary key,
  -- When the build was started. A phone with something older offers the update.
  made_at timestamptz not null,
  link text not null check (link ~ '^(https|itms-beta)://'),
  news text not null default '' check (char_length(news) <= 300)
);
alter table public.app_releases enable row level security;
revoke all on public.app_releases from anon, authenticated;
grant select on public.app_releases to authenticated;
create policy "everyone signed in" on public.app_releases for select to authenticated using (true);
