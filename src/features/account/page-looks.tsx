import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, Group } from '@/components/forms';
import { cardsOf } from '@/components/layout';
import { themed } from '@/components/look';
import { Press } from '@/components/motion';
import { PageDrawing } from '@/components/page-drawing';
import { fromTemplate, pageTemplates, templateOf, type PageKey } from '@/components/templates';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useMyTabs } from '@/features/kids/use-tabs';
import { tick } from '@/lib/haptics';
import { radius, space } from '@/theme';
import { useSettings } from './session';

/** The ready-made layouts of a page, and one to arrange card by card. Only that one has the three lines at the top of the page. */
export function PageLook({ page, title, href, own = true }: { page: PageKey; title: string; href: Href; /** Whether it can be arranged by hand here. */ own?: boolean }) {
  const styles = useStyles();
  const accent = useAccent();
  const { settings, change } = useSettings();
  const cards = cardsOf(settings.layouts, page);
  const mine = settings.style.mine ?? [];
  const now = templateOf(page, cards, mine);
  const others = mine.filter((p) => p !== page);
  const tile = (label: string, on: boolean, onPress: () => void, drawing: React.ReactNode) => (
    <Press key={label} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onPress(); }} style={[styles.tile, on && { borderColor: accent.strong }]}>
      {drawing}
      <T strong={on} size={12.5} style={{ textAlign: 'center' }}>{label}</T>
    </Press>
  );
  return (
    <View style={{ gap: space.m }}>
      <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel={`Layout of ${title}`}>
        {pageTemplates[page].filter((t) => !t.needs || settings.business).map((t) => tile(t.label, t === now, () => void change({ layouts: { ...settings.layouts, [page]: fromTemplate(cards, t) }, style: { ...settings.style, mine: others } }), <PageDrawing cards={t.cards} />))}
        {own ? tile('My own', !now, () => void change({ style: { ...settings.style, mine: [...others, page] } }), <View style={styles.own}><Icon name="sliders" size={26} color={accent.strong} /></View>) : null}
      </View>
      {now && own ? null : (
        <>
          <T kind="small">{`Tap the three lines at the top of ${title} to move, fold, colour, add or take away cards.`}</T>
          <Button small kind="soft" icon="sliders" label={`Go to ${title}`} onPress={() => router.navigate(href)} />
        </>
      )}
    </View>
  );
}

/** Every page with cards, one at a time. */
export function PageLooks() {
  const tabs = useMyTabs();
  const pages = tabs.flatMap(({ area, title }): { value: PageKey; label: string; href: Href }[] => (area === 'home' || area === 'calendar' || area === 'kids' ? [] : area !== 'money' ? [{ value: area, label: title, href: `/${area}` }]
    : [{ value: 'money', label: title, href: '/money' }, { value: 'future', label: `${title}: Future`, href: '/money' }, { value: 'generations', label: `${title}: Generational`, href: '/money' }]));
  const [page, setPage] = useState<PageKey>('household');
  const chosen = pages.find((p) => p.value === page) ?? pages[0];
  if (!chosen) return null;
  return (
    <Group title="How each page looks">
      <Chips options={pages} value={chosen.value} onChange={setPage} />
      <PageLook key={chosen.value} page={chosen.value} title={chosen.label} href={chosen.href} />
    </Group>
  );
}

const useStyles = themed((colors) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  tile: { flexGrow: 1, flexBasis: '22%', minWidth: 74, alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.s, gap: space.s, borderRadius: radius.s, borderWidth: 2.5, borderColor: colors.surface, backgroundColor: colors.surface },
  own: { height: 78, alignItems: 'center', justifyContent: 'center' },
}));
