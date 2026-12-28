import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { run, supabase } from './supabase';

export type Bucket = 'receipts' | 'backgrounds' | 'voice' | 'kids' | 'rewards' | 'people';

/** Lets someone take or choose a photo, and cut a `square` out of it. Null when they change their mind. */
export async function pickPhoto(from: 'camera' | 'library', square = false): Promise<ImagePicker.ImagePickerAsset | null> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('camera_denied');
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, ...(square && { allowsEditing: true, aspect: [1, 1] }) };
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return result.canceled ? null : result.assets[0];
}

/** A photo as text, for what is kept behind the PIN instead of among the files. Good enough to read the small print. */
export async function photoText(photo: ImagePicker.ImagePickerAsset): Promise<string> {
  const image = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > 1400) image.resize(photo.width > photo.height ? { width: 1400 } : { height: 1400 });
  const { base64 } = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  return `data:image/jpeg;base64,${base64}`;
}

/** A photo to send to Flow: large enough to read, and quick to send. It is kept nowhere. */
export async function photoForFlow(photo: ImagePicker.ImagePickerAsset, longest = 1400): Promise<string> {
  const image = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > longest) image.resize(photo.width > photo.height ? { width: longest } : { height: longest });
  const { base64 } = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return (base64 ?? '').replace(/^data:[^,]*,/, '');
}

/** Lets someone choose several photos at once. Empty when they change their mind. */
export async function pickPhotos(most = 12): Promise<ImagePicker.ImagePickerAsset[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: true, selectionLimit: most });
  return result.canceled ? [] : result.assets;
}

/** A name nobody can guess. */
export const newPath = (folder: string, ending: string) => `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}.${ending}`;

/** Stores a photo as a JPEG that is large enough to read but quick to load, in `folder`, and returns its path. A `logo` is small and may be see-through, and a `face` is only small. */
export async function uploadPhoto(bucket: Bucket, folder: string, photo: ImagePicker.ImagePickerAsset, small?: 'logo' | 'face'): Promise<string> {
  const logo = small === 'logo';
  const longest = small ? 512 : 1800;
  const image = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > longest) image.resize(photo.width > photo.height ? { width: longest } : { height: longest });
  const { uri } = await (await image.renderAsync()).saveAsync(logo ? { format: SaveFormat.PNG } : { format: SaveFormat.JPEG, compress: 0.75 });
  const path = newPath(folder, logo ? 'png' : 'jpg');
  await run(supabase.storage.from(bucket).upload(path, await (await fetch(uri)).arrayBuffer(), { contentType: logo ? 'image/png' : 'image/jpeg' }));
  return path;
}

export async function removePhotos(bucket: Bucket, paths: string[]) {
  if (paths.length) await run(supabase.storage.from(bucket).remove(paths));
}

/** Deletes a row together with its recordings. Those go first: without the row, only whoever made them could reach them. */
export async function removeWithVoice(table: string, id: string, fields = 'voice_path') {
  const { data } = await supabase.from(table).select(fields).eq('id', id).maybeSingle<Record<string, string | null>>();
  await removePhotos('voice', Object.values(data ?? {}).filter((path) => path !== null));
  await run(supabase.from(table).delete().eq('id', id));
}

/** Removes files that nothing mentions any more. Files that are still in use stay. */
export async function tidyFiles(bucket: 'voice' | 'kids', paths: string[]) {
  for (const file of new Set(paths)) {
    const { data, error } = await supabase.rpc('can_open_file', { bucket, file });
    if (!error && data === false) await supabase.storage.from(bucket).remove([file]);
  }
}

/** A photo that stays between two people: the link is short-lived, and nothing of it is kept on the phone. */
export function useSecretPhoto(path: string | null) {
  const { data } = useQuery({
    queryKey: ['photo', 'secret', path],
    queryFn: async () => (await run(supabase.storage.from('rewards').createSignedUrl(path!, 60))).signedUrl,
    enabled: Boolean(path), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  return data ? { uri: data } : null;
}

const hour = 3_600_000;
/** Image source for a private photo. The link expires, but the picture stays cached under its path. */
export function usePhoto(bucket: Bucket, path: string | null) {
  const { data } = useQuery({
    queryKey: ['photo', bucket, path],
    queryFn: async () => (await run(supabase.storage.from(bucket).createSignedUrl(path!, 7200))).signedUrl,
    enabled: Boolean(path),
    staleTime: hour,
    refetchInterval: hour,
  });
  return data && path ? { uri: data, cacheKey: path } : null;
}
