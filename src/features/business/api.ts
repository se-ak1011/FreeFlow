import { moveOn } from '@/features/home/api';
import type { ImagePickerAsset } from 'expo-image-picker';
import { show } from '@/lib/data';
import { removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Draft } from '@/features/home/api';
import type { Business, BusinessEntry, BusinessPage, BusinessPhoto, BusinessTask, HouseEvent, Stage } from '@/lib/types';

/** Every business of the two of you, with everything inside. Whose it is decides who can change it. */
export const businesses = () =>
  run(supabase.from('businesses')
    .select('id, owner_id, relationship_id, name, about, stage, tax_rate, created_by, logo_path, logo_dark, business_photos(id, business_id, path, caption, created_at), business_pages(id, business_id, part, title, body, sources, created_at), business_tasks(id, business_id, title, description, due_on, limit_from, serious, start_urgency, completed_at, event_id, event:business_events(title)), business_events(id, business_id, title, description, event_date, start_time, end_time, end_date, repeats, repeats_until, place), business_entries(id, business_id, direction, title, amount, happened_on, category, paid, tax_rate, business_share, receipt_path, needs_review)')
    .order('created_at')
    .order('created_at', { referencedTable: 'business_tasks' })
    .order('happened_on', { referencedTable: 'business_entries', ascending: false })
    .order('created_at', { referencedTable: 'business_entries', ascending: false })
    .order('created_at', { referencedTable: 'business_photos', ascending: false })
    .order('created_at', { referencedTable: 'business_pages', ascending: false })
    .returns<Business[]>());

export interface BusinessDraft { id?: string; name: string; about: string; stage: Stage; tax_rate: number; logo_dark: boolean; shared: boolean }
export async function saveBusiness({ id, shared, ...values }: BusinessDraft, me: string, relationshipId: string): Promise<string> {
  const row = { ...values, owner_id: shared ? null : me, relationship_id: shared ? relationshipId : null };
  const query = id ? supabase.from('businesses').update(row).eq('id', id) : supabase.from('businesses').insert(row);
  return (await run(query.select('id').single<{ id: string }>())).id;
}
export const updateBusiness = (id: string, values: Partial<Pick<Business, 'stage' | 'tax_rate'>>) =>
  run(supabase.from('businesses').update(values).eq('id', id));
export async function deleteBusiness(business: Business) {
  await removePhotos('receipts', filesOf([business])); // first, while we may still touch them
  await run(supabase.from('businesses').delete().eq('id', business.id));
}

export type TodoDraft = Omit<BusinessTask, 'id' | 'completed_at' | 'event_id' | 'event'> & { id?: string };
export const saveBusinessTask = async ({ id, title, description, due_on, limit_from, start_urgency, serious, business_id }: TodoDraft) => {
  const values = { title, description, due_on, limit_from, start_urgency, serious };
  const query = id ? supabase.from('business_tasks').update(values).eq('id', id) : supabase.from('business_tasks').insert({ ...values, business_id });
  return (await run(query.select('id').single<{ id: string }>())).id;
};
export const saveEventTodos = (business_id: string, event_id: string, titles: string[], limit: Pick<BusinessTask, 'due_on' | 'limit_from'>) =>
  run(supabase.from('business_tasks').insert(titles.map((title) => ({ ...limit, title, event_id, business_id }))));
/** The business is in the place of the tag, as everywhere in its calendar. */
export const saveBusinessEvent = async ({ id, tag_id, title, description, event_date, start_time, end_time, end_date, repeats, repeats_until, place }: Draft<HouseEvent>) => {
  const values = { business_id: tag_id, title, description, event_date, start_time, end_time, end_date, repeats, repeats_until, place };
  const query = id ? supabase.from('business_events').update(values).eq('id', id) : supabase.from('business_events').insert(values);
  return (await run(query.select('id').single<{ id: string }>())).id;
};
export const deleteBusinessEvent = (id: string) => run(supabase.from('business_events').delete().eq('id', id));

