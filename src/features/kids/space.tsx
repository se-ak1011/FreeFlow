import { Image } from 'expo-image';
import { NavigationBar } from 'expo-navigation-bar';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react';
import { Appearance, BackHandler, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { BounceIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccentContext, LookContext } from '@/components/look';
import { Burst, Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { success, tick } from '@/lib/haptics';
import { usePhoto } from '@/lib/photos';
import type { KidItem } from '@/lib/types';
import { makeLook } from '@/theme';
import { faceOf } from './animals';
import { saveProgress, useChildren, useKidItems } from './api';
import { coinName, findRound, purse, rounds, shopRound, spoken } from './coins';
import { Letters, LettersContext } from './letters';
import { CoinPicture, Drawing, Film, Tile } from './parts';
import { crayons, pictures } from './pictures';
import { LeaveSheet } from './pin';
import { Points, PointsTile } from './points';

type Page = 'home' | 'points' | 'coins' | 'colouring' | 'video' | 'photo';
const tints = { points: '#E6DAFF', video: '#CFE3FF', photo: '#D9F2DC', colouring: '#FFE1C7', coins: '#FFF0B8' };
const pageColor = '#F6F1FF';
const party = ['#F2913D', '#5BB974', '#4778E6', '#9B6BE8', '#F7D046'];

/** Reads things out, because most of whom this is for can't read yet. */
function say(text: string) {
  void Speech.stop();
  Speech.speak(text, { language: 'en-GB', rate: 0.9 });
}

type Log = (activity: 'coins' | 'colouring' | 'video', detail: string, score?: number, total?: number) => void;

/** All there is on the phone while it is in a child's hands. Nothing in here leads to the parents' pages. */
export function KidSpace({ childId, relationshipId, own }: { childId: string; relationshipId: string; /** The child's own tablet, which has nothing else to go back to. */ own?: boolean }) {
  const { settings } = useCouple();
  const children = useChildren();
  const child = children.data?.find((c) => c.id === childId);
  const ready = Boolean(child) || !children.isPending;
  const [page, setPage] = useState<Page>('home');
  const [leaving, setLeaving] = useState(false);
  const [colours, setColours] = useState<Record<string, Record<number, string>>>({});
  const insets = useSafeAreaInsets();
  // Always light and friendly, whatever the parents chose for themselves.
  const look = useMemo(() => makeLook({ ...settings, style: { ...settings.style, mode: 'light', text: 'normal' } }), [settings]);
  useEffect(() => { if (Platform.OS !== 'web') Appearance.setColorScheme('light'); }, []);

  const title = page === 'home' ? `Hello${child ? `, ${child.name}` : ''}!` : titles[page];
  // The coloured letters are about two thirds as wide as they are tall, and the title shares its line with a button.
  const room = (useWindowDimensions().width - 140) / 0.7;

  const home = () => { void Speech.stop(); tick(); setPage('home'); };
  const back = useEffectEvent(() => { if (page !== 'home') home(); return true; });
  // The phone's own back button goes to the tiles, never out.
  useEffect(() => { const listener = BackHandler.addEventListener('hardwareBackPress', () => back()); return () => listener.remove(); }, []);
  // Games go on without a connection, and a child can't do anything about a message.
  const log: Log = (activity, detail, score, total) => { void saveProgress(relationshipId, { child_id: childId, activity, detail, score, total }).catch(() => {}); };

  return (
    <LookContext value={look}>
      <AccentContext value={look.accents.home}><LettersContext value={child?.letters ?? 'chalk'}>
        <StatusBar style="dark" />
        <NavigationBar style="dark" />
        <View style={{ flex: 1, backgroundColor: pageColor, paddingTop: insets.top + 8, paddingLeft: insets.left, paddingRight: insets.right }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 60 }}>
            {page === 'home' ? null : (
              <Press accessibilityRole="button" accessibilityLabel="Back to the start" onPress={home} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="home" size={28} color="#4B3F73" />
              </Press>
            )}
            <View style={{ flex: 1, alignItems: 'flex-start' }}>{ready ? <Letters size={Math.min(27, room / title.length)} fit header>{title}</Letters> : null}</View>
            {page === 'home' && !own ? (
              <Press accessibilityRole="button" accessibilityLabel="For parents" onPress={() => setLeaving(true)} style={{ minWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="lock" size={20} color="#6A6186" />
              </Press>
            ) : null}
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, flexGrow: 1 }}>
            {page === 'home' ? <Tiles childId={childId} face={child ? faceOf(child.animal) : '🦊'} onOpen={(p) => { tick(); say(titles[p]); setPage(p); }} /> : null}
            {page === 'points' ? <Points childId={childId} relationshipId={relationshipId} say={say} /> : null}
            {page === 'coins' ? <Coins log={log} /> : null}
            {page === 'colouring' ? <Colouring colours={colours} onColours={setColours} log={log} /> : null}
            {page === 'video' || page === 'photo' ? <Gallery key={page} kind={page} log={log} /> : null}
          </ScrollView>
        </View>
        {leaving ? <LeaveSheet onClose={() => setLeaving(false)} /> : null}
      </LettersContext></AccentContext>
    </LookContext>
  );
}

const titles: Record<Exclude<Page, 'home'>, string> = { points: 'My points', coins: 'Coins', colouring: 'Colouring', video: 'Videos', photo: 'Photos' };

function Tiles({ childId, face, onOpen }: { childId: string; face: string; onOpen: (page: Exclude<Page, 'home'>) => void }) {
  const { height } = useWindowDimensions();
  const tall = Math.max(150, Math.min(230, (height - 330) / 2));
  const tile = (page: Exclude<Page, 'home'>, picture: ReactNode) => (
    <Tile key={page} label={titles[page]} color={tints[page]} width="46.5%" height={tall} onPress={() => onOpen(page)}>
      {picture}
      <Letters size={19} fit>{titles[page]}</Letters>
    </Tile>
  );
  return (
    <View style={{ gap: 16 }}>
      <Animated.View entering={BounceIn.duration(700)} style={{ alignItems: 'center' }}><T size={84} aria-hidden style={{ lineHeight: 104 }}>{face}</T></Animated.View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
        <PointsTile childId={childId} onPress={() => onOpen('points')} />
        {tile('video', <Icon name="film" size={62} color="#2F62B5" />)}
        {tile('photo', <Icon name="image" size={62} color="#2E7D46" />)}
        {tile('colouring', <Drawing picture={pictures[1]} fills={{ 0: '#9B6BE8', 1: '#9B6BE8', 2: '#F2913D', 3: '#F2913D', 4: '#F7D046', 5: '#F7D046', 6: '#7CC8F0', 7: '#7CC8F0', 8: '#A9744F', 9: '#A9744F' }} size={84} />)}
        {tile('coins', <View style={{ flexDirection: 'row', alignItems: 'center' }}><CoinPicture coin={100} scale={2.7} /><CoinPicture coin={2} scale={2.4} /></View>)}
      </View>
    </View>
  );
}

const Middle = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>{children}</View>;
const Again = ({ text }: { text: string }) => <Press accessibilityRole="button" accessibilityLabel="Say it again" onPress={() => say(text)} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="volume-2" size={26} color="#4B3F73" /></Press>;

/** One money game with two sides: knowing the coins, and paying with them. */
function Coins({ log }: { log: Log }) {
  const [game, setGame] = useState<'find' | 'shop' | null>(null);
  const [played, setPlayed] = useState(0);
  if (game === null) {
    return (
      <Middle>
        <Tile label="Find the coin" color={tints.coins} width="100%" height={190} onPress={() => { tick(); setGame('find'); }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><CoinPicture coin={1} scale={3} /><CoinPicture coin={50} scale={3} /><CoinPicture coin={200} scale={3} /></View>
          <Letters>Find the coin</Letters>
        </Tile>
        <Tile label="Go to the shop" color={tints.colouring} width="100%" height={190} onPress={() => { tick(); setGame('shop'); }}>
          <T size={70} aria-hidden style={{ lineHeight: 88 }}>🍎🧸</T>
          <Letters>Go to the shop</Letters>
        </Tile>
      </Middle>
    );
  }
  const props = { onDone: (score: number) => log('coins', game === 'find' ? 'Find the coin' : 'In the shop', score, rounds), onAgain: () => setPlayed(played + 1), onStop: () => setGame(null) };
  return game === 'find' ? <FindCoin key={played} {...props} /> : <Shop key={played} {...props} />;
}

interface GameProps { onDone: (score: number) => void; onAgain: () => void; onStop: () => void }

/** Counts the rounds. Only what was right the first time scores, but everyone finishes and nobody loses. */
function useRounds(onDone: (score: number) => void) {
  const [state, setState] = useState({ round: 1, score: 0, slipped: false, right: false, finished: false });
  return {
    ...state,
    slip: () => setState((s) => ({ ...s, slipped: true })),
    win: () => { success(); setState((s) => ({ ...s, right: true, score: s.score + (s.slipped ? 0 : 1) })); },
    next: () => {
      if (state.round < rounds) return setState((s) => ({ ...s, round: s.round + 1, slipped: false, right: false }));
      onDone(state.score);
      setState((s) => ({ ...s, finished: true }));
    },
  };
}

const Dots = ({ round }: { round: number }) => (
  <View accessible accessibilityLabel={`Round ${round} of ${rounds}`} style={{ flexDirection: 'row', gap: 10 }}>
    {Array.from({ length: rounds }, (_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < round ? '#9B6BE8' : '#DDD3F2' }} />)}
  </View>
);

function Finished({ onAgain, onStop }: Omit<GameProps, 'onDone'>) {
  useEffect(() => { success(); say('Well done!'); }, []);
  return (
    <Middle>
      <View><Burst count={1} colors={party} /><Animated.View entering={BounceIn.duration(700)}><T size={96} aria-hidden style={{ lineHeight: 118 }}>🎉</T></Animated.View></View>
      <Letters size={32} header>Well done!</Letters>
      <Button icon="rotate-cw" label="Again" onPress={onAgain} />
      <Button kind="soft" label="Something else" onPress={onStop} />
    </Middle>
  );
}

/** Waits a moment so the child can enjoy a right answer, then goes on. */
function useThen(on: boolean, go: () => void) {
  const next = useEffectEvent(go);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => next(), 1600);
    return () => clearTimeout(timer);
  }, [on]);
}

