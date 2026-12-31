import * as ImagePicker from 'expo-image-picker';
import { useWants } from '@/features/day/api';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { newPath, removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Child, KidItem, KidJob, KidPoint, KidProgress, KidTablet, KidWish } from '@/lib/types';

export const children = () => run(supabase.from('children').select('id, name, animal, letters, age, backdrop, sounds, language').order('created_at').returns<Child[]>());
const items = () => run(supabase.from('kid_items').select('id, kind, title, path, about').order('created_at', { ascending: false }).returns<KidItem[]>());
const progress = () => run(supabase.from('kid_progress').select('id, child_id, activity, detail, score, total, created_at').gte('created_at', addDays(today(), -28))
  .order('created_at', { ascending: false }).limit(500).returns<KidProgress[]>());

export const useChildren = () => useLive(['children'], children);
export const useKidItems = () => useLive(['kid-items'], items);
export const useKidProgress = () => useLive(['kid-progress'], progress);

export const saveChild = (relationship_id: string, { id, ...values }: Omit<Child, 'id'> & { id?: string }) =>
  run(id ? supabase.from('children').update(values).eq('id', id) : supabase.from('children').insert({ ...values, relationship_id }));
export const deleteChild = (id: string) => run(supabase.from('children').delete().eq('id', id));
export const saveProgress = (relationship_id: string, values: Pick<KidProgress, 'child_id' | 'activity' | 'detail'> & { score?: number; total?: number }) =>
  run(supabase.from('kid_progress').insert({ ...values, relationship_id }));

/** As much as the storage takes for one file. */
const biggest = 50 * 1024 * 1024;

/** Lets a parent choose photos or videos from the phone. Null when they change their mind. */
export async function chooseFiles(kind: KidItem['kind']) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: kind === 'video' ? ['videos'] : ['images'], quality: 1, allowsMultipleSelection: kind === 'photo', selectionLimit: 12,
    // An iPhone makes the video smaller first.
    videoExportPreset: ImagePicker.VideoExportPreset.H264_960x540,
  });
  return result.canceled ? null : result.assets;
}

export async function addFile(relationship_id: string, me: string, kind: KidItem['kind'], asset: ImagePicker.ImagePickerAsset, title: string, /** The drawing it belongs to. */ about: string | null = null) {
  let path: string;
  if (kind === 'photo') path = await uploadPhoto('kids', me, asset);
  else {
    if ((asset.fileSize ?? 0) > biggest) throw new Error('video_too_big');
    const data = await (await fetch(asset.uri)).arrayBuffer();
    if (data.byteLength > biggest) throw new Error('video_too_big');
    const type = asset.mimeType?.startsWith('video/') ? asset.mimeType : 'video/mp4';
    path = newPath(me, type === 'video/quicktime' ? 'mov' : type === 'video/webm' ? 'webm' : 'mp4');
    await run(supabase.storage.from('kids').upload(path, data, { contentType: type }));
  }
  try {
    await run(supabase.from('kid_items').insert({ relationship_id, kind, title, path, about }));
  } catch (error) {
    await removePhotos('kids', [path]).catch(() => {});
    throw error;
  }
}
export const renameItem = (id: string, title: string) => run(supabase.from('kid_items').update({ title }).eq('id', id));
export async function removeItem({ id, path }: KidItem) {
  // The file first: without its row nobody but whoever added it could reach it.
  await removePhotos('kids', [path]);
  await run(supabase.from('kid_items').delete().eq('id', id));
}

// Points --------------------------------------------------------------------------

/** Someone may be waiting for an answer on another screen. */
const poll = 45_000;
export const jobs = () => run(supabase.from('kid_jobs').select('id, child_id, title, points, daily, picture').order('created_at').returns<KidJob[]>());
export const useKidJobs = () => useLive(['kid-jobs'], jobs, poll);
export const wishes = () => run(supabase.from('kid_wishes').select('id, child_id, title, cost, asked_at, got_at, created_at, picture').order('created_at').returns<KidWish[]>());
export const useKidWishes = () => useLive(['kid-wishes'], wishes, poll);
/** The last four weeks, and everything that still waits for a yes. */
export const useKidPoints = () => useLive(['kid-points'], () => run(supabase.from('kid_points').select('id, child_id, job_id, title, points, approved_at, created_at')
  .or(`approved_at.is.null,created_at.gte.${addDays(today(), -28)}`).order('created_at', { ascending: false }).limit(500).returns<KidPoint[]>()), poll);
export const balances = () => run(supabase.from('kid_balances').select('child_id, points').returns<{ child_id: string; points: number }[]>());
export const useKidBalances = () => useLive(['kid-balances'], balances, poll);
export const useKidTablets = () => useLive(['kid-tablets'], () => run(supabase.from('child_devices').select('user_id, child_id, created_at').order('created_at').returns<KidTablet[]>()), 10_000);

/** What a child is waiting for: a job to be checked, a price, something they have the points for, or an answer about today. */
export function useKidsWaiting() {
  const [points, wishes] = [useKidPoints().data ?? [], useKidWishes().data ?? []];
  const asked = (useWants().data ?? []).filter((w) => !w.answer && w.day === today());
  const [jobs, prices, wanted] = [points.filter((p) => !p.approved_at), wishes.filter((w) => !w.cost), wishes.filter((w) => w.asked_at && !w.got_at)];
  return { jobs, prices, wanted, asked, count: jobs.length + prices.length + wanted.length + asked.length };
}

export const saveJob = (relationship_id: string, { id, ...values }: Omit<KidJob, 'id'> & { id?: string }) =>
  run(id ? supabase.from('kid_jobs').update(values).eq('id', id) : supabase.from('kid_jobs').insert({ ...values, relationship_id }));
export const deleteJob = (id: string) => run(supabase.from('kid_jobs').delete().eq('id', id));
export const saveKidWish = (relationship_id: string, { id, ...values }: Pick<KidWish, 'child_id' | 'title'> & { id?: string; cost?: number; picture?: string | null }) =>
  run(id ? supabase.from('kid_wishes').update(values).eq('id', id) : supabase.from('kid_wishes').insert({ ...values, relationship_id }));
export const deleteKidWish = (id: string) => run(supabase.from('kid_wishes').delete().eq('id', id));
export const giveWish = (wish: string) => run(supabase.rpc('give_wish', { wish }));
export const notNow = (id: string) => run(supabase.from('kid_wishes').update({ asked_at: null }).eq('id', id));
export const approve = (id: string) => run(supabase.from('kid_points').update({ approved_at: new Date().toISOString() }).eq('id', id));
export const refuse = (id: string) => run(supabase.from('kid_points').delete().eq('id', id));

/** From the kids' space. */
export const didJob = (job: string, child: string) => run(supabase.rpc('did_job', { job, child, day_start: new Date(new Date().setHours(0, 0, 0, 0)).toISOString() }));
export const askForWish = (wish: string) => run(supabase.rpc('ask_for_wish', { wish }));

export const createTabletCode = async (child: string) => (await run(supabase.rpc('create_child_code', { child }).returns<{ code: string; expires_at: string }[]>()) as { code: string }[])[0].code;
export const disconnectTablet = (user_id: string) => run(supabase.from('child_devices').delete().eq('user_id', user_id));
