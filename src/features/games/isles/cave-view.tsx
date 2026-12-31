import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { cave } from './fern';
import { hint, throughDoor, turnMirror, type Game } from './game';
import { cellsOf, shine, tall, wide } from './mirrors';
import { dusk, Lantern } from './sprites';

export function CaveView({ game, board, change }: { game: Game; board: number; change: (to: (g: Game) => Game) => void }) {
  const accent = useAccent();
  const { room, turned } = game.cave;
  const cells = cellsOf(cave[room]);
  const light = shine(cave[room], turned);
  const inner = Math.min(board, 340), side = inner / wide;
  useEffect(() => { if (light.open) success(); }, [light.open]);
  const mid = (at: number) => `${(at % wide + 0.5) * side} ${(Math.floor(at / wide) + 0.5) * side}`;
  // It goes on to the wall it hits, so that one can see where it ends.
  const beam = `M${light.path.map(mid).join('L')}`;
  return (
    <>
      <T kind="small" style={{ textAlign: 'center' }}>{`Room ${room + 1} of ${cave.length}. Turn the mirrors until the light reaches the door${cells.includes('c') ? ', and passes every crystal on its way' : ''}.`}</T>
      <View testID="cave" style={{ alignSelf: 'center', width: inner + 12, height: tall * side + 12, padding: 5, borderRadius: 24, borderWidth: 1.2, borderColor: accent.rim, backgroundColor: '#171A21' }}>
        <View style={{ width: inner, height: tall * side }}>
          <Svg pointerEvents="none" width={inner} height={tall * side} style={{ position: 'absolute' }}>
            {[...cells].map((c, i) => { const [x, y] = [i % wide * side, Math.floor(i / wide) * side]; return c === '#' ? <Path key={i} d={`M${x + side * 0.1} ${y + side * 0.84}C${x} ${y + side * 0.5} ${x + side * 0.2} ${y + side * 0.14} ${x + side * 0.5} ${y + side * 0.17} ${x + side * 0.84} ${y + side * 0.12} ${x + side} ${y + side * 0.5} ${x + side * 0.9} ${y + side * 0.84}z`} fill="#4B5162" stroke="#2A2F3B" strokeWidth={2} /> : <Rect key={i} x={x + 2} y={y + 2} width={side - 4} height={side - 4} rx={10} fill={(i % wide + Math.floor(i / wide)) % 2 ? '#1C2029' : '#1F242E'} />; })}
            {[...cells].map((c, i) => (c === '/' || c === '\\' ? <Rect key={i} x={i % wide * side + 4} y={Math.floor(i / wide) * side + 4} width={side - 8} height={side - 8} rx={12} fill="#2B303D" stroke={dusk.gold} strokeOpacity={0.55} strokeWidth={1.3} /> : null))}
            <Path d={beam} stroke="#F2D9A0" strokeWidth={13} strokeOpacity={0.18} fill="none" strokeLinejoin="round" strokeLinecap="round" /><Path d={beam} stroke="#F2D9A0" strokeWidth={4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {[...cells].map((c, i) => {
              const [x, y] = [(i % wide + 0.5) * side, (Math.floor(i / wide) + 0.5) * side], q = side * 0.25;
              if (c === 'c') { const lit = light.crystals.includes(i); return <Path key={i} d={`M${x} ${y - side * 0.34}L${x + q} ${y - q * 0.3}L${x} ${y + side * 0.34}L${x - q} ${y - q * 0.3}z`} fill={lit ? '#A8D3E8' : '#26313C'} stroke={lit ? '#EDEEF5' : '#4C7FA8'} strokeWidth={2} strokeLinejoin="round" />; }
              if (c === 'D') return <Path key={i} d={`M${x - q} ${y + side * 0.36}V${y - side * 0.08}a${q} ${q} 0 0 1 ${2 * q} 0V${y + side * 0.36}z`} fill={light.open ? '#F2D9A0' : '#5A4630'} stroke={dusk.gold} strokeWidth={2.5} />;
              const up = (c === '/') !== turned.includes(i);
              return c === '/' || c === '\\' ? <Path key={i} d={up ? `M${x - q} ${y + q}L${x + q} ${y - q}` : `M${x - q} ${y - q}L${x + q} ${y + q}`} stroke="#D7E3EE" strokeWidth={5} strokeLinecap="round" /> : null;
            })}
          </Svg>
          <Lantern size={side * 1.2} style={{ position: 'absolute', left: light.path[0] % wide * side - side * 0.1, top: Math.floor(light.path[0] / wide) * side - side * 0.1 }} />
          {[...cells].map((c, i) => (c === '/' || c === '\\' ? <Press key={i} disabled={light.open} accessibilityRole="button" accessibilityLabel={`Mirror in row ${Math.floor(i / wide) + 1}, column ${i % wide + 1}`} accessibilityValue={{ text: (c === '/') !== turned.includes(i) ? 'leans right' : 'leans left' }} onPress={() => { tick(); change((g) => turnMirror(g, i)); }} style={{ position: 'absolute', left: i % wide * side, top: Math.floor(i / wide) * side, width: side, height: side }}><View /></Press> : null))}
        </View>
      </View>
      {light.open ? <Button label={room + 1 < cave.length ? 'Through the door' : 'Open the last door'} onPress={() => change(throughDoor)} /> : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.m }}>
          <Button small kind="soft" label="Back outside" onPress={() => change((g) => ({ ...g, place: 'walk', way: 'down' }))} />
          <Press accessibilityRole="button" accessibilityLabel="A hint" onPress={() => { tick(); change(hint); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 44 }}><Icon name="help-circle" size={17} color={accent.strong} /><T color={accent.strong}>A hint</T></Press>
        </View>
      )}
    </>
  );
}
