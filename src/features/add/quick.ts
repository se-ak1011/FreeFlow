import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import type { Business } from '@/lib/types';
import { put } from './save';
import { understand } from './sort';

/** A to-do from only its name, saved at once. "Laundry friday" is for Friday, "form by friday" a deadline. The rest is there when someone opens it. */
export function useQuickTodo(business?: Business) {
  const { me, couple, relationshipId } = useCouple();
  const { act } = useAction();
  const kind = business ? 'work' as const : 'todo' as const;
  return (text: string) => {
    const now = new Date();
    const u = understand(text, { today: today(), now: now.getHours() * 60 + now.getMinutes(), aim: { kind }, chosen: kind });
    return act(() => put({ ...u, title: u.title || text }, { me: me.id, shared: relationshipId, mine: relationshipId, who: null, child: null, business, couple: Boolean(couple) }));
  };
}
