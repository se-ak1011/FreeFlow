import { View } from 'react-native';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { T, useAccent } from '@/components/ui';
import { tick } from '@/lib/haptics';
import type { Symbol } from './symbols';

/** For parents: which picture a child sees. Tapping it again takes it off. */
export function SymbolPicker({ label, options, value, onChange }: { label: string; options: Symbol[]; value: string | null; onChange: (id: string | null) => void }) {
  const colors = useColors();
  const accent = useAccent();
  return (
    <View style={{ gap: 8 }}>
      <T kind="label">{label}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = o.id === value;
          return (
            <Press key={o.id} accessibilityRole="radio" accessibilityLabel={`Picture: ${o.label}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(on ? null : o.id); }}
              style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 3 : 1, borderColor: on ? accent.strong : colors.line, backgroundColor: on ? accent.soft : colors.surface }}>
              <T size={26} aria-hidden style={{ lineHeight: 34 }}>{o.face}</T>
            </Press>
          );
        })}
      </View>
    </View>
  );
}