export const deleteBusinessTask = (id: string) => run(supabase.from('business_tasks').delete().eq('id', id));
/** On every page at once. */
export const showBusinessTaskDone = (id: string, done: boolean) => show<Business[]>(['businesses'], (all) => all.map((b) => ({
  ...b, business_tasks: b.business_tasks.map((t) => (t.id === id ? { ...t, completed_at: done ? new Date().toISOString() : null } : t)),
})));
export const setBusinessTaskDone = (id: string, done: boolean) =>
  run(supabase.from('business_tasks').update({ completed_at: done ? new Date().toISOString() : null }).eq('id', id));
export const clearBusinessTasks = (business_id: string) =>
  run(supabase.from('business_tasks').delete().eq('business_id', business_id).not('completed_at', 'is', null));

export type EntryDraft = Omit<BusinessEntry, 'id'> & { id?: string };
export const saveEntry = ({ id, ...values }: EntryDraft) =>
  run(id ? supabase.from('business_entries').update(values).eq('id', id) : supabase.from('business_entries').insert(values));
export async function deleteEntry(entry: BusinessEntry) {
  await run(supabase.from('business_entries').delete().eq('id', entry.id));
  if (entry.receipt_path) await removePhotos('receipts', [entry.receipt_path]);
}

/** Puts a logo on a business, or takes it off with null. */
export async function setLogo({ id, logo_path }: Pick<Business, 'id' | 'logo_path'>, logo: ImagePickerAsset | null) {
  const next = logo && await uploadPhoto('receipts', id, logo, 'logo');
  await run(supabase.from('businesses').update({ logo_path: next }).eq('id', id));
  if (logo_path) await removePhotos('receipts', [logo_path]).catch(() => {});
}

export async function addPhoto(business_id: string, photo: ImagePickerAsset) {
  const path = await uploadPhoto('receipts', business_id, photo);
  await run(supabase.from('business_photos').insert({ business_id, path }));
}
export type PageDraft = Omit<BusinessPage, 'id' | 'created_at'> & { id?: string };
/** A plan has each part once, so what was there is replaced. */
export const savePage = async ({ id, business_id, part, title, body, sources }: PageDraft) => {
  const values = { title, body, sources };
  const old = id ?? (part ? (await run(supabase.from('business_pages').select('id').eq('business_id', business_id).eq('part', part).maybeSingle<{ id: string }>()))?.id : undefined);
  const query = old ? supabase.from('business_pages').update(values).eq('id', old) : supabase.from('business_pages').insert({ ...values, business_id, part });
  return (await run(query.select('id').single<{ id: string }>())).id;
};
export const deletePage = (id: string) => run(supabase.from('business_pages').delete().eq('id', id));

export const describePhoto = (id: string, caption: string) => run(supabase.from('business_photos').update({ caption }).eq('id', id));
export async function deletePhoto({ id, path }: BusinessPhoto) {
  await run(supabase.from('business_photos').delete().eq('id', id));
  await removePhotos('receipts', [path]);
}

const filesOf = (some: Business[]) => some.flatMap((b) => [b.logo_path, ...b.business_photos.map((p) => p.path), ...b.business_entries.map((e) => e.receipt_path)].filter((path) => path !== null));
/** Photos aren't removed together with the rows that mention them, so clear them before leaving. */
/** `space`: of the shared ones, only those in that space. */
export async function removeBusinessFiles(which: 'private' | 'shared' | 'all', me: string, space?: string) {
  await removePhotos('receipts', filesOf((await businesses()).filter((b) => (b.owner_id ? which !== 'shared' && b.owner_id === me : which !== 'private' && (!space || b.relationship_id === space)))));
}
/** Another day for a to-do of a business, or none. */
export const moveBusinessTask = (id: string, due_on: string | null, deadline = false) => moveOn('business_tasks', id, due_on, deadline);
