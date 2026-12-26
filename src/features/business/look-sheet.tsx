import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Icon, T, useAccent } from '@/components/ui';

/** Something in your partner's own business: all there is to read, and nothing to change. */
export function LookSheet({ title, owner, lines, onClose, children }: { title: string; owner: string; lines: [string, string | null | undefined | false][]; onClose: () => void; children?: ReactNode }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <OnlyThey owner={owner} />
      {children}
      {lines.map(([label, text]) => (text ? <View key={label}><T kind="small">{label}</T><T>{text}</T></View> : null))}
    </Sheet>
  );
}

export function OnlyThey({ owner }: { owner: string }) {
  const accent = useAccent();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="eye" size={15} color={accent.strong} /><T kind="small" color={accent.strong}>{`Only ${owner} can change this.`}</T></View>;
}
