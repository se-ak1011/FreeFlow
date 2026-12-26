import { Linking } from 'react-native';
import { Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Button, Card, List, Row, T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import type { Danger } from '@/lib/types';
import { hideBridgeNote } from './api';
import { linesFor, supportWords, type Helpline } from './bridge';

const call = (number: string) => { Linking.openURL(`tel:${number.replaceAll(' ', '')}`).catch(() => notify(`Your phone can’t call from here. The number is ${number}.`)); };

export function Emergency() {
  const colors = useColors();
  return (
    <Card style={{ backgroundColor: colors.dangerSoft }}>
      <T kind="heading" color={colors.danger}>In danger now</T>
      <T>Call 999. If you can’t speak, stay on the line and press 55 when you’re asked to. That works from a mobile.</T>
      <Button label="Call 999" icon="phone" onPress={() => call('999')} />
    </Card>
  );
}
export const Lines = ({ of }: { of: Helpline[] }) => (
  <List>{of.map((l) => <Row key={l.number} icon="phone" title={l.name} lines={2} detail={`${l.number}. ${l.when}.`} below={<T kind="small">{l.about}</T>} onPress={() => call(l.number)} />)}</List>
);
export const CallNote = () => <T kind="small">These calls are free. A call stays in the call history of your phone, so delete it there if someone else looks at it.</T>;

/** For the person at risk alone. */
export function SupportSheet({ bridge, dangers, partnerName, onClose }: { bridge: string; dangers: Danger[]; partnerName: string; onClose: () => void }) {
  const { act, busy } = useAction();
  return (
    <Sheet title="Just for you" onClose={onClose}>
      {supportWords(dangers).map((words) => <T key={words}>{words}</T>)}
      <Emergency />
      <Lines of={linesFor(dangers)} />
      <CallNote />
      <T kind="small">Only you can see this. {partnerName} isn’t told, and sees only that the bridge isn’t ready.</T>
      <Button label="Take this note away" kind="soft" busy={busy} onPress={async () => { if (await act(() => hideBridgeNote(bridge))) onClose(); }} />
    </Sheet>
  );
}
