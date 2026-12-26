import { useCouple } from '@/features/account/session';
import { useBusinesses } from '@/features/dashboard/data';
import type { Business } from '@/lib/types';

/** Both of you see every business. One that is only yours, only you can change. */
export const canChange = (business: Pick<Business, 'owner_id'>, me: string) => !business.owner_id || business.owner_id === me;

/** The ones you do something for: for what is waiting, urgent or coming up for you. */
export function useMyBusinesses(): Business[] {
  const { me } = useCouple();
  return (useBusinesses().data ?? []).filter((b) => canChange(b, me.id));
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
