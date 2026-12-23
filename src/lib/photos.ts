import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { run, supabase } from './supabase';

export type Bucket = 'receipts' | 'backgrounds';

/** Lets someone take or choose a photo. Null when they change their mind. */
export async function pickPhoto(from: 'camera' | 'library'): Promise<ImagePicker.ImagePickerAsset | null> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('camera_denied');
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return result.canceled ? null : result.assets[0];
}

/** Stores a photo as a JPEG that is large enough to read but quick to load, in `folder`, and returns its path. */
export async function uploadPhoto(bucket: Bucket, folder: string, photo: ImagePicker.ImagePickerAsset): Promise<string> {
  const longest = 1800;
  const image = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > longest) image.resize(photo.width > photo.height ? { width: longest } : { height: longest });
  const { uri } = await (await image.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  await run(supabase.storage.from(bucket).upload(path, await (await fetch(uri)).arrayBuffer(), { contentType: 'image/jpeg' }));
  return path;
}

export async function removePhotos(bucket: Bucket, paths: string[]) {
  if (paths.length) await run(supabase.storage.from(bucket).remove(paths));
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
