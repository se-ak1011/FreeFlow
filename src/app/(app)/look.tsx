import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BoardCard, Item } from '@/components/board';
import { Chips, Group, Segments } from '@/components/forms';
import { themed } from '@/components/look';
import { Press, Waves } from '@/components/motion';
import { Lock } from '@/components/premium';
import { Button, Icon, List, Row, Screen, T, useAccent, useLook } from '@/components/ui';
import { MigraineSwitch } from '@/features/account/migraine';
import { useCouple, useSettings } from '@/features/account/session';
import { shapeOf } from '@/features/day/pieces';
import { RingChoice, useWorkRing } from '@/features/day/ring-choice';
import { homeTop } from '@/features/day/home-top';
import { tops, type Top } from '@/features/day/tops';
import { hexagon } from '@/features/spaces/orbit';
import { tick } from '@/lib/haptics';
import { included, letterings, makeLook, palettes, radius, settled, space, standardStyle, styleOptions } from '@/theme';

type Page = 'home' | 'colours' | 'lettering' | 'personal';
const pages: { value: Page; label: string; premium?: boolean }[] = [{ value: 'home', label: 'Home' }, { value: 'colours', label: 'Colours' }, { value: 'lettering', label: 'Fonts' }, { value: 'personal', label: 'Personalised', premium: true }];

/** How the app looks: what is ready-made, and under Personalised what someone makes themselves. */
export default function YourLook() {
  const { partner } = useCouple();
  const asked = useLocalSearchParams<{ page?: string }>().page;
  const ring = useWorkRing();
  const [page, setPage] = useState<Page>(pages.find((p) => p.value === asked)?.value ?? 'home');
  return (
    <Screen>
      <Chips options={pages} value={page} onChange={setPage} />
      {page === 'home' ? <><HomeLayout />{ring.asks ? <Group title="Business on the clock" note="It always has its own shape on Home. A ring shows its to-dos and events at their time."><RingChoice /></Group> : null}</>
        : page === 'colours' ? <Colours /> : page === 'lettering' ? <><Preview /><Letters /></> : <Personalised />}
      <T kind="small" style={{ textAlign: 'center' }}>{partner ? `Only your own app changes. ${partner.display_name} picks their own look.` : 'Only your own app changes.'}</T>
    </Screen>
  );
}

const parts = [
  { page: 'cards', title: 'Cards on each page', detail: 'Move, fold, colour, add or take away', icon: 'columns' }, { page: 'home', title: 'What’s on Home', detail: 'What’s in your day, or your own cards', icon: 'grid' },
  { page: 'colours', title: 'Your own colours', detail: 'Three of your own', icon: 'droplet' }, { page: 'shapes', title: 'Shapes', detail: 'Tops, cards, corners and space', icon: 'square' },
  { page: 'tabs', title: 'Tabs', detail: 'Where they are, and in which order', icon: 'layout' }, { page: 'rest', title: 'Calendar, clock and shopping', detail: 'What they open with', icon: 'clock' },
] as const;

