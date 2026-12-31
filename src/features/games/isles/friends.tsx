import { useState } from 'react';
import { View } from 'react-native';
import { Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { creatures, ferns, grownAt, highest, kindName, most, movesOf, nameOf, thirdAt, toNext, type Species } from './creatures';
import { feed, lead, type Game } from './game';
import { Creature, dusk, KindSign, kindColor } from './sprites';

const Share = ({ of, color, label }: { of: number; color: string; label: string }) => {
  const { colors } = useLook();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T kind="small" style={{ width: 74 }}>{label}</T><View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' }}><View style={{ width: `${Math.round(of * 100)}%`, height: 8, backgroundColor: color }} /></View></View>;
};

/** Everyone who came along, and shadows of who is still out there. */
export function Friends({ game, change, onClose }: { game: Game; change: (to: (g: Game) => Game) => void; onClose: () => void }) {
  const accent = useAccent();
  const [open, setOpen] = useState<Species | null>(game.team[0]?.species ?? null);
  const at = game.team.findIndex((f) => f.species === open), f = game.team[at];
  return (
    <Sheet title="Your friends" onClose={onClose}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        {ferns.map((species) => {
          const friend = game.team.find((x) => x.species === species);
          return (
            <Press key={species} accessibilityRole="button" accessibilityLabel={friend ? `${nameOf(friend)}, level ${friend.level}` : 'Someone you haven’t met yet'} accessibilityState={{ selected: open === species, disabled: !friend }} disabled={!friend} onPress={() => { tick(); setOpen(species); }}>
              <Cell width={92} fill={dusk.panel} line={open === species ? dusk.gold : dusk.line} shadow={friend ? kindColor[creatures[species].kind] : undefined}>
                <Creature of={species} size={54} shadow={!friend} />
                <T strong size={friend ? Math.min(13, 74 / (nameOf(friend).length * 0.56)) : 13} color={friend ? dusk.ink : dusk.muted} numberOfLines={1}>{friend ? nameOf(friend) : '?'}</T>
              </Cell>
            </Press>
          );
        })}
      </View>
      {f ? (
        <View style={{ gap: space.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T kind="heading">{nameOf(f)}</T><KindSign of={creatures[f.species].kind} color={accent.strong} /><T kind="small">{`${kindName[creatures[f.species].kind]}, level ${f.level}`}</T></View>
          <T>{creatures[f.species].about}</T>
          <Share label="Strength" of={f.hp / most(f)} color={kindColor[creatures[f.species].kind]} />
          {f.level < highest ? <Share label="You two" of={f.xp / toNext(f.level)} color={accent.fill} /> : null}
          <T kind="small">{`Knows ${movesOf(f).map((m) => m.name).join(', ')}.${f.level < thirdAt ? ` Learns something new at level ${thirdAt}.` : f.level < grownAt ? ` Grows at level ${grownAt}.` : ''}`}</T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {at > 0 ? <Button small label="Goes first" onPress={() => change((g) => lead(g, at))} /> : <T kind="small" style={{ alignSelf: 'center' }}>Goes first.</T>}
            {f.hp < most(f) && game.berries ? <Button small kind="soft" label={`Give a berry (${game.berries})`} onPress={() => change((g) => feed(g, at))} /> : null}
          </View>
        </View>
      ) : <T style={{ textAlign: 'center' }}>Six live on Fern Island. Nobody has come along yet.</T>}
      <T kind="small" style={{ textAlign: 'center' }}>Tide puts out Ember, Ember burns Moss, Moss drinks Tide.</T>
    </Sheet>
  );
}
