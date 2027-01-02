import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Appearance, BackHandler, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccentContext, LookContext } from '@/components/look';
import { Press } from '@/components/motion';
import { useMinute } from '@/features/day/minute';
import { tick } from '@/lib/haptics';
import type { Child } from '@/lib/types';
import { makeLook, type Look } from '@/theme';
import { coloursOf, type KidColours } from './ages';
import { saveProgress, useChildren } from './api';
import { Colouring } from './colouring';
import { Gallery } from './gallery';
import { Pic } from './glyph';
import type { Glyph } from './glyphs';
import { faint, Honeycomb, useRoom } from './honeycomb';
import { KidContext, useKid, type Kid } from './kid';
import { bikes, isBike } from './learn/bikes';
import { beginning } from './begin';
import { Games, Learn } from './learn/learn-page';
import { Real } from './learn/real-page';
import { lessons } from './learn/spanish';
import { Spanish } from './learn/spanish-page';
import { Speaker, Word } from './letters';
import { MyDay, NextUp, useHeadsUp, useMyDay, words } from './my-day';
import { LeaveSheet } from './pin';
import { Points, useBalance } from './points';
import type { Log } from './rounds';
import { back, start, type KidPage as Page, type Scene } from './scene';
import { hush, speak } from './sound';
import { Wants } from './wants';
import { useTelling } from './watching';
import { w, type Words } from './words';

/** The minute of the day at which so many seconds are over. */
const endsAt = (seconds: number) => { const now = new Date(); return Math.ceil(now.getHours() * 60 + now.getMinutes() + (now.getSeconds() + seconds) / 60); };

/** The look for what the rest of the app draws in here, such as sheets and buttons. Nothing of the parents' own look comes along. */
function lookOf({ dark, page, cell, ink, soft, c }: KidColours): Look {
  const look = makeLook({ lettering: 'andika', style: { mode: dark ? 'dark' : 'light', text: 'normal' } });
  return {
    ...look, colors: { ...look.colors, surface: cell, ink, muted: soft, line: faint(ink, 0.2), well: page },
    accents: { ...look.accents, home: { ...look.accents.home, page, sheet: cell, fill: c[0], strong: ink, soft: page, on: cell, solid: { backgroundColor: c[0] } } },
  };
}

/** All there is on the phone while it is in a child's hands. Nothing in here leads to the parents' pages. */
export function KidSpace({ childId, relationshipId, own }: { childId: string; relationshipId: string; /** The child's own tablet, which has nothing else to go back to. */ own?: boolean }) {
  const children = useChildren();
  const child = children.data?.find((c) => c.id === childId);
  const { dark } = coloursOf(child?.backdrop, useMinute());
  const [scene, setScene] = useState(() => { const page = beginning(); return page ? { ...start, page } : start; });
  const [leaving, setLeaving] = useState(false);
  useTelling(childId, scene);
  useEffect(() => { if (Platform.OS !== 'web') Appearance.setColorScheme(dark ? 'dark' : 'light'); }, [dark]);
  const goBack = useEffectEvent(() => { if (scene.page !== 'home') { hush(); tick(); setScene(back(scene)); } return true; });
  // The phone's own back button goes one step back and stays inside, never out.
  useEffect(() => { const listener = BackHandler.addEventListener('hardwareBackPress', () => goBack()); return () => listener.remove(); }, []);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <NavigationBar style={dark ? 'light' : 'dark'} />
      <KidPages child={child} ready={!children.isPending} childId={childId} relationshipId={relationshipId} scene={scene} onScene={setScene} onLeave={own ? undefined : () => setLeaving(true)}
        over={leaving ? <LeaveSheet onClose={() => setLeaving(false)} /> : null} />
    </>
  );
}

/** A round button in the line with the title. */
function Corner({ glyph, label, onPress, disabled, quiet }: { glyph: Glyph; label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  const { colours } = useKid();
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tick(); onPress(); }} style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: quiet ? undefined : colours.cell, borderWidth: quiet ? 0 : 1.5, borderColor: faint(colours.c[0], 0.6), alignItems: 'center', justifyContent: 'center' }}>
      <Pic name={glyph} size={quiet ? 24 : 28} color={quiet ? colours.soft : colours.c[0]} />
    </Press>
  );
}