/** Everything someone makes themselves. It will belong to Premium. */
function Personalised() {
  return (
    <View style={{ gap: space.s }}>
      <Premium />
      <List>{parts.map((p) => <Row key={p.page} icon={p.icon} title={p.title} detail={p.detail} href={`/personal?page=${p.page}`} />)}</List>
    </View>
  );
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

/** The palettes, each on a dark or a light background. */
function Colours() {
  const styles = useStyles();
  const { settings, change } = useSettings();
  const accent = useAccent();
  const { mode, calm } = useLook();
  const now = settled(settings.palette, settings.style);
  const samples = useMemo(() => palettes.map((p) => ({ ...p, look: makeLook({ palette: p.value, style: { mode, migraine: calm } }) })), [mode, calm]);
  return (
    <Group title="Colours" note={samples.find((p) => p.value === now.palette)?.about ?? 'Your own colours'}>
      <Segments label="Background" options={styleOptions.mode} value={settings.style.mode ?? standardStyle.mode} onChange={(mode) => void change({ style: { ...settings.style, mode } })} />
      <MigraineSwitch />
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Colours">
        {samples.map(({ value, label, look: { accents, colors } }) => {
          const on = now.palette === value;
          return (
            <Press key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); void change({ palette: value, style: now.style }); }}
              style={[styles.option, { flexBasis: '42%', backgroundColor: accents.home.page, borderColor: on ? accent.strong : colors.line, gap: 9 }]}>
              <View style={{ flexDirection: 'row', gap: 4 }}>{[accents.me, accents.us, accents.household, accents.business].map((a) => <View key={a.area} style={{ width: 16, height: 26, borderRadius: 4, borderWidth: 1, borderColor: a.edge, backgroundColor: a.piece }} />)}</View>
              <View style={{ width: 56, height: 16, borderRadius: 8, backgroundColor: accents.home.fill }} />
              <T kind="label" size={13.5} color={colors.ink} style={{ textAlign: 'center' }}>{label}</T>
            </Press>
          );
        })}
      </View>
    </Group>
  );
}

/** Little drawings of how Home can be laid out. */
function HomeSketch({ value }: { value: Top }) {
  const { accents, colors } = useLook();
  const { fill, piece } = accents.home;
  const ring = (r: number, color: string, wide: number) => <Circle key={r} cx={32} cy={value === 'honeycomb' ? 22 : 36} r={r} fill="none" stroke={color} strokeWidth={wide} />;
  const box = (x: number, y: number, width: number, height: number, color = piece, r = 2.5) => <Rect key={`${x} ${y}`} {...{ x, y, width, height }} rx={r} fill={color} />;
  const arc = (a: number, b: number, color: string) => <Path key={a} transform="translate(32 27)" d={shapeOf(a, b, 15, 23, 0)} fill={color} />;
  return (
    <Svg width={64} height={72}>
      {value === 'horizon' ? [arc(-90, 90, piece), arc(-78, -50, fill), arc(-12, 14, accents.us.rim), arc(46, 70, accents.kids.rim), box(24, 21, 16, 4, fill), box(6, 33, 52, 3, colors.muted, 1.5), box(6, 40, 40, 3, piece, 1.5), ...[0, 1, 2, 3].flatMap((i) => [box(6 + i * 13.5, 49, 11.5, 9), box(6 + i * 13.5, 60, 11.5, 9)])] : null}
      {value === 'tiles' ? [box(5, 3, 54, 18), box(9, 7, 22, 4, colors.muted, 2), box(43, 9, 12, 6, fill, 3), box(5, 23.5, 25.7, 21), box(33.3, 23.5, 25.7, 21), box(5, 47, 16.3, 11), box(23.8, 47, 16.3, 11), box(42.7, 47, 16.3, 11), box(5, 60.5, 35, 9), box(42.7, 60.5, 16.3, 9)] : null}
      {value === 'honeycomb' ? [ring(15, accents.household.piece, 5), ring(9.5, accents.us.piece, 4.5), ring(4.5, accents.me.piece, 4), <Path key="way" transform="translate(32 22)" d={shapeOf(-20, 40, 12.5, 17.5, 0)} fill={fill} />,
        ...[accents.calendar, accents.money, accents.kids, accents.household, accents.us, accents.business, accents.home].map((a, i) => <Path key={`c${i}`} transform={`translate(${i < 4 ? 5 + i * 13.7 : 11.8 + (i - 4) * 13.7} ${i < 4 ? 41 : 53.2})`} d={hexagon(12.6, 14.5)} fill={a.piece} stroke={a.rim} strokeWidth={0.7} />)] : null}
      {value === 'rings' ? [ring(19.5, accents.household.piece, 4.5), ring(14, accents.us.piece, 4.5), ring(8.5, accents.me.piece, 4.5), <Path key="way" transform="translate(32 36)" d={shapeOf(-20, 50, 17.2, 21.8, 0)} fill={fill} />, ...[-1, 1].flatMap((s) => [-27, -9, 9, 27].map((x) => <Circle key={`${s} ${x}`} cx={32 + x * 0.95} cy={36 + s * (Math.abs(x) > 20 ? 21 : 29)} r={5} fill={piece} />))] : null}
      {value === 'house' ? [<Path key="roof" d="M5 31 L32 7 L59 31" fill="none" stroke={fill} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />, box(11, 29, 20, 15), box(33, 29, 20, 15, accents.us.piece), box(11, 46, 20, 15, accents.kids.piece), box(33, 46, 20, 15, accents.me.piece), box(39, 50, 8, 11, fill, 1.5)] : null}
      {value === 'together' ? [ring(21, accents.me.rim, 2), ring(15.5, accents.us.rim, 2), ring(10, accents.kids.rim, 2), <Path key="busy" transform="translate(32 36)" d={shapeOf(-20, 45, 18.6, 23.4, 0)} fill={fill} />, <Path key="ruler" d={Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return `M${32 + Math.sin(a) * 26} ${36 - Math.cos(a) * 26}L${32 + Math.sin(a) * 29} ${36 - Math.cos(a) * 29}`; }).join('')} stroke={colors.muted} strokeWidth={1.3} />, box(27, 34, 10, 4, colors.ink, 2)] : null}
      {value === 'now' ? [box(5, 5, 12, 3, fill, 1.5), box(5, 11, 42, 8, colors.ink), box(5, 22, 30, 8, colors.ink), box(5, 34, 16, 6, fill, 3), box(5, 45, 54, 5, piece), ...[0, 1].flatMap((i) => [box(5 + i * 29, 55, 24, 3, colors.muted, 1.5), box(5 + i * 29, 63, 24, 3, colors.muted, 1.5)])] : null}
    </Svg>
  );
}

