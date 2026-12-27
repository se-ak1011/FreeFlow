import { toSVG } from 'bwip-js/generic';
import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { T } from '@/components/ui';
import type { CodeType } from '@/lib/types';
import { drawn, isSquare } from './cards';

/** The code of a card, black on white whatever the app looks like, because that is what scanners read. */
export function Code({ code, type }: { code: string; type: CodeType }) {
  const square = isSquare(type);
  const picture = useMemo(() => {
    try { return toSVG({ bcid: drawn[type], text: code, ...(square || type === 'pdf417' ? {} : { height: 22 }) }); } catch { return null; } // it can't be drawn, but the number is still there to type in
  }, [code, type, square]);
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 24, gap: 14, alignItems: 'center' }}>
      {picture ? (
        <View accessible accessibilityRole="image" accessibilityLabel="The code to scan" style={{ width: '100%', maxWidth: square ? 240 : 420, aspectRatio: square ? 1 : 2.2 }}>
          <SvgXml xml={picture} width="100%" height="100%" />
        </View>
      ) : null}
      {code.length <= 40 ? <T selectable strong size={picture ? 17 : 26} color="#000000" style={{ textAlign: 'center', letterSpacing: 1 }}>{code}</T> : null}
    </View>
  );
}
