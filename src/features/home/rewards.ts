import type { ImagePickerAsset } from 'expo-image-picker';
import { useCouple } from '@/features/account/session';
import { useLive } from '@/lib/data';
import { removePhotos, uploadPhoto } from '@/lib/photos';
import { run, supabase } from '@/lib/supabase';
import type { Reward } from '@/lib/types';

const fields = 'id, task_id, made_by, words, photo_path, won_by, won_at, task:tasks(title)';
/** Ones you hid, and ones you earned. The database tells nobody about any others. */
const rewards = () => run(supabase.from('task_rewards').select(fields).order('created_at', { ascending: false }).limit(200).returns<Reward[]>());
export const useRewards = (pollMs?: number) => useLive(['rewards'], rewards, pollMs, Boolean(useCouple().relationship));

/** What someone gets for a to-do they just finished. */
export const earned = (task_id: string, me: string) =>
  run(supabase.from('task_rewards').select(fields).eq('task_id', task_id).eq('won_by', me).limit(1).maybeSingle<Reward>());

/** What is being hidden: the photo that is there already, or a new one. */
export interface RewardDraft { words: string; path: string | null; photo: ImagePickerAsset | null }

export async function saveReward(relationship_id: string, task_id: string, me: string, old: Reward | null, { words, path, photo }: RewardDraft) {
  if (!old && !words.trim() && !photo) return;
  const photo_path = photo ? await uploadPhoto('rewards', me, photo) : path;
  const values = { words: words.trim(), photo_path };
  if (!values.words && !photo_path) await run(supabase.from('task_rewards').delete().eq('id', old!.id));
  else if (old) await run(supabase.from('task_rewards').update(values).eq('id', old.id));
  else await run(supabase.from('task_rewards').insert({ ...values, task_id, relationship_id }));
  if (old?.photo_path && old.photo_path !== photo_path) await tidyRewards().catch(() => {});
}
export async function deleteReward(id: string) {
  await run(supabase.from('task_rewards').delete().eq('id', id));
  await tidyRewards();
}

async function files() {
  const me = (await supabase.auth.getSession()).data.session?.user.id;
  return me ? (await run(supabase.storage.from('rewards').list(me, { limit: 1000 }))).map((f) => `${me}/${f.name}`) : [];
}
/** Removes photos of your own that no surprise mentions any more, also when the other person deleted the to-do. */
export async function tidyRewards() {
  const all = await files();
  if (!all.length) return;
  const used = (await run(supabase.from('task_rewards').select('photo_path').not('photo_path', 'is', null).returns<{ photo_path: string }[]>())).map((r) => r.photo_path);
  await removePhotos('rewards', all.filter((f) => !used.includes(f)));
}
/** For who leaves: nothing private stays behind. */
export async function forgetRewards() {
  await removePhotos('rewards', await files());
  const me = (await supabase.auth.getSession()).data.session?.user.id;
  if (me) await run(supabase.from('task_rewards').delete().eq('made_by', me));
}
