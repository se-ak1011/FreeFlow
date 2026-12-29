import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Field, Group, Segments, SwitchRow } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Moving, Press } from '@/components/motion';
import { Lock } from '@/components/premium';
import { moveTab } from '@/components/tabs';
import type { PageKey } from '@/components/templates';
import { Button, Card, Icon, List, Row, Screen, T, useAccent, useLook } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { pictureOf, pictures } from '@/features/calendar/picture';
import { ClockLooks } from '@/features/clock/live';
import { PartsChoice } from '@/features/day/view';
import { ShopChoice } from '@/features/fridge/choice';
import { useMyTabs } from '@/features/kids/use-tabs';
import { tick } from '@/lib/haptics';
import { hueOf, ownPalette, paint, placeOf, radius, readOwn, recipeOf, settled, space, standardStyle, strengths, styleOptions, type Recipe, type Style } from '@/theme';

type Page = 'cards' | 'home' | 'colours' | 'shapes' | 'tabs' | 'rest';

/** One part of what someone makes themselves. The list of them is under Personalised in Make it yours. All of it will belong to Premium. */
export default function Personal() {
  const page = useLocalSearchParams<{ page?: Page }>().page;
  return <Screen>{page === 'home' ? <HomePage /> : page === 'colours' ? <Colours /> : page === 'shapes' ? <Shapes /> : page === 'tabs' ? <TabPlaces /> : page === 'rest' ? <Rest /> : <Cards />}</Screen>;
}

/** Leads to each page, with its cards open to arrange, so that the result is there straight away. */
function Cards() {
  const { settings } = useSettings();
  const mine = useMyTabs(settings.style.tabOrder).filter((t) => t.area !== 'calendar' && t.area !== 'kids');
  const open = (path: string, page: PageKey, time?: string) => { tick(); router.dismissTo(`/${path}?arrange=${page}${time ? `&time=${time}` : ''}` as Href); };
  return (
    <Group title="Which page?" note="It opens the page, where you move, fold, colour, add or take away its cards.">
      <List>
        {mine.flatMap(({ area, title, icon }) => [
          <Row key={area} icon={icon} title={title} onPress={() => open(area, area === 'home' && settings.style.start !== 'cards' ? 'start' : area as PageKey, area === 'money' ? 'present' : undefined)} />,
          ...(area === 'money' ? [
            <Row key="future" icon="trending-up" title="Money, Future" onPress={() => open('money', 'future', 'future')} />,
            <Row key="generations" icon="users" title="Money, Generational" onPress={() => open('money', 'generations', 'generations')} />,
          ] : []),
        ])}
      </List>
    </Group>
  );
}

function HomePage() {
  const { settings, change } = useSettings();
  return (
    <>
      <Group title="What’s in your day" note="What you leave out stays in its space."><PartsChoice /></Group>
      <Group title="Cards instead">
        <List><SwitchRow icon="columns" title="Only my own cards on Home" detail="From every space, in your own order" on={settings.style.start === 'cards'} onChange={(on) => void change({ style: { ...settings.style, start: on ? 'cards' : 'picture' } })} /></List>
      </Group>
    </>
  );
}

function Colours() {
  const { settings, change } = useSettings();
  const now = settled(settings.palette, settings.style);
  const own = readOwn(now.palette);
  const set = (recipe: Recipe) => void change({ palette: ownPalette(recipe), style: now.style });
  if (own) return <OwnPalette recipe={own} onChange={set} />;
  return (
    <Group title="Your own colours">
      <T>Start from the colours you have now, and choose three of your own. The app keeps everything readable.</T>
      <Button premium kind="soft" icon="droplet" label="Make my own colours" onPress={() => { tick(); set(recipeOf(now.palette)); }} />
    </Group>
  );
}

const Dots = ({ of }: { of: string[] }) => <View style={{ flexDirection: 'row', gap: 6 }}>{of.map((color, i) => <View key={i} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color }} />)}</View>;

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
    <Group title="The three colours">
      <Card>
        <Lock corner />
        <Dots of={recipe.hues.map((h) => paint(mode === 'dark' ? '#B79CEB' : '#6A4CAF', h, recipe.strength))} />
        <Segments label="Which colour?" options={slots} value={slot} onChange={(s) => { setSlot(s); setCode(''); }} />
        <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {hues.map((h) => (
            <Press key={h} accessibilityRole="radio" accessibilityLabel={`Colour ${h / 15 + 1} of ${hues.length}`} accessibilityState={{ checked: h === nearest }} aria-checked={h === nearest}
              onPress={() => { tick(); set(h); }} style={[styles.swatch, { borderColor: h === nearest ? colors.ink : 'transparent' }]}>
              <View style={[styles.swatchFill, { backgroundColor: paint('#9A7FD0', h, recipe.strength) }]} />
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
  const now = settled(settings.palette, settings.style);
  return shapes.map(({ key, label }) => (
    <Group key={key} title={label}>
      <Tiles<string> name={label} options={styleOptions[key]} value={now.style[key] ?? standardStyle[key]} draw={(value) => <Sketch of={key} value={value} />}
        onChange={(value) => void change({ palette: now.palette, style: { ...now.style, [key]: value } as Style })} />
    </Group>
  ));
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

function Rest() {
  const { settings } = useSettings();
  return (
    <>
      <CalendarLook of="calendar" title="Calendar" />
      {settings.business ? <CalendarLook of="work" title="Business calendar" /> : null}
      <Group title="Clock"><ClockLooks titled /></Group>
      <ShopChoice />
    </>
  );
}

const useStyles = themed((colors) => ({
  phone: { width: 40, height: 58, borderRadius: 8, borderWidth: 2, overflow: 'hidden', backgroundColor: colors.surface },
  tabRow: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 44 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: space.s, paddingHorizontal: 2, borderRadius: radius.s, borderWidth: 2.5, borderColor: colors.surface, backgroundColor: colors.surface },
  sketch: { width: 48, height: 36, borderRadius: 6, overflow: 'hidden' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatchFill: { width: 27, height: 27, borderRadius: 14 },
}));
