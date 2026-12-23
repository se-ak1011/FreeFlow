-- Shape and space of someone's app: {"header": "still", "corners": "soft"}. The app knows the options and the standards.
alter table public.personal_settings
  add column style jsonb not null default '{}' check (jsonb_typeof(style) = 'object' and pg_column_size(style) < 2000);
