import { Image } from 'expo-image';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Appearance, BackHandler, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { BounceIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccentContext, LookContext, useColors } from '@/components/look';
import { Burst, Press } from '@/components/motion';
import { Button, Icon, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useMinute } from '@/features/day/use-day';
import { success, tick } from '@/lib/haptics';
import { usePhoto } from '@/lib/photos';
import type { Child, KidItem, PersonalSettings } from '@/lib/types';
import { makeLook, type Look } from '@/theme';
import { backdropOf, type Age } from './ages';
import { faceOf } from './animals';
import { saveProgress, useChildren, useKidItems } from './api';
import { coinName, findRound, rounds, shopRound, shops, spoken } from './coins';
import { Letters, LettersContext } from './letters';
import { MyDay, Octopus, useHeadsUp, useMyDay, words } from './my-day';
import { CoinPicture, Drawing, Film, paper as drawingPaper, Tile } from './parts';
import { crayons, pictures } from './pictures';
import { LeaveSheet } from './pin';
import { Points, PointsTile } from './points';
import { start, type Fills, type KidPage as Page, type Scene } from './scene';
import { hush, SoundContext, speak, useSay } from './sound';
import { Wants } from './wants';
import { useTelling } from './watching';

/** Soft colours: nothing in here shouts. */
const tints = { video: '#B7C9DF', photo: '#BAD2BD', colouring: '#E2C8B0', coins: '#E0D3A4', wants: '#DEC3CB' };
const yesColor = '#BFDCC4';
const dark = '#443A66';
const party = ['#D9A06B', '#8DB89A', '#8AA3CF', '#AE97CF', '#DCC988'];
/** One size for all coins next to each other, so that they are as big compared to each other as real ones. */
const coinScale = 3.3;

/** The minute of the day at which so many seconds are over. */
const endsAt = (seconds: number) => { const now = new Date(); return Math.ceil(now.getHours() * 60 + now.getMinutes() + (now.getSeconds() + seconds) / 60); };

type Log = (activity: 'coins' | 'colouring' | 'video', detail: string, score?: number, total?: number) => void;

function calmLook(settings: PersonalSettings, backdrop: string | undefined): Look {
  const light = makeLook({ ...settings, style: { ...settings.style, mode: 'light', text: 'normal' } });
  const { paper } = backdropOf(backdrop);
  return { ...light, colors: { ...light.colors, surface: paper }, accents: { ...light.accents, home: { ...light.accents.home, sheet: paper } } };
}

/** All there is on the phone while it is in a child's hands. Nothing in here leads to the parents' pages. */
export function KidSpace({ childId, relationshipId, own }: { childId: string; relationshipId: string; /** The child's own tablet, which has nothing else to go back to. */ own?: boolean }) {
  const children = useChildren();
  const child = children.data?.find((c) => c.id === childId);
  const [scene, setScene] = useState(start);
  const [leaving, setLeaving] = useState(false);
  useTelling(childId, scene);
  useEffect(() => { if (Platform.OS !== 'web') Appearance.setColorScheme('light'); }, []);
  const back = useEffectEvent(() => { if (scene.page !== 'home') { hush(); tick(); setScene({ ...scene, page: 'home', open: null }); } return true; });
  // The phone's own back button goes to the tiles, never out.
  useEffect(() => { const listener = BackHandler.addEventListener('hardwareBackPress', () => back()); return () => listener.remove(); }, []);
  return (
    <>
      <StatusBar style="dark" />
      <NavigationBar style="dark" />
      <KidPages child={child} ready={!children.isPending} childId={childId} relationshipId={relationshipId} scene={scene} onScene={setScene} onLeave={own ? undefined : () => setLeaving(true)}
        over={leaving ? <LeaveSheet onClose={() => setLeaving(false)} /> : null} />
    </>
  );
}