/** What a parent can look around in. Everything else in a preview only shows. */
const around = ['home', 'learn', 'real', 'spanish', 'video', 'photo'];

/** What a child sees. As a `preview` for the parents nothing plays, talks or is kept. */
export function KidPages({ child, ready = true, childId, relationshipId, scene, onScene, onLeave, over, preview }: {
  child: Child | undefined; ready?: boolean; childId: string; relationshipId: string; scene: Scene;
  /** Without it, the pages follow the child and can't be turned from here. */
  onScene: ((next: (scene: Scene) => Scene) => void) | null; onLeave?: () => void; over?: ReactNode; preview?: boolean;
}) {
  const { page, side, open, colours: filled } = scene;
  const set = (values: Partial<Scene>) => onScene?.((now) => ({ ...now, ...values }));
  const insets = useSafeAreaInsets();
  const edge = preview ? { top: 0, bottom: 0, left: 0, right: 0 } : insets;
  const minute = useMinute();
  const colours = coloursOf(child?.backdrop, minute);
  const look = lookOf(colours);
  const age = child?.age ?? 'little';
  const language = child?.language ?? 'both';
  const sounds = Boolean(child?.sounds) && !preview;
  const kid: Kid = { colours, language, age, sounds, quiet: Boolean(preview) };
  const slots = useMyDay(childId, relationshipId);
  /** When the video that is on will be over. */
  const [ends, setEnds] = useState<number | null>(null);
  const { next, seen } = useHeadsUp(slots, minute, ends === null ? null : { ends });
  // Their own device says it. Here it would only cover what they are looking at.
  const up = preview ? null : next;

  const title = titleOf(scene, child?.name);
  const upWords = up ? words(up) : null;
  const announce = useEffectEvent(() => { if (sounds && upWords) speak(upWords, language); });
  const told = upWords?.en;
  useEffect(() => { if (told) announce(); }, [told]);

  const go = (to: string | null) => { hush(); set({ open: to }); };
  const enter = (p: Exclude<Page, 'home'>) => { if (sounds) speak(titles[p], language); set({ page: p, open: null }); };
  // Games go on without a connection, and a child can't do anything about a message. What a parent tries out in the preview doesn't count.
  const log: Log = (activity, detail, score, total) => { if (!preview) void saveProgress(relationshipId, { child_id: childId, activity, detail, score, total }).catch(() => {}); };
  const onFills = (id: string, fills: Scene['colours'][string]) => onScene?.((now) => ({ ...now, colours: { ...now.colours, [id]: fills } }));
  const inside = (
    <>
      {page === 'home' ? <Home day={<MyDay slots={slots} now={minute} age={age} />} childId={childId} onOpen={enter} /> : null}
      {page === 'learn' ? <Learn open={open} onOpen={go} colours={filled} onFills={onFills} log={log} /> : null}
      {page === 'games' ? <Games open={open} onOpen={go} log={log} /> : null}
      {page === 'real' ? <Real open={open} onOpen={(to) => set({ open: to })} log={log} /> : null}
      {page === 'spanish' ? <Spanish open={open} onOpen={go} log={log} /> : null}
      {page === 'wants' ? <Wants childId={childId} relationshipId={relationshipId} age={age} side={side} onSide={(s) => set({ side: s })} /> : null}
      {page === 'points' ? <Points childId={childId} onWish={() => set({ side: 'wishes', page: 'wants' })} /> : null}
      {page === 'colouring' ? <Colouring open={open} onOpen={(o) => set({ open: o })} onBike={(type) => set({ page: 'learn', open: `motorbikes/${type}/colour` })} colours={filled} onFills={onFills} log={log} /> : null}
      {page === 'video' || page === 'photo' ? <Gallery key={page} still={preview} kind={page} open={open} onOpen={(o) => set({ open: o })} log={log} onLeft={(left) => setEnds(left === null ? null : endsAt(left))} /> : null}
    </>
  );
  const deep = page !== 'home' && back(scene).page !== 'home';
  const padded = { paddingHorizontal: 16, paddingTop: 12, paddingBottom: edge.bottom + 24, flexGrow: 1, justifyContent: page !== 'home' && !deep && ['learn', 'games', 'real', 'spanish'].includes(page) ? 'center' as const : undefined };
  // A finger on a line to trace must not move the page.
  const tracing = page === 'learn' && Boolean(open?.startsWith('letters/'));

  return (
    <LookContext value={look}>
      <AccentContext value={look.accents.home}><KidContext value={kid}>
        <View style={{ flex: preview ? undefined : 1, flexGrow: 1, backgroundColor: colours.page, paddingTop: edge.top + 8, paddingLeft: edge.left, paddingRight: edge.right }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 64 }}>
            {page === 'home' ? null : <Corner glyph={deep ? 'back' : 'home'} label={deep ? 'Back' : 'Back to the start'} disabled={!onScene} onPress={() => { hush(); onScene?.(back); }} />}
            <View style={{ flex: 1 }}>{child || ready ? <Word words={title} size={27} header lines={1} /> : null}</View>
            {page === 'learn' && deep ? <Speaker words={title} label={`Say: ${title.en}`} /> : null}
            {page === 'home' && onLeave ? <Corner glyph="lock" label="For parents" quiet onPress={onLeave} /> : null}
          </View>
          {/* A preview grows with its page: the parents' own page scrolls already. */}
          {preview ? <View style={padded} pointerEvents={onScene && around.includes(page) && !tracing ? 'auto' : 'none'}>{inside}</View> : <ScrollView key={`${page} ${open?.split('/').slice(0, 2).join()}`} scrollEnabled={!tracing} contentContainerStyle={padded}>{inside}</ScrollView>}
          {up ? <NextUp up={up} onSeen={() => { hush(); seen(); }} /> : null}
        </View>
        {over}
      </KidContext></AccentContext>
    </LookContext>
  );
}