function FindCoin({ onDone, onAgain, onStop }: GameProps) {
  const { width } = useWindowDimensions();
  const game = useRounds(onDone);
  const [{ coin, options }, setRound] = useState(() => findRound());
  const [missed, setMissed] = useState<number[]>([]);
  const ask = `Find the ${spoken(coin)} coin`;
  useEffect(() => { if (!game.finished) say(ask); }, [ask, game.finished]);
  useThen(game.right, () => { game.next(); setMissed([]); setRound(findRound(coin)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const choose = (choice: number) => {
    if (game.right) return;
    if (choice === coin) { game.win(); return say('Yes!'); }
    tick();
    game.slip();
    setMissed([...missed, choice]);
    say(`That is ${spoken(choice)}. ${ask}`);
  };
  return (
    <Middle>
      <Dots round={game.round} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Letters size={30} header>{`Find ${coinName(coin)}`}</Letters><Again text={ask} />
      </View>
      <View style={{ gap: 14, alignItems: 'center' }}>
        {options.map((option) => {
          const [yes, no] = [game.right && option === coin, missed.includes(option)];
          return (
            <Press key={option} accessibilityRole="button" accessibilityLabel={coinName(option)} accessibilityState={{ disabled: no }} disabled={no} onPress={() => choose(option)}
              style={{ width: Math.min(220, width - 60), height: 130, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: yes ? '#CFF0D6' : '#FFFFFF', opacity: no ? 0.35 : 1 }}>
              {yes ? <Burst count={1} colors={party} /> : null}
              <CoinPicture coin={option} scale={4} />
            </Press>
          );
        })}
      </View>
    </Middle>
  );
}

function Shop({ onDone, onAgain, onStop }: GameProps) {
  const game = useRounds(onDone);
  const [good, setGood] = useState(() => shopRound());
  const [paid, setPaid] = useState<number[]>([]);
  const sum = paid.reduce((n, c) => n + c, 0);
  const ask = `Buy ${good.name}. It costs ${spoken(good.price)}`;
  useEffect(() => { if (!game.finished) say(ask); }, [ask, game.finished]);
  useThen(game.right, () => { game.next(); setPaid([]); setGood(shopRound(good)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const pay = (coin: number) => {
    if (game.right) return;
    const next = sum + coin;
    if (next > good.price) {
      tick();
      game.slip();
      return say(`That is too much. You need ${spoken(good.price - sum)} more`);
    }
    tick();
    setPaid([...paid, coin]);
    if (next === good.price) { game.win(); say('Yes! Thank you!'); } else say(spoken(next));
  };
  return (
    <Middle>
      <Dots round={game.round} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View>{game.right ? <Burst count={1} colors={party} /> : null}<T size={84} aria-hidden style={{ lineHeight: 104 }}>{good.face}</T></View>
        <T kind="title" size={34}>{coinName(good.price)}</T>
        <Again text={ask} />
      </View>
      <View accessible accessibilityLabel={`Paid ${coinName(sum)} of ${coinName(good.price)}`} style={{ alignSelf: 'stretch', minHeight: 130, borderRadius: 28, backgroundColor: game.right ? '#CFF0D6' : '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>{paid.map((coin, i) => <CoinPicture key={i} coin={coin} scale={2.1} />)}</View>
        <T kind="heading" accessibilityRole="text">{coinName(sum)}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {purse.map((coin) => (
          <Press key={coin} accessibilityRole="button" accessibilityLabel={`Pay ${coinName(coin)}`} onPress={() => pay(coin)} style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: tints.coins, alignItems: 'center', justifyContent: 'center' }}>
            <CoinPicture coin={coin} scale={3} />
          </Press>
        ))}
      </View>
      {paid.length && !game.right ? <Button kind="soft" icon="corner-up-left" label="Take one back" onPress={() => { tick(); setPaid(paid.slice(0, -1)); }} /> : null}
    </Middle>
  );
}

function Colouring({ colours, onColours, log }: { colours: Record<string, Record<number, string>>; onColours: (next: Record<string, Record<number, string>>) => void; log: Log }) {
  const { width, height } = useWindowDimensions();
  const [open, setOpen] = useState<string | null>(null);
  const [crayon, setCrayon] = useState(crayons[0].fill);
  const [done, setDone] = useState(false);
  const picture = pictures.find((p) => p.id === open);
  if (!picture) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
        {pictures.map((p) => (
          <Tile key={p.id} label={p.name} color="#FFFFFF" width="46.5%" onPress={() => { tick(); setDone(false); setOpen(p.id); }}>
            <Drawing picture={p} fills={colours[p.id] ?? {}} size={Math.min(170, width / 2 - 60)} />
          </Tile>
        ))}
      </View>
    );
  }
  const fills = colours[picture.id] ?? {};
  const size = Math.min(width - 32, height - 430, 560);
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 24, overflow: 'hidden' }}>
        <Drawing picture={picture} fills={fills} size={size} onFill={(area) => { tick(); setDone(false); onColours({ ...colours, [picture.id]: { ...fills, [area]: crayon } }); }} />
        {done ? <View pointerEvents="none" style={{ position: 'absolute', left: size / 2, top: size / 2 }}><Burst count={1} colors={party} /></View> : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Crayons" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {crayons.map((c) => (
          <Press key={c.name} accessibilityRole="radio" accessibilityLabel={c.name} accessibilityState={{ checked: c.fill === crayon }} aria-checked={c.fill === crayon} onPress={() => { tick(); setCrayon(c.fill); }}
            style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: c.fill, borderWidth: c.fill === crayon ? 5 : 1.5, borderColor: c.fill === crayon ? '#2B2440' : '#B9AED6' }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        <Button icon="check" label="Finished" disabled={!Object.keys(fills).length || done} onPress={() => { success(); say('Beautiful!'); setDone(true); log('colouring', picture.name); }} />
        <Button kind="soft" icon="grid" label="Other pictures" onPress={() => setOpen(null)} />
        {Object.keys(fills).length ? <Button kind="soft" icon="rotate-ccw" label="Start over" onPress={() => { setDone(false); onColours({ ...colours, [picture.id]: {} }); }} /> : null}
      </View>
    </View>
  );
}

/** Videos and photos the parents chose, and nothing else. */
function Gallery({ kind, log }: { kind: KidItem['kind']; log: Log }) {
  const { height } = useWindowDimensions();
  const items = useKidItems();
  const list = (items.data ?? []).filter((i) => i.kind === kind);
  const [open, setOpen] = useState<number | null>(null);
  const item = open === null ? undefined : list[open];
  if (item) {
    const size = Math.max(220, height - 330);
    const move = (by: number) => { tick(); setOpen((open! + by + list.length) % list.length); };
    return (
      <View style={{ gap: 16, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>{kind === 'video' ? <Film key={item.id} path={item.path} height={size} onEnd={() => log('video', item.title || 'A video')} /> : <Photo path={item.path} height={size} fit="contain" />}</View>
        {item.title ? <Letters lines={2}>{item.title}</Letters> : null}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {list.length > 1 ? <Round icon="arrow-left" label="Previous" onPress={() => move(-1)} /> : null}
          <Round icon="grid" label="All" onPress={() => setOpen(null)} />
          {list.length > 1 ? <Round icon="arrow-right" label="Next" onPress={() => move(1)} /> : null}
        </View>
      </View>
    );
  }
  if (!list.length) return <Middle><Icon name={kind === 'video' ? 'film' : 'image'} size={64} color="#9A8FBC" /><Letters>{items.isPending ? 'One moment…' : 'Nothing here yet'}</Letters></Middle>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
      {list.map((i, at) => (
        <Tile key={i.id} label={i.title || (kind === 'video' ? `Video ${at + 1}` : `Photo ${at + 1}`)} color={tints[kind]} width="46.5%" height={170} onPress={() => { tick(); setOpen(at); }}>
          {kind === 'video' ? <><Icon name="play-circle" size={56} color="#2F62B5" />{i.title ? <T strong numberOfLines={2} style={{ textAlign: 'center' }}>{i.title}</T> : null}</> : <View style={{ position: 'absolute', inset: 0 }}><Photo path={i.path} height={170} fit="cover" /></View>}
        </Tile>
      ))}
    </View>
  );
}

const Round = ({ icon, label, onPress }: { icon: 'arrow-left' | 'arrow-right' | 'grid'; label: string; onPress: () => void }) => (
  <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} color="#4B3F73" /></Press>
);

function Photo({ path, height, fit }: { path: string; height: number; fit: 'contain' | 'cover' }) {
  const source = usePhoto('kids', path);
  return <Image source={source} style={{ width: '100%', height, borderRadius: 24 }} contentFit={fit} />;
}
