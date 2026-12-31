import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import { Press } from '@/components/motion';
import { T } from '@/components/ui';
import { tick } from '@/lib/haptics';
import type { Age } from './ages';
import { coinName, findRound, goodGlyphs, shopRound, shops, spoken, spokenEs, type Coin } from './coins';
import { Pic } from './glyph';
import { faint, Honeycomb, Pill, useRoom } from './honeycomb';
import { useKid } from './kid';
import { Speaker, Word } from './letters';
import { CoinPicture } from './parts';
import { Dots, Finished, Middle, useRounds, useThen, yes, type GameProps } from './rounds';
import { useSay } from './sound';
import { w } from './words';

const coinScale = 3;

export function FindCoin({ onDone, onAgain, onStop }: GameProps) {
  const { width, height } = useRoom();
  const game = useRounds(onDone);
  const [{ coin, options }, setRound] = useState(() => findRound());
  const [missed, setMissed] = useState<Coin[]>([]);
  const { say, tell } = useSay();
  const ask = w(`Find the ${spoken(coin)} coin`, `Busca la moneda de ${spokenEs(coin)}`);
  const read = useEffectEvent(() => say(ask));
  useEffect(() => { if (!game.finished) read(); }, [ask.en, game.finished]);
  useThen(game.right, () => { game.next(); setMissed([]); setRound(findRound(coin)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const choose = (choice: Coin) => {
    if (game.right) return;
    if (choice === coin) { game.win(); return tell(yes); }
    game.slip();
    setMissed([...missed, choice]);
    tell(w(`That is ${spoken(choice)}`, `Esa es de ${spokenEs(choice)}`));
  };
  return (
    <Middle>
      <Dots round={game.round} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Speaker words={ask} /><Word words={w(`Find ${coinName(coin)}`, `Busca ${coinName(coin)}`)} size={29} header /></View>
      <Honeycomb width={width} height={Math.max(260, height - 190)} least={150} most={260}
        items={options.map((c) => ({ id: String(c), label: coinName(c), colour: 3, draw: (s) => <CoinPicture coin={c} scale={s / 48} />, on: game.right && c === coin, faded: missed.includes(c), disabled: missed.includes(c), onPress: () => choose(c) }))} />
    </Middle>
  );
}

export function Shop({ onDone, onAgain, onStop, age }: GameProps & { age: Age }) {
  const { colours } = useKid();
  const { say, tell } = useSay();
  // Said on screen, for when it isn't said out loud.
  const [over, setOver] = useState(false);
  const game = useRounds(onDone);
  const [good, setGood] = useState(() => shopRound(undefined, age));
  const [paid, setPaid] = useState<number[]>([]);
  const sum = paid.reduce((n, c) => n + c, 0);
  const ask = w(`Buy ${good.name}. It costs ${spoken(good.price)}`, `Compra ${good.es}. Cuesta ${spokenEs(good.price)}`);
  const read = useEffectEvent(() => say(ask));
  useEffect(() => { if (!game.finished) read(); }, [ask.en, game.finished]);
  useThen(game.right, () => { game.next(); setPaid([]); setGood(shopRound(good, age)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const pay = (coin: number) => {
    if (game.right) return;
    const next = sum + coin;
    tick();
    if (next > good.price) {
      game.slip();
      setOver(true);
      return tell(w(`That is too much. You need ${spoken(good.price - sum)} more`, `Es demasiado. Te faltan ${spokenEs(good.price - sum)}`));
    }
    setOver(false);
    setPaid([...paid, coin]);
    if (next === good.price) { game.win(); tell(w('Yes! Thank you!', '¡Sí! ¡Gracias!')); } else say(w(spoken(next), spokenEs(next)));
  };
  return (
    <Middle>
      <Dots round={game.round} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <Pic name={goodGlyphs[good.name]} size={84} color={colours.c[1]} />
        <T strong size={36} color={colours.ink}>{coinName(good.price)}</T>
        <Speaker words={ask} />
      </View>
      <View accessible accessibilityLabel={`Paid ${coinName(sum)} of ${coinName(good.price)}`} style={{ alignSelf: 'center', width: '100%', maxWidth: 620, minHeight: 130, borderRadius: 28, backgroundColor: game.right ? colours.yes : colours.cell, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>{paid.map((coin, i) => <CoinPicture key={i} coin={coin} scale={coinScale} />)}</View>
        <T strong size={22} color={colours.ink}>{coinName(sum)}</T>
        {over ? <View accessibilityRole="alert"><Word words={w('Too much. Try a smaller coin.', 'Es demasiado. Prueba con una más pequeña.')} size={17} align="center" /></View> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {shops[age].purse.map((coin) => (
          <Press key={coin} accessibilityRole="button" accessibilityLabel={`Pay ${coinName(coin)}`} onPress={() => pay(coin)} style={{ width: 102, height: 102, borderRadius: 51, backgroundColor: colours.cell, borderWidth: 1.5, borderColor: faint(colours.c[3], 0.7), alignItems: 'center', justifyContent: 'center' }}>
            <CoinPicture coin={coin} scale={coinScale} />
          </Press>
        ))}
      </View>
      {paid.length && !game.right ? <Pill words={w('Take one back', 'Quita una')} glyph="again" colour={2} onPress={() => setPaid(paid.slice(0, -1))} /> : null}
    </Middle>
  );
}
