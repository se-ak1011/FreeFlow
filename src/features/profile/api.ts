import { useQuery } from '@tanstack/react-query';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useCouple } from '@/features/account/session';
import { removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { AboutMe, PartnerNotes } from '@/lib/types';
import { withNotes } from './about';

/** Yours and your partner's. */
export const abouts = () => run(supabase.from('about_me').select('user_id, photo_path, birthday, bio, job, hobbies, loves, food, avoid, sizes, wishes, breaks').returns<AboutMe[]>());
/** Faces are on almost every page, so this isn't asked for again each time. A change on either phone still shows at once. */
export const useAbouts = () => useQuery({ queryKey: ['about'], queryFn: abouts, staleTime: 5 * 60_000 });
export const useAbout = (id: string | undefined) => useAbouts().data?.find((a) => a.user_id === id);

/** The two of you with your birthdays, for the calendar. */
export function useBirthdays() {
  const { me } = useCouple();
  const all = useAbouts().data ?? [];
  const them = useThem();
  return [{ id: me.id, name: 'Your', birthday: all.find((a) => a.user_id === me.id)?.birthday ?? '' }, ...(them ? [{ id: them.id, name: `${them.name}’s`, birthday: them.about.birthday }] : [])].filter((p) => p.birthday);
}

/** Your partner, or whoever you share with. Before a partner is in the app, it is who you wrote about, under the id of the space. */
export function useThem() {
  const { partner, partnerName, notes, couple, relationshipId } = useCouple();
  const id = partner?.id ?? relationshipId;
  const theirs = useAbout(partner?.id);
  if (!partner && !(couple && notes)) return null;
  return { id, name: partnerName, about: withNotes(theirs, couple ? notes : null, id) };
}
export const savePartnerNotes = (notes: PartnerNotes) => run(supabase.from('partner_notes').upsert(notes));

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
