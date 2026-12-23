import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BoardCard, Item } from '@/components/board';
import { Chips, Field } from '@/components/forms';
import { LookContext } from '@/components/look';
import { Press, Waves } from '@/components/motion';
import { Button, Card, Screen, Section, T, useAccent, useLook } from '@/components/ui';
import { useCouple, useSettings } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import type { PersonalSettings } from '@/lib/types';
import {
  colors, hueOf, letterings, makeLook, ownPalette, paint, palettes, radius, readOwn, readyMade, recipeOf, space, standardStyle, strengths, styleOptions, type Recipe, type Style,
} from '@/theme';

type Page = 'ready' | 'colours' | 'lettering' | 'layout';
const pages: { value: Page; label: string }[] = [
  { value: 'ready', label: 'Styles' }, { value: 'colours', label: 'Colours' }, { value: 'lettering', label: 'Fonts' }, { value: 'layout', label: 'Layout' },
];

export default function YourLook() {
  const { partner } = useCouple();
  const [page, setPage] = useState<Page>('ready');
  return (
    <Screen title="Make it yours" audience={partner ? `Only on your side. ${partner.display_name} picks their own` : 'Only on your side'} locked>
      <Preview />
      <Chips options={pages} value={page} onChange={setPage} />
      {page === 'ready' ? <ReadyMade /> : page === 'colours' ? <Colours /> : page === 'lettering' ? <Letters /> : <Shapes />}
    </Screen>
  );
}