const titles: Record<Exclude<Page, 'home'>, Words> = {
  learn: w('Learn', 'Aprender'), games: w('Games', 'Jugar'), real: w('For real', 'De verdad'), spanish: w('Español', 'Español'),
  wants: w('I’d like…', 'Me gustaría…'), points: w('My stars', 'Mis estrellas'), colouring: w('Draw', 'Dibujar'), video: w('Videos', 'Vídeos'), photo: w('Photos', 'Fotos'),
};
function titleOf({ page, open }: Scene, name = ''): Words {
  if (page === 'home') return name ? w(`Hello, ${name}`, `Hola, ${name}`) : w('Hello', 'Hola');
  const [topic, item] = (open ?? '').split('/');
  if (page === 'spanish') { const lesson = lessons.find((l) => l.id === topic); return lesson ? w(lesson.name, lesson.name) : titles.spanish; }
  if (page === 'learn') {
    if (topic === 'moon') return w('Tonight’s moon', 'La luna de esta noche');
    if (topic === 'letters') return !item ? w('Letters', 'Letras') : item.length === 1 ? w('Trace the letter', 'Repasa la letra') : w('Follow the road', 'Sigue la carretera');
    if (topic === 'motorbikes') return isBike(item) ? bikes[item].name : w('Motorbikes', 'Motos');
  }
  return titles[page];
}

/** Four sections to learn in, and under them what belongs to her own day. */
function Home({ childId, day, onOpen }: { childId: string; day: ReactNode; onOpen: (page: Exclude<Page, 'home'>) => void }) {
  const { width, height, wide } = useRoom();
  const stars = useBalance(childId);
  const cell = (id: Exclude<Page, 'home'>, glyph: Glyph, colour: number, words = titles[id]) => ({ id, words, glyph, colour, onPress: () => onOpen(id) });
  return (
    <View style={{ flexGrow: 1, justifyContent: wide ? 'space-evenly' : 'flex-start', gap: 18 }}>
      {day}
      <Honeycomb width={width} height={wide ? height * 0.46 : height * 0.5} least={wide ? 170 : 138} most={290} items={[cell('learn', 'learn', 0), cell('games', 'games', 4), cell('real', 'real', 1), cell('spanish', 'spanish', 2)]} />
      <Honeycomb width={width} height={wide ? height * 0.3 : height * 0.32} least={104} most={190} items={[
        cell('wants', 'today', 3, w('Today', 'Hoy')), cell('colouring', 'draw', 1), cell('video', 'video', 2), cell('photo', 'photo', 5), { ...cell('points', 'star', 3, w(`${stars} ${stars === 1 ? 'star' : 'stars'}`, `${stars} ${stars === 1 ? 'estrella' : 'estrellas'}`)), label: `My stars: ${stars}` },
      ]} />
    </View>
  );
}