/** What a child sees. As a `preview` for the parents it only shows: nothing plays, sounds or can be chosen. */
export function KidPages({ child, ready = true, childId, relationshipId, scene, onScene, onLeave, over, preview }: {
  child: Child | undefined; ready?: boolean; childId: string; relationshipId: string; scene: Scene;
  /** Without it, the pages follow the child and can't be turned from here. */
  onScene: ((next: (scene: Scene) => Scene) => void) | null; onLeave?: () => void; over?: ReactNode; preview?: boolean;
}) {
  const { settings } = useCouple();
  const { page, side, open, colours } = scene;
  const set = (values: Partial<Scene>) => onScene?.((now) => ({ ...now, ...values }));
  const insets = useSafeAreaInsets();
  const edge = preview ? { top: 0, bottom: 0, left: 0, right: 0 } : insets;
  const backdrop = child?.backdrop;
  // Always light and friendly, whatever the parents chose for themselves.
  const look = calmLook(settings, backdrop);
  const { page: pageColor, paper } = backdropOf(backdrop);
  const age = child?.age ?? 'little';
  const sounds = Boolean(child?.sounds) && !preview;
  const minute = useMinute();
  const slots = useMyDay(childId, relationshipId);
  /** When the video that is on will be over. */
  const [ends, setEnds] = useState<number | null>(null);
  const { next, seen } = useHeadsUp(slots, minute, ends === null ? null : { ends });
  // Their own device says it. Here it would only cover what they are looking at.
  const up = preview ? null : next;

  const title = page === 'home' ? `Hello${child ? `, ${child.name}` : ''}!` : titles[page];
  // The coloured letters are about two thirds as wide as they are tall, and the title shares its line with a button.
  const room = (useWindowDimensions().width - 140) / 0.7;

  const say = sounds ? speak : () => {};
  const upWords = up ? words(up) : null;
  const announce = useEffectEvent((text: string) => say(text));
  useEffect(() => { if (upWords) announce(upWords); }, [upWords]);

  const home = () => { hush(); tick(); set({ page: 'home', open: null }); };
  // Games go on without a connection, and a child can't do anything about a message.
  const log: Log = (activity, detail, score, total) => { void saveProgress(relationshipId, { child_id: childId, activity, detail, score, total }).catch(() => {}); };
  const inside = (
    <>
      {page === 'home' ? <Tiles day={<MyDay slots={slots} now={minute} age={age} />} childId={childId} face={child ? faceOf(child.animal) : '🦊'} onOpen={(p) => { tick(); say(titles[p]); set({ page: p, open: null }); }} /> : null}
      {page === 'wants' ? <Wants childId={childId} relationshipId={relationshipId} age={age} side={side} onSide={(s) => set({ side: s })} /> : null}
      {page === 'points' ? <Points childId={childId} onWish={() => { tick(); set({ side: 'wishes', page: 'wants' }); }} /> : null}
      {page === 'coins' ? <Coins log={log} age={age} /> : null}
      {page === 'colouring' ? <Colouring open={open} onOpen={(o) => set({ open: o })} colours={colours} onFills={(id, fills) => onScene?.((now) => ({ ...now, colours: { ...now.colours, [id]: fills } }))} log={log} /> : null}
      {page === 'video' || page === 'photo' ? <Gallery key={page} still={preview} kind={page} open={open} onOpen={(o) => set({ open: o })} log={log} onLeft={(left) => setEnds(left === null ? null : endsAt(left))} /> : null}
    </>
  );
  const padded = { padding: 16, paddingBottom: edge.bottom + 24, flexGrow: 1 };

  return (
    <LookContext value={look}>
      <AccentContext value={look.accents.home}><LettersContext value={child?.letters ?? 'chalk'}><SoundContext value={sounds}>
        <View style={{ flex: preview ? undefined : 1, flexGrow: 1, backgroundColor: pageColor, paddingTop: edge.top + 8, paddingLeft: edge.left, paddingRight: edge.right }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 60 }}>
            {page === 'home' ? null : (
              <Press accessibilityRole="button" accessibilityLabel="Back to the start" disabled={!onScene} onPress={home} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="home" size={28} color={dark} />
              </Press>
            )}
            <View style={{ flex: 1, alignItems: 'flex-start' }}>{child || ready ? <Letters size={Math.min(27, room / title.length)} fit header>{title}</Letters> : null}</View>
            {page === 'home' && onLeave ? (
              <Press accessibilityRole="button" accessibilityLabel="For parents" onPress={onLeave} style={{ minWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="lock" size={20} color="#6A6186" />
              </Press>
            ) : null}
          </View>
          {/* A preview grows with its page: the parents' own page scrolls already. Only the tiles, videos and photos can be opened, and only while the child isn't there. */}
          {preview ? <View style={padded} pointerEvents={onScene && ['home', 'video', 'photo'].includes(page) ? 'auto' : 'none'}>{inside}</View> : <ScrollView contentContainerStyle={padded}>{inside}</ScrollView>}
          {up ? <Octopus up={up} onSeen={() => { tick(); hush(); seen(); }} /> : null}
        </View>
        {over}
      </SoundContext></LettersContext></AccentContext>
    </LookContext>
  );
}

const titles: Record<Exclude<Page, 'home'>, string> = { wants: 'I’d like…', points: 'My points', coins: 'Coins', colouring: 'Colouring', video: 'Videos', photo: 'Photos' };

function Tiles({ childId, face, day, onOpen }: { childId: string; day: ReactNode; face: string; onOpen: (page: Exclude<Page, 'home'>) => void }) {
  const { height } = useWindowDimensions();
  const tall = Math.max(150, Math.min(230, (height - 430) / 2));
  const tile = (page: Exclude<Page, 'home' | 'points'>, picture: ReactNode) => (
    <Tile key={page} label={titles[page]} color={tints[page]} width="46.5%" height={tall} onPress={() => onOpen(page)}>
      {picture}
      <Letters size={19} fit>{titles[page]}</Letters>
    </Tile>
  );
  return (
    <View style={{ gap: 16 }}>
      <Animated.View entering={BounceIn.duration(700)} style={{ alignItems: 'center' }}><T size={72} aria-hidden style={{ lineHeight: 90 }}>{face}</T></Animated.View>
      {day}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
        <PointsTile childId={childId} onPress={() => onOpen('points')} />
        {tile('wants', <T size={54} aria-hidden style={{ lineHeight: 72 }}>🌳🎁</T>)}
        {tile('video', <Icon name="film" size={62} color="#2F62B5" />)}
        {tile('photo', <Icon name="image" size={62} color="#2E7D46" />)}
        {tile('colouring', <Drawing picture={pictures[1]} fills={{ 0: '#AE97CF', 1: '#AE97CF', 2: '#D9A06B', 3: '#D9A06B', 4: '#DCC988', 5: '#DCC988', 6: '#9CC3D8', 7: '#9CC3D8', 8: '#A9846B', 9: '#A9846B' }} size={84} />)}
        {tile('coins', <View style={{ flexDirection: 'row', alignItems: 'center' }}><CoinPicture coin={5} scale={2.7} /><CoinPicture coin={200} scale={2.7} /></View>)}
      </View>
    </View>
  );
}

const Middle = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>{children}</View>;
/** Only when things are read out at all. */
function Again({ text }: { text: string }) {
  const colors = useColors();
  const { on, say } = useSay();
  return on ? <Press accessibilityRole="button" accessibilityLabel="Say it again" onPress={() => say(text)} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name="volume-2" size={26} color={dark} /></Press> : null;
}

/** One money game with two sides: knowing the coins, and paying with them. */
function Coins({ log, age }: { log: Log; age: Age }) {
  const [game, setGame] = useState<'find' | 'shop' | null>(null);
  const [played, setPlayed] = useState(0);
  if (game === null) {
    return (
      <Middle>
        <Tile label="Find the coin" color={tints.coins} width="100%" height={190} onPress={() => { tick(); setGame('find'); }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><CoinPicture coin={1} scale={coinScale} /><CoinPicture coin={50} scale={coinScale} /><CoinPicture coin={200} scale={coinScale} /></View>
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
  return game === 'find' ? <FindCoin key={played} {...props} /> : <Shop key={played} age={age} {...props} />;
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
    {Array.from({ length: rounds }, (_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < round ? '#7C6BA6' : 'rgba(68, 58, 102, 0.22)' }} />)}
  </View>
);

function Finished({ onAgain, onStop }: Omit<GameProps, 'onDone'>) {
  const { say } = useSay();
  const cheer = useEffectEvent(() => { success(); say('Well done!'); });
  useEffect(() => cheer(), []);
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
  const colors = useColors();
  const { say } = useSay();
  const ask = `Find the ${spoken(coin)} coin`;
  const read = useEffectEvent(() => say(ask));
  useEffect(() => { if (!game.finished) read(); }, [ask, game.finished]);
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
              style={{ width: Math.min(220, width - 60), height: 130, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: yes ? yesColor : colors.surface, opacity: no ? 0.35 : 1 }}>
              {yes ? <Burst count={1} colors={party} /> : null}
              <CoinPicture coin={option} scale={4.2} />
            </Press>
          );
        })}
      </View>
    </Middle>
  );
}

