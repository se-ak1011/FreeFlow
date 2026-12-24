import * as ImagePicker from 'expo-image-picker';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';
import { newPath, removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Child, KidItem, KidProgress } from '@/lib/types';

const children = () => run(supabase.from('children').select('id, name, animal').order('created_at').returns<Child[]>());
const items = () => run(supabase.from('kid_items').select('id, kind, title, path').order('created_at', { ascending: false }).returns<KidItem[]>());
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

export async function addFile(relationship_id: string, me: string, kind: KidItem['kind'], asset: ImagePicker.ImagePickerAsset, title: string) {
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
    await run(supabase.from('kid_items').insert({ relationship_id, kind, title, path }));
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
