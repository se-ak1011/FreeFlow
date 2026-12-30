import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Press } from './motion';
import { Cell } from './organic';
import { Lock } from './premium';
import { Icon, T, useAccent, type IconName } from './ui';
import { tick } from '@/lib/haptics';

export interface CellButton { key?: string; label: string; /** For screen readers, if the label says too little on its own. */ name?: string; icon?: IconName; /** Instead of the icon. */ draw?: ReactNode; premium?: boolean; busy?: boolean; onPress: () => void }

/** What someone does most in a place, as cells of the honeycomb: every other one a little lower. */
export function Cells({ of }: { of: CellButton[] }) {
  const accent = useAccent();
  const width = of.length === 4 ? 76 : of.length > 3 ? 82 : 96;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: accent.cell.shadow ? 9 : 5 }}>
      {of.map((b, i) => (
        <Press key={b.key ?? b.label} accessibilityRole="button" accessibilityLabel={b.name ?? b.label} accessibilityState={{ disabled: b.busy, busy: b.busy }} disabled={b.busy} onPress={() => { tick(); b.onPress(); }} style={[i % 2 === 1 && { marginTop: 20 }, b.busy && { opacity: 0.5 }]}>
          <Cell width={width} fill={accent.cell.fill} line={accent.cell.line} shadow={accent.cell.shadow}>
            <View style={{ height: 32, justifyContent: 'center' }}>{b.draw ?? (b.icon ? <Icon name={b.icon} size={24} color={accent.cell.mark} /> : null)}</View>
            <T strong size={Math.min(13.5, (width - 14) / (b.label.length * 0.56))} color={accent.cell.word} numberOfLines={1} allowFontScaling={false}>{b.label}</T>
            {b.premium ? <View pointerEvents="none" style={{ position: 'absolute', top: 6 }}><Lock size={9} color={accent.cell.word} /></View> : null}
          </Cell>
        </Press>
      ))}
    </View>
  );
}