function Shop({ onDone, onAgain, onStop, age }: GameProps & { age: Age }) {
  const colors = useColors();
  const { say } = useSay();
  // Said on screen, for when it isn't said out loud.
  const [over, setOver] = useState(false);
  const game = useRounds(onDone);
  const [good, setGood] = useState(() => shopRound(undefined, age));
  const [paid, setPaid] = useState<number[]>([]);
  const sum = paid.reduce((n, c) => n + c, 0);
  const ask = `Buy ${good.name}. It costs ${spoken(good.price)}`;
  const read = useEffectEvent(() => say(ask));
  useEffect(() => { if (!game.finished) read(); }, [ask, game.finished]);
  useThen(game.right, () => { game.next(); setPaid([]); setGood(shopRound(good, age)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const pay = (coin: number) => {
    if (game.right) return;
    const next = sum + coin;
    if (next > good.price) {
      tick();
      game.slip();
      setOver(true);
      return say(`That is too much. You need ${spoken(good.price - sum)} more`);
    }
    tick();
    setOver(false);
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
      <View accessible accessibilityLabel={`Paid ${coinName(sum)} of ${coinName(good.price)}`} style={{ alignSelf: 'stretch', minHeight: 130, borderRadius: 28, backgroundColor: game.right ? yesColor : colors.surface, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>{paid.map((coin, i) => <CoinPicture key={i} coin={coin} scale={coinScale} />)}</View>
        <T kind="heading" accessibilityRole="text">{coinName(sum)}</T>
        {over ? <T accessibilityRole="alert" strong>{`Too much. Try a smaller coin.`}</T> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {shops[age].purse.map((coin) => (
          <Press key={coin} accessibilityRole="button" accessibilityLabel={`Pay ${coinName(coin)}`} onPress={() => pay(coin)} style={{ width: 102, height: 102, borderRadius: 28, backgroundColor: tints.coins, alignItems: 'center', justifyContent: 'center' }}>
            <CoinPicture coin={coin} scale={coinScale} />
          </Press>
        ))}
      </View>
      {paid.length && !game.right ? <Button kind="soft" icon="corner-up-left" label="Take one back" onPress={() => { tick(); setPaid(paid.slice(0, -1)); }} /> : null}
    </Middle>
  );
}

function Colouring({ open, onOpen, colours, onFills, log }: { open: string | null; onOpen: (id: string | null) => void; colours: Record<string, Fills>; onFills: (id: string, fills: Fills) => void; log: Log }) {
  const { width, height } = useWindowDimensions();
  const { say } = useSay();
  const [crayon, setCrayon] = useState(crayons[0].fill);
  const [done, setDone] = useState(false);
  const picture = pictures.find((p) => p.id === open);
  if (!picture) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
        {pictures.map((p) => (
          <Tile key={p.id} label={p.name} color={drawingPaper} width="46.5%" onPress={() => { tick(); setDone(false); onOpen(p.id); }}>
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
      <View style={{ backgroundColor: drawingPaper, borderRadius: 24, overflow: 'hidden' }}>
        <Drawing picture={picture} fills={fills} size={size} onFill={(area) => { tick(); setDone(false); onFills(picture.id, { ...fills, [area]: crayon }); }} />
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
        <Button kind="soft" icon="grid" label="Other pictures" onPress={() => onOpen(null)} />
        {Object.keys(fills).length ? <Button kind="soft" icon="rotate-ccw" label="Start over" onPress={() => { setDone(false); onFills(picture.id, {}); }} /> : null}
      </View>
    </View>
  );
}

/** Videos and photos the parents chose, and nothing else. */
function Gallery({ kind, open, onOpen, log, onLeft, still }: { kind: KidItem['kind']; open: string | null; onOpen: (id: string | null) => void; /** Shows which video it is, without playing it. */ still?: boolean; log: Log; onLeft: (seconds: number | null) => void }) {
  const { height } = useWindowDimensions();
  const items = useKidItems();
  const list = (items.data ?? []).filter((i) => i.kind === kind);
  const at = list.findIndex((i) => i.id === open);
  const item = list[at];
  if (item) {
    const size = Math.max(220, height - 330);
    const move = (by: number) => { tick(); onOpen(list[(at + by + list.length) % list.length].id); };
    return (
      <View style={{ gap: 16, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>{kind === 'video' ? still ? <View style={{ height: size, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: tints.video }}><Icon name="play-circle" size={90} color="#2F62B5" /></View> : <Film key={item.id} path={item.path} height={size} onLeft={onLeft} onEnd={() => log('video', item.title || 'A video')} /> : <Photo path={item.path} height={size} fit="contain" />}</View>
        {item.title ? <Letters lines={2}>{item.title}</Letters> : null}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {list.length > 1 ? <Round icon="arrow-left" label="Previous" onPress={() => move(-1)} /> : null}
          <Round icon="grid" label="All" onPress={() => onOpen(null)} />
          {list.length > 1 ? <Round icon="arrow-right" label="Next" onPress={() => move(1)} /> : null}
        </View>
      </View>
    );
  }
  if (!list.length) return <Middle><Icon name={kind === 'video' ? 'film' : 'image'} size={64} color="#9A8FBC" /><Letters>{items.isPending ? 'One moment…' : 'Nothing here yet'}</Letters></Middle>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
      {list.map((i, n) => (
        <Tile key={i.id} label={i.title || (kind === 'video' ? `Video ${n + 1}` : `Photo ${n + 1}`)} color={tints[kind]} width="46.5%" height={170} onPress={() => { tick(); onOpen(i.id); }}>
          {kind === 'video' ? <><Icon name="play-circle" size={56} color="#2F62B5" />{i.title ? <T strong numberOfLines={2} style={{ textAlign: 'center' }}>{i.title}</T> : null}</> : <View style={{ position: 'absolute', inset: 0 }}><Photo path={i.path} height={170} fit="cover" /></View>}
        </Tile>
      ))}
    </View>
  );
}

function Round({ icon, label, onPress }: { icon: 'arrow-left' | 'arrow-right' | 'grid'; label: string; onPress: () => void }) {
  const colors = useColors();
  return <Press accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} color={dark} /></Press>;
}

function Photo({ path, height, fit }: { path: string; height: number; fit: 'contain' | 'cover' }) {
  const source = usePhoto('kids', path);
  return <Image source={source} style={{ width: '100%', height, borderRadius: 24 }} contentFit={fit} />;
}
