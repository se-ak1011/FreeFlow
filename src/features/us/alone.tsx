import { router } from 'expo-router';
import { useState } from 'react';
import { usePremium } from '@/components/premium';
import { Button, Card, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useReflections } from '@/features/dashboard/data';
import { FlowChat } from '@/features/flow/chat';
import { stampLabel } from '@/lib/dates';

/** What Us does for one of a couple, as long as the other isn't in the app. */
const asks = {
  words: { icon: 'message-circle', label: 'Find the words', starters: ['Help me bring something up', 'I’m hurt, and I want to say it well', 'I want to say sorry'] },
  ideas: { icon: 'coffee', label: 'Ideas for the two of you', starters: ['A date night at home', 'Something nice that takes little energy', 'A small surprise'] },
} as const;

export function AskFlow({ about, small }: { about: keyof typeof asks; small?: boolean }) {
  const { settings } = useCouple();
  const premium = usePremium().flow;
  const [open, setOpen] = useState(false);
  const { icon, label, starters } = asks[about];
  if (settings.style.flow?.off) return null;
  return (
    <>
      <Button small={small} kind={small ? 'soft' : 'solid'} icon={icon} label={label} premium={about === 'ideas' && premium} onPress={() => setOpen(true)} />
      {open ? <FlowChat path="/us" first={[...starters]} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** A check-in with yourself. It is one of the reflections in Me, so nobody else ever reads it. */
export function OwnCheckIn({ small }: { small?: boolean }) {
  const last = (useReflections().data ?? []).find((r) => r.kind === 'relationship');
  return (
    <>
      <T kind="small">{last ? `You last wrote about the two of you: ${stampLabel(last.created_at)}.` : 'How are things between you two? Write it just for yourself. It stays in Me, and only you can read it.'}</T>
      <Button small={small} kind={small ? 'soft' : 'solid'} icon="edit-3" label="Write it down" onPress={() => router.push('/me/reflections?kind=relationship', { withAnchor: true })} />
    </>
  );
}

/** At the bottom of Us. It invites, and doesn't ask for more. */
export function JoinLater() {
  const { partner } = useCouple();
  if (partner) return null;
  return (
    <Card>
      <T kind="small">Us works for you alone too. If your partner joins one day, you can also send each other suggestions, check in together and build a bridge. They never see your notes about them, or anything in Me.</T>
      <Button small kind="plain" icon="send" label="Invite them" onPress={() => router.push('/account')} />
    </Card>
  );
}
