import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { queryClient } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { run, supabase } from '@/lib/supabase';
import type { Invitation, PartnerNotes, PersonalSettings, Profile, Relationship, SpaceKind } from '@/lib/types';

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

const defaultSettings: PersonalSettings = { palette: 'purple', lettering: 'handwritten', work_lettering: 'clean', style: {}, backgrounds: {}, layouts: {}, money: true, business: false, energy: false };

/** The account was deleted, or a parent disconnected this child's tablet. */
export const accountGone = 'account_gone';

async function loadCouple(userId: string) {
  const [people, spaces, invitation, settings, tablet, notes] = await Promise.all([
    run(supabase.from('profiles').select('id, display_name').returns<Profile[]>()),
    run(supabase.from('relationships').select('id, kind, check_in_every_days, closed, balance, balance_on').returns<Relationship[]>()),
    supabase.from('partner_invitations').select('id, code, expires_at, accepted_at').is('accepted_at', null)
      .gt('expires_at', new Date().toISOString()).maybeSingle<Invitation>(),
    supabase.from('personal_settings').select('palette, lettering, work_lettering, style, backgrounds, layouts, money, business, energy').maybeSingle<PersonalSettings>(),
    supabase.from('child_devices').select('child_id, relationship_id').eq('user_id', userId).maybeSingle<{ child_id: string; relationship_id: string }>(),
    supabase.from('partner_notes').select('name, birthday, bio, job, hobbies, loves, food, avoid, sizes, wishes').maybeSingle<PartnerNotes>(),
  ]);
  if (invitation.error) throw invitation.error;
  if (settings.error) throw settings.error;
  if (tablet.error) throw tablet.error;
  if (notes.error) throw notes.error;
  const me = people.find((p) => p.id === userId);
  if (!me) throw new Error(accountGone);
  return {
    me,
    partner: people.find((p) => p.id !== userId) ?? null,
    /** The space someone shares, or their own if there is no other. */
    relationship: spaces.find((s) => s.kind !== 'solo') ?? spaces[0] ?? null,
    /** The space that is only theirs, which someone alone has, and someone with a housemate too. */
    own: spaces.find((s) => s.kind === 'solo') ?? null,
    /** What someone wrote about their partner, for themselves alone. */
    notes: notes.data,
    invitation: invitation.data,
    settings: settings.data ?? defaultSettings,
    /** Set when this is a child's own tablet, which has no pages but that child's. */
    tablet: tablet.data,
  };
}

/** Loads the signed-in person, their partner and their relationship. Polls while waiting for a partner to join. */
export function useCoupleQuery() {
  const { session } = useSession();
  const userId = session?.user.id;
  const isTablet = session?.user.email?.endsWith('@child.invalid');
  return useQuery({
    queryKey: ['couple', userId],
    queryFn: () => loadCouple(userId!),
    enabled: Boolean(userId),
    refetchInterval: (query) => (query.state.data?.invitation ? 5_000 : isTablet ? 60_000 : false),
  });
}

const waiting = { couple: 'Shared once your partner joins', housemates: 'Shared once your friend joins', solo: 'me' } as const;

/** Who a to-do is for when nobody else needs to know about it. */
export const onlyMe = 'only';
const takersOf = (me: Profile, partner: Profile | null, couple: boolean) => (!partner ? [] : [
  { value: null as string | null, label: 'Either of us' }, ...(couple ? [{ value: onlyMe, label: 'Only me' }] : []),
  { value: me.id, label: couple ? `Me, ${partner.display_name} sees it` : 'Me' }, { value: partner.id, label: partner.display_name },
]);
/** What that comes down to. */
export const takenBy = (who: string | null, me: string) => (who === onlyMe ? { assigned_to: me, private_to: me } : { assigned_to: who, private_to: null });
export const takerOf = (task: { assigned_to: string | null; private_to?: string | null }) => (task.private_to ? onlyMe : task.assigned_to);

/** For screens inside the signed-in area, where the couple is already loaded. Also for someone alone, and for two friends. */
export function useCouple() {
  const { data } = useCoupleQuery();
  if (!data) throw new Error('useCouple needs the signed-in layout');
  const { me, partner, relationship } = data;
  const kind: SpaceKind = relationship?.kind ?? 'couple';
  return {
    ...data,
    kind,
    /** Whether what is for partners belongs here: the bridge, suggestions, check-ins, profiles, surprises. */
    couple: kind === 'couple',
    partnerName: partner?.display_name || (kind === 'couple' && data.notes?.name) || (kind === 'housemates' ? 'your friend' : 'your partner'),
    nameOf: (id: string | null) =>
      id === me.id ? 'You' : partner && id === partner.id ? partner.display_name : id ? (kind === 'couple' ? 'Former partner' : 'Someone who left') : 'Anyone',
    /** Options for assigning something to one of the two. Empty as long as there is nobody else. */
    people: !partner ? [] : [{ value: null as string | null, label: 'Either of us' }, { value: me.id, label: 'Me' },
      { value: partner.id, label: partner.display_name }],
    /** The same for a to-do, which someone in a couple can also keep to themselves. */
    takers: takersOf(me, partner, kind === 'couple'),
    /** To choose who sees something: only me, or both. Empty for someone alone, and for one of a couple until the other joins. */
    sharing: kind === 'solo' || (kind === 'couple' && !partner) ? [] : [{ value: false, label: 'Only me' }, { value: true, label: partner ? `${partner.display_name} and me` : 'My friend and me' }],
    /** Present on every shared screen: their layouts require it. */
    relationshipId: relationship?.id ?? '',
    /** Where someone's own things are in between what they share. */
    mixed: partner && kind === 'housemates' ? `Shared with ${partner.display_name}, apart from what’s only yours` : null,
    /** Who sees what is here, in words. */
    audience: partner ? `Shared with ${partner.display_name}` : waiting[kind],
    /** What to say before something is deleted. */
    forGood: partner ? 'It will be removed for both of you.' : 'This can’t be undone.',
  };
}

/** The same for what housemates keep to themselves, such as money, plans and kids. For anybody else that is what they share. */
export function useMine(): ReturnType<typeof useCouple> {
  const all = useCouple();
  if (all.kind !== 'housemates' || !all.own) return all;
  return { ...all, partner: null, people: [], takers: [], sharing: [], couple: false, relationship: all.own, relationshipId: all.own.id, audience: waiting.solo, forGood: 'This can’t be undone.' };
}

let changes = 0;
/** Changes how the app looks for this person: at once here, then saved for next time. Goes back if saving fails. */
export function useSettings() {
  const { me, settings } = useCouple();
  const client = useQueryClient();
  const change = async (values: Partial<PersonalSettings>) => {
    const show = (next: PersonalSettings) =>
      client.setQueryData<Awaited<ReturnType<typeof loadCouple>>>(['couple', me.id], (couple) => couple && { ...couple, settings: next });
    const next = { ...settings, ...values };
    const mine = ++changes;
    await client.cancelQueries({ queryKey: ['couple', me.id] });
    show(next);
    try {
      await run(supabase.from('personal_settings').upsert({ user_id: me.id, ...next }));
      // What was loaded again while it was being saved may still be the old.
      if (mine === changes) {
        await client.cancelQueries({ queryKey: ['couple', me.id] });
        show(next);
      }
      return true;
    } catch (error) {
      show(settings);
      notify(errorMessage(error));
      return false;
    }
  };
  return { settings, change };
}
