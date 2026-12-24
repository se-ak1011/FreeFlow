import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Button, List, Row, T, useAccent } from '@/components/ui';
import { useAction } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import type { Child } from '@/lib/types';
import { radius } from '@/theme';
import { createTabletCode, disconnectTablet, useKidTablets } from './api';

/** A login for a child's own tablet: a code instead of an email and password. */
export function TabletSheet({ child, onClose }: { child: Child; onClose: () => void }) {
  const accent = useAccent();
  const { act, busy } = useAction();
  const [code, setCode] = useState('');
  const tablets = (useKidTablets().data ?? []).filter((t) => t.child_id === child.id);
  // How many there were when the code was made, to see it being used.
  const [before, setBefore] = useState(0);
  const connected = Boolean(code) && tablets.length > before;
  const make = () => act(async () => { setBefore(tablets.length); setCode(await createTabletCode(child.id)); });
  return (
    <Sheet title={`A tablet for ${child.name}`} onClose={onClose}>
      {connected ? <T kind="heading">Connected.</T> : code ? (
        <>
          <T>On the tablet: install Free-Flow, tap “This is a child’s tablet” and type this code.</T>
          <View style={{ alignItems: 'center', padding: 18, borderRadius: radius.m, backgroundColor: accent.soft }}>
            <T strong size={32} selectable numberOfLines={1} adjustsFontSizeToFit accessibilityRole="text" accessibilityLabel={code.split('').join(' ')}>{`${code.slice(0, 4)} ${code.slice(4)}`}</T>
          </View>
          <T kind="small">It works once, for 15 minutes.</T>
        </>
      ) : (
        <>
          <T>{child.name} can open their space on their own tablet, without an email or password. It shows only their own points, videos, photos and games.</T>
          <Button icon="tablet" label={tablets.length ? 'Connect another tablet' : 'Connect a tablet'} busy={busy} onPress={() => void make()} />
        </>
      )}
      {tablets.length ? (
        <List>{tablets.map((t) => (
          <Row key={t.user_id} icon="tablet" title="Connected tablet" detail={`Since ${stampLabel(t.created_at)}`} right={<Button small kind="plain" label="Disconnect" onPress={() => confirm('Disconnect this tablet?', 'It goes back to the start page. Points and wishes stay.', 'Disconnect', () => void act(() => disconnectTablet(t.user_id)))} />} />
        ))}</List>
      ) : null}
    </Sheet>
  );
}
