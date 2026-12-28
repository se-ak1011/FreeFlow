import { useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { BoardCard, Item } from '@/components/board';
import { Chips, Field, Group, Segments, SwitchRow } from '@/components/forms';
import { LookContext, themed, useColors } from '@/components/look';
import { Moving, Press, Waves } from '@/components/motion';
import { Lock } from '@/components/premium';
import { ClockLooks } from '@/features/clock/live';
import { ShopChoice } from '@/features/fridge/choice';
import { moveTab } from '@/components/tabs';
import { useMyTabs } from '@/features/kids/use-tabs';
import { Button, Card, Icon, List, Row, Screen, T, useAccent, useLook } from '@/components/ui';
import { Habits } from '@/features/account/habits';
import { PageLook, PageLooks } from '@/features/account/page-looks';
import { useCouple, useSettings } from '@/features/account/session';
import { pictureOf, pictures } from '@/features/calendar/picture';
import { RingChoice } from '@/features/day/rings-view';
import { topOf, tops, type Top, isClock } from '@/features/day/tops';
import { useWhose } from '@/features/day/use-day';
import { tick } from '@/lib/haptics';
import type { PersonalSettings } from '@/lib/types';
import { hueOf, included, letterings, makeLook, ownPalette, paint, palettes, placeOf, radius, readOwn, readyMade, recipeOf, space, standardStyle, strengths, styleOptions, type Recipe, type Style } from '@/theme';

type Page = 'home' | 'ready' | 'colours' | 'lettering' | 'layout' | 'habits';
const pages: { value: Page; label: string }[] = [
  { value: 'home', label: 'Home' }, { value: 'ready', label: 'Styles' }, { value: 'colours', label: 'Colours' }, { value: 'lettering', label: 'Fonts' }, { value: 'layout', label: 'Pages and tabs' }, { value: 'habits', label: 'How it works' },
];

/** Everything about how the app looks and behaves, in one place. */
export default function YourLook() {
  const { partner } = useCouple();
  const asked = useLocalSearchParams<{ page?: string }>().page;
  const [page, setPage] = useState<Page>(pages.find((p) => p.value === asked)?.value ?? 'home');
  const looks = page === 'ready' || page === 'colours' || page === 'lettering';
  return (
    <Screen>
      <Chips options={pages} value={page} onChange={setPage} />
      {looks ? <><Preview /><ModeChoice /></> : null}
      {page === 'home' ? <HomePage /> : page === 'ready' ? <><ReadyMade /><Shapes /></> : page === 'colours' ? <Colours /> : page === 'lettering' ? <Letters /> : page === 'layout' ? <Pages /> : <Habits />}
      <T kind="small" style={{ textAlign: 'center' }}>{partner ? `Only your own app changes. ${partner.display_name} picks their own look.` : 'Only your own app changes.'}</T>
    </Screen>
  );
}

/** Black or light: the colours adapt, and everything else stays as it is. */
function ModeChoice() {
  const { settings, change } = useSettings();
  return <Segments label="Background" options={styleOptions.mode} value={settings.style.mode ?? standardStyle.mode} onChange={(mode) => void change({ style: { ...settings.style, mode } })} />;
}

/** A small page that shows every change at once. */
function Preview() {
  const styles = useStyles();
  const { me } = useCouple();
  const { planColors, corner, gap, header } = useLook();
  const accent = useAccent();
  const light = header === 'light';
  return (
    <View style={[styles.sample, { borderRadius: corner, backgroundColor: accent.page }]} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={{ backgroundColor: light ? undefined : accent.fill, padding: space.m, paddingBottom: header === 'straight' ? space.m : 2 }}>
        <T kind="title" size={24} color={light ? undefined : '#FFFFFF'} numberOfLines={1}>Morning, {me.display_name}</T>
      </View>
      {light || header === 'straight' ? null : <Waves accent={accent} still={header === 'still'} />}
      <View style={{ padding: space.m, gap }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>{Object.values(planColors).map((c, i) => <View key={i} style={{ flex: 4 - i, height: 10, borderRadius: 4, backgroundColor: c.fill }} />)}</View>
        <View style={{ flexDirection: 'row', gap }}>
          <View style={{ flex: 1 }}><BoardCard title="To-do list" icon="check-square" tone="violet"><Item title="Buy flowers" check="" onCheck={() => {}} /></BoardCard></View>
          <View style={{ flex: 1 }}><BoardCard title="Coming up" icon="calendar" tone="periwinkle"><Item title="Coffee, 10:00" /></BoardCard></View>
        </View>
      </View>
    </View>
  );
}

type Picked = Pick<PersonalSettings, 'palette' | 'lettering' | 'style'>;
const pickOne = <V,>(options: readonly V[], not?: V) => { const others = options.filter((o) => o !== not); return others[Math.floor(Math.random() * others.length)]; };

function ReadyMade() {
  const styles = useStyles();
  const { settings, change } = useSettings();
  const [before, setBefore] = useState<Picked | null>(null);
  const wear = (next: Picked) => {
    tick();
    setBefore(before ?? { palette: settings.palette, lettering: settings.lettering, style: settings.style });
    // Only how things look changes. Where your tabs are is a habit, and text size a need: those stay, like everything else.
    const { mode: _mode, header: _header, cards: _cards, corners: _corners, spacing: _spacing, titles: _titles, ...stays } = settings.style;
    void change({ ...next, style: { ...next.style, ...stays } });
  };
  const surprise = () => wear({
    palette: pickOne(palettes.map((p) => p.value), settings.palette),
    lettering: pickOne(letterings.map((l) => l.value), settings.lettering),
    // So does whether things move.
    style: {
      ...settings.style, titles: undefined, corners: pickOne(styleOptions.corners).value, cards: pickOne(styleOptions.cards).value,
    },
  });
  return (
    <Group title="A whole style in one tap">
      {[readyMade.slice(0, 2), readyMade.slice(2)].map((some, i) => (
        <View key={i} style={{ gap: space.s }}>
          {i ? <Premium /> : null}
          <View style={styles.options}>
            {some.map((r) => (
              <LookContext key={r.label} value={makeLook(r)}>
                <ReadyTile label={r.label} about={r.about} premium={i > 0} onPress={() => wear({ palette: r.palette, lettering: r.lettering, style: r.style })} />
              </LookContext>
            ))}
          </View>
        </View>
      ))}
      <Button premium kind="soft" icon="shuffle" label="Surprise me" onPress={surprise} />
      {before ? <Button kind="plain" icon="rotate-ccw" label="Go back to what I had" onPress={() => { void change(before); setBefore(null); }} /> : null}
      <T kind="small">You can change every part afterwards. Your cards and tabs stay where you put them.</T>
    </Group>
  );
}

/** Above what will belong to the paid plan. Nothing is locked yet. */
function Premium() {
  const accent = useAccent();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.s }}>
      <Icon name="lock" size={14} color={accent.strong} />
      <T kind="label" color={accent.strong}>Premium</T>
    </View>
  );
}