function HomeLayout() {
  const styles = useStyles();
  const accent = useAccent();
  const { settings, change } = useSettings();
  const own = settings.style.start === 'cards';
  const top = own ? null : homeTop(settings.style);
  return (
    <Group title="Home" note={own ? 'You have your own cards on Home now. Choose one of these to go back.' : tops.find((t) => t.value === top)!.about}>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Home">
        {tops.map((t) => (
          <Press key={t.value} accessibilityRole="radio" accessibilityLabel={t.label} accessibilityState={{ checked: t.value === top }} aria-checked={t.value === top} onPress={() => { tick(); void change({ style: { ...settings.style, top: t.value, tried: true, start: 'picture' } }); }}
            style={[styles.option, { flexBasis: '42%' }, t.value === top && { borderColor: accent.strong }]}>
            <HomeSketch value={t.value} />
            <T kind="label" size={13.5} style={{ textAlign: 'center' }}>{t.label}</T>
          </Press>
        ))}
      </View>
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

const groups = [{ value: 'free', label: '' }, { value: 'easy', label: 'Easy to read' }, { value: 'taste', label: '' }];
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
  const groupOf = (l: (typeof letterings)[number]) => (l.value === free ? 'free' : l.style === 'easy' ? 'easy' : 'taste');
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
      {groups.map((g) => (
        <View key={g.value} style={{ gap: space.s }}>
          {g.value === 'taste' ? <Premium /> : null}
          {g.label ? <T kind="label">{g.label}</T> : null}
          <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={g.label || 'Lettering'}>
            {letterings.filter((l) => groupOf(l) === g.value).map((l) => {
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

const useStyles = themed((colors) => ({
  sample: { overflow: 'hidden', pointerEvents: 'none', borderWidth: 1, borderColor: colors.line },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  option: { flexGrow: 1, flexBasis: '28%', minHeight: 84, padding: space.s, gap: space.xs, borderRadius: radius.m, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}));