/** A small page that shows every change at once. */
function Preview() {
  const { me } = useCouple();
  const { planColors, corner, gap, header } = useLook();
  const accent = useAccent();
  const light = header === 'light';
  return (
    <View style={[styles.sample, { borderRadius: corner, backgroundColor: accent.page }]} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={{ backgroundColor: light ? undefined : accent.strong, padding: space.m, paddingBottom: header === 'straight' ? space.m : 2 }}>
        <T kind="title" size={24} color={light ? undefined : '#FFFFFF'} numberOfLines={1}>Morning, {me.display_name}</T>
      </View>
      {light || header === 'straight' ? null : <Waves accent={accent} still={header === 'still'} />}
      <View style={{ padding: space.m, gap }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>{Object.values(planColors).map((c, i) => <View key={i} style={{ flex: 4 - i, height: 16, borderRadius: 4, backgroundColor: c.fill }} />)}</View>
        <View style={{ flexDirection: 'row', gap }}>
          <View style={{ flex: 1 }}><BoardCard title="My tasks" icon="check-square" tone="violet"><Item title="Water the plants" detail="Due today" check="" onCheck={() => {}} /></BoardCard></View>
          <View style={{ flex: 1 }}><BoardCard title="Coming up" icon="calendar" tone="periwinkle"><Item title="Coffee" detail="Tomorrow, 10:00" /></BoardCard></View>
        </View>
      </View>
    </View>
  );
}

type Picked = Pick<PersonalSettings, 'palette' | 'lettering' | 'style'>;
const pickOne = <V,>(options: readonly V[], not?: V) => { const others = options.filter((o) => o !== not); return others[Math.floor(Math.random() * others.length)]; };

function ReadyMade() {
  const { settings, change } = useSettings();
  const [before, setBefore] = useState<Picked | null>(null);
  const wear = (next: Picked) => {
    tick();
    setBefore(before ?? { palette: settings.palette, lettering: settings.lettering, style: settings.style });
    void change(next);
  };
  const surprise = () => wear({
    palette: pickOne(palettes.map((p) => p.value), settings.palette),
    lettering: pickOne(letterings.map((l) => l.value), settings.lettering),
    // Text size and movement are about comfort, so those stay as they are.
    style: {
      ...settings.style, titles: undefined, corners: pickOne(styleOptions.corners).value, cards: pickOne(styleOptions.cards).value,
    },
  });
  return (
    <Section title="A whole style in one tap">
      <View style={styles.options}>
        {readyMade.map((r) => (
          <LookContext key={r.label} value={makeLook(r)}>
            <ReadyTile label={r.label} about={r.about} onPress={() => wear({ palette: r.palette, lettering: r.lettering, style: { ...r.style, text: settings.style.text } })} />
          </LookContext>
        ))}
      </View>
      <Button kind="soft" icon="shuffle" label="Surprise me" onPress={surprise} />
      {before ? <Button kind="plain" icon="rotate-ccw" label="Go back to what I had" onPress={() => { void change(before); setBefore(null); }} /> : null}
      <T kind="small">You can change every part afterwards. Your cards stay where you put them.</T>
    </Section>
  );
}

function ReadyTile({ label, about, onPress }: { label: string; about: string; onPress: () => void }) {
  const { accents, corner } = useLook();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${label}: ${about}`} onPress={onPress} style={[styles.option, { flexBasis: '42%', borderRadius: corner, backgroundColor: accents.home.soft, borderColor: accents.home.soft }]}>
      <Dots of={[accents.home.strong, accents.household.strong, accents.us.strong]} />
      <T kind="heading" size={19} color={accents.home.strong} accessibilityRole="none">{label}</T>
      <T kind="small" size={12.5} style={{ textAlign: 'center' }}>{about}</T>
    </Press>
  );
}

const Dots = ({ of }: { of: string[] }) => (
  <View style={{ flexDirection: 'row' }}>{of.map((color, i) => <View key={i} style={[styles.dot, { backgroundColor: color, marginLeft: i ? -8 : 0 }]} />)}</View>
);

function Colours() {
  const { settings, change } = useSettings();
  const accent = useAccent();
  const own = readOwn(settings.palette);
  const samples = useMemo(() => palettes.map((p) => ({ ...p, look: makeLook({ palette: p.value }) })), []);
  const tile = (on: boolean) => [styles.option, { flexBasis: '28%' as const }, on && { borderColor: accent.strong }];
  return (
    <>
      <Section title="Palettes">
        <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Palettes">
          {samples.map(({ value, label, look }) => {
            const on = settings.palette === value;
            return (
              <Press key={value} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on}
                onPress={() => { tick(); void change({ palette: value }); }} style={tile(on)}>
                <Dots of={[look.accents.home.strong, look.accents.household.strong, look.accents.us.strong]} />
                <T kind="label" size={13.5} style={{ textAlign: 'center' }}>{label}</T>
              </Press>
            );
          })}
        </View>
        {own ? null : <Button kind="soft" icon="droplet" label="Make my own palette" onPress={() => { tick(); void change({ palette: ownPalette(recipeOf(settings.palette)) }); }} />}
      </Section>
      {own ? <OwnPalette recipe={own} onChange={(recipe) => void change({ palette: ownPalette(recipe) })} /> : null}
    </>
  );
}

const hues = Array.from({ length: 24 }, (_, i) => i * 15);
const slots = [{ value: 0, label: 'Main' }, { value: 1, label: 'Second' }, { value: 2, label: 'Third' }] as const;

/** Three colours of someone's choice. Only hue and strength are theirs: the app sets how light or dark, so text stays readable. */
function OwnPalette({ recipe, onChange }: { recipe: Recipe; onChange: (recipe: Recipe) => void }) {
  const [slot, setSlot] = useState<0 | 1 | 2>(0);
  const [code, setCode] = useState('');
  const now = recipe.hues[slot];
  const set = (hue: number) => onChange({ ...recipe, hues: recipe.hues.map((h, i) => (i === slot ? hue : h)) as Recipe['hues'] });
  const nearest = hues.reduce((a, b) => (Math.abs(((b - now + 540) % 360) - 180) < Math.abs(((a - now + 540) % 360) - 180) ? b : a));
  const found = hueOf(code);
  const wrong = code.replace('#', '').trim().length >= 6 && found === null;
  return (
    <Section title="My own palette">
      <Card>
        <Dots of={recipe.hues.map((h) => paint('#6C39BD', h, recipe.strength))} />
        <Chips label="Which colour?" options={slots} value={slot} onChange={(s) => { setSlot(s); setCode(''); }} />
        <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {hues.map((h) => (
            <Press key={h} accessibilityRole="radio" accessibilityLabel={`Colour ${h / 15 + 1} of ${hues.length}`} accessibilityState={{ checked: h === nearest }} aria-checked={h === nearest}
              onPress={() => { tick(); set(h); }} style={[styles.swatch, { borderColor: h === nearest ? colors.ink : 'transparent' }]}>
              <View style={[styles.swatchFill, { backgroundColor: paint('#9A5CE0', h, recipe.strength) }]} />
            </Press>
          ))}
        </View>
        <Chips label="How strong?" options={strengths} value={strengths.find((s) => s.value === recipe.strength)?.value ?? 1} onChange={(strength) => onChange({ ...recipe, strength })} />
        <Field label="Or type a colour code" hint="The app picks how light or dark it gets, so that everything stays readable." placeholder="#4F7CAC" value={code} autoCapitalize="characters" autoCorrect={false} maxLength={7}
          onChangeText={(text) => { setCode(text); const hue = hueOf(text); if (hue !== null && text.replace('#', '').length === 6) set(hue); }} />
        {wrong ? <T kind="small" color={colors.danger}>That is a grey or not a colour code. For greys, choose “Whisper” above.</T> : null}
      </Card>
    </Section>
  );
}

const groups = [
  { value: 'hand', label: 'Like handwriting' }, { value: 'friendly', label: 'Friendly' }, { value: 'easy', label: 'Easy to read' }, { value: 'work', label: 'For work' },
];
type Where = 'text' | 'titles' | 'work';

function Letters() {
  const { settings, change } = useSettings();
  const accent = useAccent();
  const [where, setWhere] = useState<Where>('text');
  const chosen = where === 'text' ? settings.lettering : where === 'titles' ? settings.style.titles : settings.work_lettering;
  const choose = (value?: string) => {
    tick();
    if (where === 'titles') void change({ style: { ...settings.style, titles: value } });
    else void change(where === 'text' ? { lettering: value! } : { work_lettering: value! });
  };
  return (
    <Section title="Fonts">
      <Chips options={[{ value: 'text' as Where, label: 'Everything' }, { value: 'titles' as Where, label: 'Only titles' }, ...(settings.business ? [{ value: 'work' as Where, label: 'Business and Tax pot' }] : [])]}
        value={where} onChange={setWhere} />
      {where === 'titles' && settings.style.titles ? <Button kind="soft" small label="Same as the text" onPress={() => choose(undefined)} /> : null}
      <Chips label="Size" options={styleOptions.text} value={settings.style.text ?? standardStyle.text} onChange={(text) => void change({ style: { ...settings.style, text } })} />
      {groups.map((g) => (
        <View key={g.value} style={{ gap: space.s }}>
          <T kind="label">{g.label}</T>
          <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
            {letterings.filter((l) => l.style === g.value).map((l) => {
              const on = chosen === l.value;
              return (
                <Press key={l.value} accessibilityRole="radio" accessibilityLabel={l.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => choose(l.value)}
                  style={[styles.option, on && { borderColor: accent.strong }]}>
                  <T style={{ fontFamily: l.heading, fontSize: 24 * l.headingScale, lineHeight: Math.ceil(24 * l.headingScale * l.headingLine) }}>Hey!</T>
                  <T style={{ fontFamily: l.body, fontSize: 14 * l.bodyScale, lineHeight: Math.ceil(14 * l.bodyScale * l.bodyLine) }}>{l.label}</T>
                </Press>
              );
            })}
          </View>
        </View>
      ))}
    </Section>
  );
}

const shapes = [
  { key: 'header', label: 'Top of each page' }, { key: 'cards', label: 'Cards' }, { key: 'corners', label: 'Corners' }, { key: 'spacing', label: 'Space between things' },
] as const;

function Shapes() {
  const { settings, change } = useSettings();
  return (
    <Section title="Layout">
      <Card>
        {shapes.map(({ key, label }) => (
          <Chips<string> key={key} label={label} options={styleOptions[key]} value={settings.style[key] ?? standardStyle[key]} onChange={(value) => void change({ style: { ...settings.style, [key]: value } as Style })} />
        ))}
      </Card>
      <T kind="small">To move, fold or recolour cards and to change a chart, tap the sliders at the top of any tab.</T>
    </Section>
  );
}

const styles = StyleSheet.create({
  sample: { overflow: 'hidden', pointerEvents: 'none', borderWidth: 1, borderColor: colors.line },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  option: { flexGrow: 1, flexBasis: '28%', minHeight: 84, padding: space.s, gap: space.xs, borderRadius: radius.m, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.surface },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatchFill: { width: 27, height: 27, borderRadius: 14 },
});
