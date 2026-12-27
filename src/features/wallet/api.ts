import { useLive } from '@/lib/data';
import { run, supabase } from '@/lib/supabase';
import type { WalletCard } from '@/lib/types';

export const walletCards = () => run(supabase.from('wallet_cards').select('id, user_id, relationship_id, kind, title, expires_on, code, code_type').order('title').returns<WalletCard[]>());
export const useWallet = () => useLive(['wallet'], walletCards);

export type Loyalty = Pick<WalletCard, 'title' | 'expires_on' | 'code' | 'code_type' | 'relationship_id'> & { id?: string };
export const saveLoyalty = ({ id, ...card }: Loyalty) => run(id ? supabase.from('wallet_cards').update(card).eq('id', id) : supabase.from('wallet_cards').insert({ ...card, kind: 'loyalty' }));
export const deleteLoyalty = (id: string) => run(supabase.from('wallet_cards').delete().eq('id', id));

/** What is behind the PIN. Photos are in here too, so that they are as closed as the number. */
export interface Inside { number: string; notes: string; photos: string[] }
/** The database answers with what is wrong instead of failing, so that it can count wrong tries. */
async function ask(name: string, values: Record<string, unknown>): Promise<{ inside?: Inside }> {
  const answer = (await run(supabase.rpc(name, values))) as { error?: string; inside?: Inside };
  if (answer.error) throw Object.assign(new Error('Still locked'), { code: answer.error });
  return answer;
}
export const openCard = async (pin: string, card: string) => (await ask('open_wallet_card', { pin, card })).inside!;
export const saveCard = (pin: string, card: Pick<WalletCard, 'kind' | 'title' | 'expires_on'> & { id?: string; shared: boolean }, inside: Inside) =>
  ask('save_wallet_card', { pin, card: card.id ?? null, kind: card.kind, title: card.title, expires_on: card.expires_on, shared: card.shared, inside });
export const deleteCard = (pin: string, card: string) => ask('delete_wallet_card', { pin, card });
