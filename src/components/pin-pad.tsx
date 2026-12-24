import { useState } from 'react';
import { View } from 'react-native';
import { tick } from '@/lib/haptics';
import { useColors } from './look';
import { Press } from './motion';
import { Icon, T, useAccent } from './ui';

const length = 4;

/** Four digits. `onDone` answers what to say if they are not right. */
export function PinPad({ onDone }: { onDone: (pin: string) => Promise<string | null> }) {
  const colors = useColors();
  const accent = useAccent();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const press = async (key: string) => {
    tick();
    if (key === 'back') return setPin(pin.slice(0, -1));
    if (pin.length >= length) return;
    const next = pin + key;
    setPin(next);
    setMessage('');
    if (next.length < length) return;
    const wrong = await onDone(next);
    setPin('');
    setMessage(wrong ?? '');
  };
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <View accessible accessibilityLabel={`${pin.length} of ${length} digits`} style={{ flexDirection: 'row', gap: 16 }}>
        {Array.from({ length }, (_, i) => <View key={i} style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: accent.strong, backgroundColor: i < pin.length ? accent.strong : 'transparent' }} />)}
      </View>
      {message ? <T color={colors.danger} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{message}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 264, gap: 12 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'].map((key, i) => key ? (
          <Press key={key} accessibilityRole="button" accessibilityLabel={key === 'back' ? 'Delete a digit' : key} onPress={() => void press(key)}
            style={{ width: 80, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: accent.soft }}>
            {key === 'back' ? <Icon name="delete" size={22} color={accent.strong} /> : <T kind="heading" size={24} accessibilityRole="text">{key}</T>}
          </Press>
        ) : <View key={i} style={{ width: 80 }} />)}
      </View>
    </View>
  );
}