function ReadyTile({ label, about, premium, onPress }: { label: string; about: string; premium: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { accents, corner } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${label}: ${about}`} accessibilityHint={premium ? 'Premium' : undefined} onPress={onPress} style={[styles.option, { flexBasis: '42%', borderRadius: corner }, accents.home.glaze, { borderColor: accents.home.soft }]}>
      {premium ? <Lock corner color={accents.home.strong} /> : null}
      <Dots of={[accents.home.strong, accents.calendar.strong, accents.us.strong]} />
      <T kind="heading" size={19} color={accents.home.strong} accessibilityRole="none">{label}</T>
      <T kind="small" size={12.5} style={{ textAlign: 'center' }}>{about}</T>
    </Press>
  );
}

const Dots = ({ of }: { of: string[] }) => {
  const styles = useStyles();
  return (
  <View style={{ flexDirection: 'row' }}>{of.map((color, i) => <View key={i} style={[styles.dot, { backgroundColor: color, marginLeft: i ? -8 : 0 }]} />)}</View>
);
};

function Colours() {
  const styles = useStyles();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const own = readOwn(settings.palette);
  const { mode } = useLook();
  const samples = useMemo(() => palettes.map((p) => ({ ...p, look: makeLook({ palette: p.value, style: { mode } }) })), [mode]);
  const tile = (on: boolean) => [styles.option, { flexBasis: '28%' as const }, on && { borderColor: accent.strong }];
  return (
    <>
      <Group title="Palettes">
        <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Palettes">
          {samples.map(({ value, label, look }) => {
            const on = settings.palette === value;
            return (
              <Fragment key={value}>
              <Press accessibilityRole="radio" accessibilityLabel={label} accessibilityHint={value === included.palette ? undefined : 'Premium'} accessibilityState={{ checked: on }} aria-checked={on}
                onPress={() => { tick(); void change({ palette: value }); }} style={tile(on)}>
                {value === included.palette ? null : <Lock corner small />}
                <Dots of={[look.accents.home.strong, look.accents.calendar.strong, look.accents.us.strong]} />
                <T kind="label" size={13.5} style={{ textAlign: 'center' }}>{label}</T>
              </Press>
              {value === included.palette ? <View style={{ flexBasis: '100%' }}><Premium /></View> : null}
              </Fragment>
            );
          })}
        </View>
        {own ? null : <Button premium kind="soft" icon="droplet" label="Make my own palette" onPress={() => { tick(); void change({ palette: ownPalette(recipeOf(settings.palette)) }); }} />}
      </Group>
      {own ? <OwnPalette recipe={own} onChange={(recipe) => void change({ palette: ownPalette(recipe) })} /> : null}
    </>
  );
}

const hues = Array.from({ length: 24 }, (_, i) => i * 15);
const slots = [{ value: 0, label: 'Main' }, { value: 1, label: 'Second' }, { value: 2, label: 'Third' }] as const;

/** Three colours of someone's choice. Only hue and strength are theirs: the app sets how light or dark, so text stays readable. */
function OwnPalette({ recipe, onChange }: { recipe: Recipe; onChange: (recipe: Recipe) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { mode } = useLook();
  const [slot, setSlot] = useState<0 | 1 | 2>(0);
  const [code, setCode] = useState('');
  const now = recipe.hues[slot];
  const set = (hue: number) => onChange({ ...recipe, hues: recipe.hues.map((h, i) => (i === slot ? hue : h)) as Recipe['hues'] });
  const nearest = hues.reduce((a, b) => (Math.abs(((b - now + 540) % 360) - 180) < Math.abs(((a - now + 540) % 360) - 180) ? b : a));
  const found = hueOf(code);
  const wrong = code.replace('#', '').trim().length >= 6 && found === null;
  return (
    <Group title="My own palette">
      <Card>
        <Lock corner />
        <Dots of={recipe.hues.map((h) => paint(mode === 'dark' ? '#C3A3FF' : '#6C39BD', h, recipe.strength))} />
        <Segments label="Which colour?" options={slots} value={slot} onChange={(s) => { setSlot(s); setCode(''); }} />
        <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {hues.map((h) => (
            <Press key={h} accessibilityRole="radio" accessibilityLabel={`Colour ${h / 15 + 1} of ${hues.length}`} accessibilityState={{ checked: h === nearest }} aria-checked={h === nearest}
              onPress={() => { tick(); set(h); }} style={[styles.swatch, { borderColor: h === nearest ? colors.ink : 'transparent' }]}>
              <View style={[styles.swatchFill, { backgroundColor: paint('#9A5CE0', h, recipe.strength) }]} />
            </Press>
          ))}
        </View>
        <Segments label="How strong?" options={strengths} value={strengths.find((s) => s.value === recipe.strength)?.value ?? 1} onChange={(strength) => onChange({ ...recipe, strength })} />
        <Field label="Or type a colour code" hint="The app picks how light or dark it gets, so that everything stays readable." placeholder="#4F7CAC" value={code} autoCapitalize="characters" autoCorrect={false} maxLength={7}
          onChangeText={(text) => { setCode(text); const hue = hueOf(text); if (hue !== null && text.replace('#', '').length === 6) set(hue); }} />
        {wrong ? <T kind="small" color={colors.danger}>That is a grey or not a colour code. For greys, choose “Whisper” above.</T> : null}
      </Card>
    </Group>
  );
}

const groups = [
  { value: 'hand', label: 'Like handwriting' }, { value: 'friendly', label: 'Friendly' }, { value: 'easy', label: 'Easy to read' }, { value: 'work', label: 'For work' },
];
type Where = 'text' | 'titles' | 'work';

function Letters() {
  const styles = useStyles();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const [where, setWhere] = useState<Where>('text');
  const chosen = where === 'text' ? settings.lettering : where === 'titles' ? settings.style.titles : settings.work_lettering;
  const free = where === 'work' ? included.work : included.lettering;
  // The ones that are easy to read are a need, not a taste, so they are free too.
  const isFree = (l: (typeof letterings)[number]) => l.value === free || l.style === 'easy';
  const [easy, taste] = [groups.filter((g) => g.value === 'easy'), groups.filter((g) => g.value !== 'easy')];
  const choose = (value?: string) => {
    tick();
    if (where === 'titles') void change({ style: { ...settings.style, titles: value } });
    else void change(where === 'text' ? { lettering: value! } : { work_lettering: value! });
  };
  return (
    <Group title="Where and how big">
      <Chips options={[{ value: 'text' as Where, label: 'Everything' }, { value: 'titles' as Where, label: 'Only titles' }, ...(settings.business ? [{ value: 'work' as Where, label: 'Business and Tax pot' }] : [])]}
        value={where} onChange={setWhere} />
      {where === 'titles' && settings.style.titles ? <Button kind="soft" small label="Same as the text" onPress={() => choose(undefined)} /> : null}
      <Segments label="Size" options={styleOptions.text} value={settings.style.text ?? standardStyle.text} onChange={(text) => void change({ style: { ...settings.style, text } })} />
      {[{ value: 'free', label: '' }, ...easy, ...taste].map((g) => (
        <View key={g.value} style={{ gap: space.s }}>
          {g.value === taste[0].value ? <Premium /> : null}
          {g.label ? <T kind="label">{g.label}</T> : null}
          <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={g.label || 'Lettering'}>
            {letterings.filter((l) => (l.value === free ? 'free' : l.style) === g.value).map((l) => {
              const on = chosen === l.value;
              return (
                <Press key={l.value} accessibilityRole="radio" accessibilityLabel={l.label} accessibilityHint={isFree(l) ? undefined : 'Premium'} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => choose(l.value)}
                  style={[styles.option, on && { borderColor: accent.strong }]}>
                  {isFree(l) ? null : <Lock corner />}
                  <T style={{ fontFamily: l.heading, fontSize: 24 * l.headingScale, lineHeight: Math.ceil(24 * l.headingScale * l.headingLine) }}>Hey!</T>
                  <T style={{ fontFamily: l.body, fontSize: 14 * l.bodyScale, lineHeight: Math.ceil(14 * l.bodyScale * l.bodyLine) }}>{l.label}</T>
                </Press>
              );
            })}
          </View>
        </View>
      ))}
    </Group>
  );
}

/** Little drawings of a phone, to see at a glance where the tabs go. */
function Phone({ place, color, soft }: { place: Place; color: string; soft: string }) {
  const styles = useStyles();
  const side = place === 'left' || place === 'right';
  const dots = Array.from({ length: place === 'grouped' ? 3 : 5 }, (_, i) => {
    const size = place === 'home' ? (i === 2 ? 9 : 3.5) : place === 'grouped' ? 9 : 4;
    return <View key={i} style={{ width: size, height: place === 'home' ? size : 4, borderRadius: size / 2, backgroundColor: color }} />;
  });
  return (
    <View style={[styles.phone, { borderColor: color, flexDirection: side ? 'row' : 'column', justifyContent: place === 'right' || !side ? 'flex-end' : 'flex-start' }]}>
      {place === 'menu' ? (
        <View style={{ margin: 4, gap: 2.5 }}>{[0, 1, 2].map((i) => <View key={i} style={{ width: 12, height: 2.5, borderRadius: 1, backgroundColor: color }} />)}</View>
      ) : <View style={{ backgroundColor: soft, padding: 4, alignItems: 'center', justifyContent: 'space-evenly', flexDirection: side ? 'column' : 'row' }}>{dots}</View>}
    </View>
  );
}

type Place = NonNullable<Style['tabs']>;
const explain: Record<Place, string> = {
  home: 'Home in the middle, with you and the family on the left and business on the right.',
  all: 'Every tab along the bottom.',
  grouped: 'Fewer buttons at the bottom. Together holds Household, Money and what else you share. Work holds Business and Tax pot.',
  left: 'Down the left side. Pages get a little narrower.',
  right: 'Down the right side. Pages get a little narrower.',
  menu: 'Three lines in the corner that open the menu. The page gets all the space.',
};

function TabPlaces() {
  const colors = useColors();
  const styles = useStyles();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const { style } = settings;
  const [ordering, setOrdering] = useState(false);
  const place = placeOf(style);
  const list = useMyTabs(style.tabOrder);
  const set = (values: Style) => { tick(); void change({ style: { ...style, ...values } }); };
  return (
    <Group title="Where your tabs are" note={explain[place]}>
      <Tiles name="Tabs" options={styleOptions.tabs} value={place} onChange={(tabs) => set({ tabs })} draw={(v) => <Phone place={v} color={accent.strong} soft={accent.soft} />} />
      <List>
        {place === 'menu' ? null : <SwitchRow title="Names under the icons" on={style.tabNames ?? true} onChange={(tabNames) => set({ tabNames })} />}
        <Row title="Order" detail={ordering ? undefined : list.map((t) => t.title).join(', ')} onPress={() => { tick(); setOrdering(!ordering); }} right={<Icon name={ordering ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />} />
        {ordering ? list.map((t, i) => (
          <Moving key={t.area}>
            <View style={styles.tabRow}>
              <Icon name={t.icon} size={18} color={accent.strong} />
              <T style={{ flex: 1 }}>{t.title}</T>
              {([-1, 1] as const).map((step) => {
                const end = i === (step < 0 ? 0 : list.length - 1);
                return (
                  <Press key={step} accessibilityRole="button" accessibilityLabel={`Move ${t.title} ${step < 0 ? 'up' : 'down'}`} accessibilityState={{ disabled: end }} disabled={end}
                    onPress={() => set({ tabOrder: moveTab(list, t.area, step) })} style={[styles.arrow, { opacity: end ? 0.25 : 1 }]}>
                    <Icon name={step < 0 ? 'arrow-up' : 'arrow-down'} size={18} color={accent.strong} />
                  </Press>
                );
              })}
            </View>
          </Moving>
        )) : null}
        {ordering && style.tabOrder ? <Button small kind="plain" label="Usual order" onPress={() => set({ tabOrder: undefined })} /> : null}
      </List>
    </Group>
  );
}

/** Options in one row, each with a little drawing of what it does. */
function Tiles<V extends string>({ name, options, value, onChange, draw }: { name: string; options: readonly { value: V; label: string }[]; value: V; onChange: (value: V) => void; draw: (value: V) => ReactNode }) {
  const styles = useStyles();
  const accent = useAccent();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={name}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Press key={o.value} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(o.value); }}
            style={[styles.tile, options.length > 5 && { flexGrow: 1, flexShrink: 1, flexBasis: '30%' }, on && { borderColor: accent.strong }]}>
            {draw(o.value)}
            <T strong={on} size={12} style={{ textAlign: 'center' }}>{o.label}</T>
          </Press>
        );
      })}
    </View>
  );
}

const starts: Record<NonNullable<Style['start']>, string> = {
  picture: 'Your day, and every space around it in its own colour. Tap one to unfold it.', lines: 'Every space on one line. Tap one to unfold it.', notes: 'Every space on a sticky note. Tap one to unfold it.', cards: 'The cards you choose yourself, from every space.',
};

/** Little drawings of what Home can look like. */
function HomeSketch({ value }: { value: NonNullable<Style['start']> }) {
  const styles = useStyles();
  const { strong, soft } = useAccent();
  const box = (key: number, style: ViewStyle) => <View key={key} style={[{ backgroundColor: key % 2 ? soft : strong, borderRadius: 3 }, style]} />;
  if (value === 'picture') return <View style={[styles.home, { alignItems: 'center', justifyContent: 'center', gap: 1 }]}>{[2, 3, 2].map((n, r) => <View key={r} style={{ flexDirection: 'row', gap: 2 }}>{Array.from({ length: n }, (_, i) => box(r + i, { width: 15, height: 15, borderRadius: 5 }))}</View>)}</View>;
  if (value === 'lines') return <View style={[styles.home, { gap: 3 }]}>{[0, 1, 2, 3].map((i) => box(i, { flex: 1 }))}</View>;
  return (
    <View style={[styles.home, { flexDirection: 'row', gap: 4 }]}>
      {[0, 1].map((side) => (
        <View key={side} style={{ flex: 1, gap: 4 }}>{[0, 1].map((i) => box(side + i, value === 'notes' ? { flex: 1, borderBottomRightRadius: 9, transform: [{ rotate: `${side + i === 1 ? 4 : -4}deg` }] } : { flex: side === i ? 2 : 1 }))}</View>
      ))}
    </View>
  );
}

function HomeLooks() {
  const { settings, change } = useSettings();
  const value = settings.style.start ?? standardStyle.start;
  return (
    <Group title="What Home looks like" note={starts[value]}>
      <Tiles name="Home" options={styleOptions.start} value={value} onChange={(start) => void change({ style: { ...settings.style, start } })} draw={(v) => <HomeSketch value={v} />} />
    </Group>
  );
}

type Shape = 'header' | 'cards' | 'corners' | 'spacing';
const shapes: { key: Shape; label: string }[] = [
  { key: 'header', label: 'Top of each page' }, { key: 'cards', label: 'Cards' }, { key: 'corners', label: 'Corners' }, { key: 'spacing', label: 'Space between things' },
];
const roundness: Record<string, number> = { square: 1, soft: 6, round: 13, extra: 22 };
const gaps: Record<string, number> = { compact: 2, normal: 5, roomy: 9 };

/** Little drawings of what each shape does. */
function Sketch({ of, value }: { of: Shape; value: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { strong, fill, soft, wave } = useAccent();
  if (of === 'header') {
    const wavy = value === 'waves' || value === 'still';
    return (
      <View style={[styles.sketch, { backgroundColor: soft }]}>
        {value === 'light' ? <View style={{ margin: 7, width: 22, height: 4, borderRadius: 2, backgroundColor: strong }} /> : (
          <Svg width={48} height={36}>
            {value === 'waves' ? <Path d="M0 0 V20 q12 10 24 0 t24 0 V0 Z" fill={wave} /> : null}
            <Path d={wavy ? 'M0 0 V16 q12 -8 24 0 t24 0 V0 Z' : 'M0 0 H48 V16 H0 Z'} fill={fill} />
          </Svg>
        )}
      </View>
    );
  }
  if (of === 'cards') {
    return (
      <View style={[styles.sketch, { padding: 7, backgroundColor: value === 'colour' ? undefined : value === 'white' ? soft : undefined }]}>
        <View style={{ flex: 1, borderRadius: 6, backgroundColor: value === 'colour' ? soft : colors.surface, borderWidth: value === 'outline' ? 2 : 0, borderColor: strong, justifyContent: 'center', paddingHorizontal: 5 }}>
          <View style={{ width: 16, height: 4, borderRadius: 2, backgroundColor: strong }} />
        </View>
      </View>
    );
  }
  if (of === 'corners') return <View style={styles.sketch}><View style={{ position: 'absolute', left: 8, top: 5, width: 60, height: 60, borderWidth: 3, borderColor: strong, borderRadius: roundness[value], backgroundColor: soft }} /></View>;
  return <View style={[styles.sketch, { justifyContent: 'center', gap: gaps[value] }]}>{[0, 1, 2].map((i) => <View key={i} style={{ height: 6, marginHorizontal: 6, borderRadius: 2, backgroundColor: strong }} />)}</View>;
}

function Shapes() {
  const { settings, change } = useSettings();
  return shapes.map(({ key, label }) => (
    <Group key={key} title={label}>
      <Tiles<string> name={label} options={styleOptions[key]} value={settings.style[key] ?? standardStyle[key]} draw={(value) => <Sketch of={key} value={value} />}
        onChange={(value) => void change({ style: { ...settings.style, [key]: value } as Style })} />
    </Group>
  ));
}

const at = (degrees: number, r: number) => [24 + r * Math.sin((degrees * Math.PI) / 180), 24 - r * Math.cos((degrees * Math.PI) / 180)] as const;
/** Little drawings of what can be at the top of Home. */
function TopSketch({ value }: { value: Top }) {
  const { accents, colors } = useLook();
  const four = [accents.me, accents.us, accents.household, accents.business].map((a) => a.strong);
  return (
    <Svg width={48} height={48}>
      {value === 'ring' ? <><Circle cx={24} cy={24} r={18} fill="none" stroke={accents.home.soft} strokeWidth={8} />{([[20, 80], [100, 130], [165, 235], [275, 315]] as const).map(([a, b], i) => { const [[x, y], [p, q]] = [at(a, 18), at(b, 18)]; return <Path key={a} d={`M${x} ${y}A18 18 0 0 1 ${p} ${q}`} fill="none" stroke={four[i]} strokeWidth={7} />; })}</> : null}
      {value === 'rings' ? <>{four.map((c, i) => <Circle key={c} cx={24} cy={24} r={6.5 + i * 5} fill="none" stroke={c} strokeWidth={3.4} />)}<Line x1={24} y1={24} x2={at(40, 23)[0]} y2={at(40, 23)[1]} stroke={colors.ink} strokeWidth={2} strokeLinecap="round" /></> : null}
      {value === 'arch' ? <><Path d="M4 36A20 20 0 0 1 44 36" fill="none" stroke={four[2]} strokeWidth={3.4} strokeLinecap="round" /><Circle cx={34} cy={19} r={5.5} fill={four[0]} /></> : null}
      {value === 'road' ? <><Path d="M5 9H33a8 7.5 0 0 1 0 15H15a8 7.5 0 0 0 0 15H43" fill="none" stroke={accents.home.soft} strokeWidth={6} strokeLinecap="round" />{([[8, 9], [26, 9], [30, 24], [14, 24], [22, 39], [40, 39]] as const).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3.6} fill={four[i % 4]} />)}</> : null}
      {value === 'wheel' ? Array.from({ length: 10 }, (_, i) => { const [[a, b], [c, d], [e, f], [g, h]] = [at(i * 36 + 3, 10), at(i * 36 + 3, 22), at(i * 36 + 33, 22), at(i * 36 + 33, 10)]; return <Path key={i} d={`M${a} ${b}L${c} ${d}A22 22 0 0 1 ${e} ${f}L${g} ${h}A10 10 0 0 0 ${a} ${b}Z`} fill={i % 3 === 1 ? accents.home.soft : four[i % 4]} />; }) : null}
      {value === 'wall' ? Array.from({ length: 8 }, (_, i) => <Rect key={i} x={3 + (i % 4) * 11} y={i < 4 ? 4 : 25} width={9} height={19} rx={3} fill={i % 3 === 1 ? accents.home.soft : four[i % 4]} />) : null}
    </Svg>
  );
}

/** Everything about Home. */
function HomePage() {
  const { settings, change } = useSettings();
  const { whose, choose, options } = useWhose();
  const top = topOf(settings.style.top);
  const own = (settings.style.start ?? standardStyle.start) === 'cards';
  return (
    <>
      <Group title="At the top of Home" note={tops.find((t) => t.value === top)!.about}>
        <Tiles name="At the top of Home" options={tops} value={top} onChange={(value) => void change({ style: { ...settings.style, top: value } })} draw={(value) => <TopSketch value={value} />} />
        {options && top === 'arch' ? <Segments label="Whose day?" options={options} value={whose} onChange={choose} /> : null}
        {isClock(top) ? <><T kind="small">{top === 'ring' ? 'What’s on the ring' : 'Which rings you see'}</T><RingChoice /></> : null}
      </Group>
      <HomeLooks />
      <Group title={own ? 'Start your mix from' : 'In which order'}>
        {own ? <PageLook key="home" page="home" title="Home" href="/home" own={false} /> : <PageLook key="start" page="start" title="Home" href="/home" />}
      </Group>
    </>
  );
}

const spans = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'pictures', label: 'Pictures' }] as const;
/** The calendar at home, or the one of the businesses. */
function CalendarLook({ of, title }: { of: 'calendar' | 'work'; title: string }) {
  const { settings, change } = useSettings();
  const now = settings.style[of];
  const set = (values: Partial<NonNullable<Style['work']>>) => void change({ style: { ...settings.style, [of]: { ...now, ...values } } });
  return (
    <Group title={title}>
      <Segments label="Opens with" options={spans} value={now?.view ?? 'month'} onChange={(view) => set({ view })} />
      <Segments label="Two weeks as a picture" options={pictures} value={pictureOf(now?.picture)} onChange={(picture) => set({ picture })} />
    </Group>
  );
}

/** The tabs, and everything about the other pages. */
function Pages() {
  const { settings } = useSettings();
  return (
    <>
      <TabPlaces />
      <PageLooks />
      <CalendarLook of="calendar" title="Calendar" />
      {settings.business ? <CalendarLook of="work" title="Business calendar" /> : null}
      <Group title="Clock"><ClockLooks titled /></Group>
      <ShopChoice />
    </>
  );
}

const useStyles = themed((colors) => ({
  sample: { overflow: 'hidden', pointerEvents: 'none', borderWidth: 1, borderColor: colors.line },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  option: { flexGrow: 1, flexBasis: '28%', minHeight: 84, padding: space.s, gap: space.xs, borderRadius: radius.m, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.surface },
  phone: { width: 40, height: 58, borderRadius: 8, borderWidth: 2, overflow: 'hidden', backgroundColor: colors.surface },
  tabRow: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: space.s, paddingHorizontal: 2, borderRadius: radius.s, borderWidth: 2.5, borderColor: colors.surface, backgroundColor: colors.surface },
  home: { width: 52, height: 52, padding: 2 },
  sketch: { width: 48, height: 36, borderRadius: 6, overflow: 'hidden' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatchFill: { width: 27, height: 27, borderRadius: 14 },
}));
