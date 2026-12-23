import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { queryClient } from '@/lib/data';
import { run, supabase } from '@/lib/supabase';
import type { Invitation, Profile, Relationship } from '@/lib/types';

const SessionContext = createContext<{ session: Session | null; ready: boolean }>({ session: null, ready: false });
export const useSession = () => use(SessionContext);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ session: Session | null; ready: boolean }>({ session: null, ready: false });
  const lastUser = useRef<string | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Never let one person's cached data appear for another on the same phone.
      if (lastUser.current && lastUser.current !== session?.user.id) queryClient.clear();
      lastUser.current = session?.user.id;
      setState({ session, ready: true });
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return <SessionContext value={state}>{children}</SessionContext>;
}

async function loadCouple(userId: string) {
  const [people, relationship, invitation] = await Promise.all([
    run(supabase.from('profiles').select('id, display_name').returns<Profile[]>()),
    supabase.from('relationships').select('id, check_in_every_days, closed').maybeSingle<Relationship>(),
    supabase.from('partner_invitations').select('id, code, expires_at, accepted_at').is('accepted_at', null)
      .gt('expires_at', new Date().toISOString()).maybeSingle<Invitation>(),
  ]);
  if (relationship.error) throw relationship.error;
  if (invitation.error) throw invitation.error;
  const me = people.find((p) => p.id === userId);
  if (!me) throw new Error('Profile missing');
  return {
    me,
    partner: people.find((p) => p.id !== userId) ?? null,
    relationship: relationship.data,
    invitation: invitation.data,
  };
}

/** Loads the signed-in person, their partner and their relationship. Polls while waiting for a partner to join. */
export function useCoupleQuery() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: ['couple', userId],
    queryFn: () => loadCouple(userId!),
    enabled: Boolean(userId),
    refetchInterval: (query) => (query.state.data?.invitation ? 10_000 : false),
  });
}

/** For screens inside the signed-in area, where the couple is already loaded. */
export function useCouple() {
  const { data } = useCoupleQuery();
  if (!data) throw new Error('useCouple needs the signed-in layout');
  const { me, partner, relationship } = data;
  return {
    ...data,
    partnerName: partner?.display_name ?? 'your partner',
    nameOf: (id: string | null) =>
      id === me.id ? 'You' : partner && id === partner.id ? partner.display_name : id ? 'Former partner' : 'Anyone',
    /** Options for assigning something to one of the partners. */
    people: [{ value: null as string | null, label: 'Either of us' }, { value: me.id, label: 'Me' },
      ...(partner ? [{ value: partner.id, label: partner.display_name }] : [])],
    /** Present on every shared screen: the layouts for OUR HOME and US require it. */
    relationshipId: relationship?.id ?? '',
  };
}
