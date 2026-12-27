import { useCouple } from '@/features/account/session';
import { useBusinesses } from '@/features/dashboard/data';
import type { Business } from '@/lib/types';

/** Partners see each other's businesses, housemates only the ones they share. One that is only yours, only you can change. */
export const canChange = (business: Pick<Business, 'owner_id'>, me: string) => !business.owner_id || business.owner_id === me;

/** The ones you do something for: for what is waiting, urgent or coming up for you. */
export function useMyBusinesses(): Business[] {
  const { me } = useCouple();
  return (useBusinesses().data ?? []).filter((b) => canChange(b, me.id));
}

/** Whether the other one is in it too. What is in the space that only you are in, isn't. */
export function useIsShared() {
  const { kind, relationshipId } = useCouple();
  return (b: Pick<Business, 'owner_id' | 'relationship_id'>) => !b.owner_id && kind !== 'solo' && b.relationship_id === relationshipId;
}

/** Under the title: who sees this business and who can change it. */
export function useSeenBy(business: Business | undefined): string {
  const { me, partner, partnerName, couple, kind } = useCouple();
  const shared = useIsShared();
  if (!business) return kind === 'solo' ? 'Your own ideas' : 'Your ideas, alone or together';
  if (shared(business)) return `${business.name} is shared with ${partnerName}`;
  if (!couple) return `Only you can see ${business.name}`;
  if (!partner) return `${business.name} is yours`;
  return `You both see ${business.name}. ${business.owner_id === me.id ? 'Only you' : `Only ${partnerName}`} can change it`;
}

/** The name of whose business this is, if you can only look at it. */
export function useOwnerOf() {
  const { me, partnerName } = useCouple();
  const all = useBusinesses().data ?? [];
  return (business_id: string | null | undefined) => {
    const business = all.find((b) => b.id === business_id);
    return business && !canChange(business, me.id) ? partnerName : null;
  };
}
