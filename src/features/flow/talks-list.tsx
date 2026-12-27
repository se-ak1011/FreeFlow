import { View } from 'react-native';
import { More } from '@/components/board';
import { useColors } from '@/components/look';
import { Button, IconButton, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { space } from '@/theme';
import type { useTalk } from './talks';

/** Going on with an earlier talk, or starting a new one. */
export function Talks({ talk: { turns, asked, others, open, startNew, remove } }: { talk: Pick<ReturnType<typeof useTalk>, 'turns' | 'asked' | 'others' | 'open' | 'startNew' | 'remove'> }) {
  const colors = useColors();
  const { act, busy } = useAction();
  return (
    <>
      {turns.length || asked ? <Button small kind="plain" icon="plus" label="New chat" onPress={startNew} /> : null}
      {others.length ? (
        <More label={`Other chats (${others.length})`}>
          <View style={{ gap: space.xs }}>
            {others.map((t) => (
              <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <View style={{ flex: 1 }}><Button small kind="soft" label={t.title} onPress={() => open(t.id)} /></View>
                <T kind="small" size={12}>{stampLabel(t.said_at)}</T>
                <IconButton name="x" label={`Delete chat: ${t.title}`} color={colors.muted} onPress={() => { if (!busy) confirm('Delete this chat?', t.title, 'Delete', () => void act(() => remove(t.id))); }} />
              </View>
            ))}
            <T kind="small">Only you can see your chats.</T>
          </View>
        </More>
      ) : null}
    </>
  );
}

/** A question that went wrong, with another go. */
export function Failed({ error, onAgain }: { error: string; onAgain: () => void }) {
  const colors = useColors();
  return <View style={{ gap: space.s }} accessibilityLiveRegion="polite"><T color={colors.danger}>{error}</T><Button small icon="refresh-cw" label="Try again" onPress={onAgain} /></View>;
}
