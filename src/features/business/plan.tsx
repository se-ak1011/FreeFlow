import { useState } from 'react';
import { View } from 'react-native';
import { BoardCard, Few, Hint, Item } from '@/components/board';
import { Field, Sheet } from '@/components/forms';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { useAction } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { success } from '@/lib/haptics';
import type { Business, BusinessPage, PlanPart } from '@/lib/types';
import { space } from '@/theme';
import { deletePage, savePage } from './api';
import { partName, partOf, planParts } from './consult';
import { ConsultSheet } from './consult-sheet';
import { LookSheet } from './look-sheet';
import { Sources } from './sources';
import { useOwnerOf } from './whose';

type Open = { part: PlanPart; page?: BusinessPage } | { part: null; page: BusinessPage };

/** The business plan, part by part, and what was found out. Flow helps with both, and everything can be written by hand. */
export function PlanCard({ business }: { business: Business }) {
  const accent = useAccent();
  const owner = useOwnerOf()(business.id);
  const [open, setOpen] = useState<Open | null>(null);
  const [talk, setTalk] = useState<{ part?: PlanPart; research?: boolean } | null>(null);
  const written = planParts.filter((p) => partOf(business, p.value));
  const parts = owner ? written : planParts;
  const research = business.business_pages.filter((p) => !p.part);
  return (
    <BoardCard title="Plan and research" icon="map" tone="plum">
      {owner ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          <Button small premium icon="briefcase" label="Plan with Flow" onPress={() => setTalk({})} />
          <Button small premium kind="soft" icon="search" label="Look something up" onPress={() => setTalk({ research: true })} />
        </View>
      )}
      {owner && !written.length ? <Hint>No plan yet.</Hint> : (
        <Few items={parts} max={written.length ? 7 : 3}>{(p) => {
          const page = partOf(business, p.value);
          return <Item key={p.value} title={p.label} detail={page ? page.body.replace(/\s+/g, ' ') : p.asks} onPress={() => setOpen({ part: p.value, page })} end={page ? <Icon name="check" size={16} color={accent.strong} /> : undefined} />;
        }}</Few>
      )}
      {research.length ? <T kind="label" size={14}>Research</T> : null}
      <Few items={research} max={3}>{(p) => <Item key={p.id} title={p.title} detail={stampLabel(p.created_at)} onPress={() => setOpen({ part: null, page: p })} />}</Few>
      {open ? <PageSheet key={open.page?.id ?? open.part} business={business} open={open} owner={owner} onClose={() => setOpen(null)} onTalk={() => { setOpen(null); setTalk(open.part ? { part: open.part } : {}); }} /> : null}
      {talk ? <ConsultSheet business={business} part={talk.part} research={talk.research} onClose={() => setTalk(null)} /> : null}
    </BoardCard>
  );
}

/** One part of the plan, or one thing that was found out, to read and change. */
function PageSheet({ business, open: { part, page }, owner, onClose, onTalk }: { business: Business; open: Open; owner: string | null; onClose: () => void; onTalk: () => void }) {
  const { act, busy } = useAction();
  const [title, setTitle] = useState(page?.title ?? '');
  const [body, setBody] = useState(page?.body ?? '');
  const name = part ? partName(part) : page!.title;
  const sources = page?.sources ?? [];
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) { success(); onClose(); } };
  if (owner) return <LookSheet title={name} owner={owner} onClose={onClose} lines={[[part ? 'In the plan' : `Found out ${stampLabel(page!.created_at)}`, body]]}><Sources list={sources} /></LookSheet>;
  return (
    <Sheet title={part ? name : 'Research'} onClose={onClose}>
      {part ? <Button small kind="soft" icon="briefcase" premium label="Work on it with Flow" onPress={onTalk} /> : <Field label="What is it about?" value={title} onChangeText={setTitle} maxLength={200} />}
      <Field label={part ? planParts.find((p) => p.value === part)!.asks : 'What you found out'} value={body} onChangeText={setBody} maxLength={10_000} multiline style={{ minHeight: 160 }} />
      <Sources list={sources} />
      <Button label="Save" busy={busy} disabled={!body.trim() || (!part && !title.trim())} onPress={() => void run(() => savePage({ id: page?.id, business_id: business.id, part, title: part ? '' : title.trim(), body: body.trim(), sources }))} />
      {page ? <Button label={part ? 'Clear this part' : 'Delete this'} kind="danger" onPress={() => confirm(part ? 'Clear this part of the plan?' : 'Delete this?', 'This can’t be undone.', part ? 'Clear' : 'Delete', () => void run(() => deletePage(page.id)))} /> : null}
    </Sheet>
  );
}
