import { useQuery } from '@tanstack/react-query';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useCouple } from '@/features/account/session';
import { removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { AboutMe } from '@/lib/types';

/** Yours and your partner's. */
export const abouts = () => run(supabase.from('about_me').select('user_id, photo_path, birthday, bio, job, hobbies, loves, food, avoid, sizes, wishes, breaks').returns<AboutMe[]>());
/** Faces are on almost every page, so this isn't asked for again each time. A change on either phone still shows at once. */
export const useAbouts = () => useQuery({ queryKey: ['about'], queryFn: abouts, staleTime: 5 * 60_000 });
export const useAbout = (id: string | undefined) => useAbouts().data?.find((a) => a.user_id === id);

/** The two of you with your birthdays, for the calendar. */
export function useBirthdays() {
  const { me, partner } = useCouple();
  const all = useAbouts().data ?? [];
  return [me, partner].flatMap((p) => { const birthday = all.find((a) => a.user_id === p?.id)?.birthday; return p && birthday ? [{ id: p.id, name: p.id === me.id ? 'Your' : `${p.display_name}’s`, birthday }] : []; });
}

/** `photo`: a new one, or null to go without. Left out, it stays as it is. */
export async function saveAbout(me: { id: string; display_name: string }, name: string, about: AboutMe, photo?: ImagePickerAsset | null) {
  if (name !== me.display_name) await run(supabase.from('profiles').update({ display_name: name }).eq('id', me.id));
  const photo_path = photo === undefined ? about.photo_path : photo && await uploadPhoto('people', me.id, photo, 'face');
  await run(supabase.from('about_me').upsert({ ...about, user_id: me.id, photo_path }));
  if (about.photo_path && about.photo_path !== photo_path) await removePhotos('people', [about.photo_path]).catch(() => {});
}
/** For who deletes their account. */
export async function forgetFace(me: string) {
  await removePhotos('people', (await run(supabase.storage.from('people').list(me))).map((f) => `${me}/${f.name}`));
}
