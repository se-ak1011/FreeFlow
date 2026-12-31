-- The kids' space teaches in English, Spanish or both, shows real photos next to its drawings, and tells the parents what was learnt.

alter table public.children add column language text not null default 'both' check (language in ('both', 'es', 'en'));
-- Which drawing a photo belongs to, such as 'motorbikes/tourer'. Null: one to look at among the photos.
alter table public.kid_items add column about text check (char_length(about) between 1 and 60);
alter table public.kid_progress drop constraint kid_progress_activity_check;
alter table public.kid_progress add constraint kid_progress_activity_check check (activity in ('coins', 'colouring', 'video', 'learn'));
