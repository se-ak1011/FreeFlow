import type { ImagePickerAsset } from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, Field, Sheet, TimeField } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { usePremium } from '@/components/premium';
import { Button, Checkbox, Icon, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { looksOn } from '@/features/flow/about';
import { doStep, undoStep } from '@/features/flow/gather';
import { StepRow } from '@/features/flow/parts';
import type { Step } from '@/features/flow/steps';
import { shoppingLists } from '@/features/home/api';
import { useAction } from '@/lib/data';
import { notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { parseAmount } from '@/lib/money';
import { pickPhoto, pickPhotos, removePhotos, uploadPhoto } from '@/lib/photos';
import type { SnapReading } from '@/lib/types';
import { radius, space } from '@/theme';
import { readPhotos } from './api';
import { draftsFrom, inShort, isMoney, kindIcons, lacks, stepOf, type Draft, type Shop } from './snap';

const places: Record<NonNullable<SnapReading['open']>, { href: Href; label: string }> = {
  wallet: { href: '/wallet', label: 'Open the wallet' }, fridge: { href: '/household/shopping', label: 'Open the fridge' },
};

/** Does something from a photo. A receipt goes in the vault of the business with it. */
async function doIt({ step, receipt }: Put, relationshipId: string): Promise<Put> {
  const path = receipt ? await uploadPhoto('receipts', String(step.values.business_id), receipt) : null;
  try {
    return { receipt, step: await doStep({ ...step, values: { ...step.values, ...(path && { receipt_path: path }) } }, relationshipId) };
  } catch (error) {
    if (path) await removePhotos('receipts', [path]).catch(() => {});
    throw error;
  }
}
async function undoIt({ step, receipt }: Put): Promise<Put> {
  const undone = await undoStep(step);
  if (!receipt) return { step: undone };
  await removePhotos('receipts', [String(step.values.receipt_path)]).catch(() => {});
  return { receipt, step: { ...undone, values: { ...undone.values, receipt_path: null } } };
}
/** `receipt`: a photo that is kept, the only kind. */
interface Put { step: Step; receipt?: ImagePickerAsset }

/** A photo of a letter, a bill or anything else that asks something: Flow reads it, someone looks it over, and one tap puts everything where it belongs. */
export function SnapSheet({ here, onClose }: { /** The business someone is looking at. */ here?: string; onClose: () => void }) {
  const { me, partner, relationshipId, kind, couple, own, settings } = useCouple();
  const premium = usePremium().flow;
  const { act, busy } = useAction();
  const [looking, setLooking] = useState(false);
  const [read, setRead] = useState<{ reading: SnapReading; drafts: Draft[]; shops: Shop[]; photos: ImagePickerAsset[] } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [done, setDone] = useState<{ at: string; steps: Put[] } | null>(null);
  const apart = kind === 'housemates' ? own?.id : undefined;

  const look = async (from: 'camera' | 'library') => {
    try {
      const photos = from === 'camera' ? [await pickPhoto('camera')].filter((p) => p !== null) : (await pickPhotos(4)).slice(0, 4);
      if (!photos.length) return;
      setLooking(true);
      const { reading, shops } = await readPhotos(photos, looksOn(settings), { money: settings.money, business: settings.business, me, partner: partner?.display_name ?? null, here });
      setRead({ reading, shops, photos, drafts: draftsFrom(reading.items, shops) });
      setDone(null);
      setOpen(null);
      success();
    } catch (error) { notify(errorMessage(error)); } finally { setLooking(false); }
  };
  const change = (index: number, values: Partial<Draft>) => setRead((old) => old && { ...old, drafts: old.drafts.map((d, i) => {
    if (i !== index) return d;
    const next = { ...d, ...values };
    // Filling in what was missing puts it on, and taking it away puts it off.
    return 'on' in values ? next : { ...next, on: lacks(next) ? false : lacks(d) ? true : next.on };
  }) });
  const ready = read?.drafts.filter((d) => d.on && !lacks(d)) ?? [];
  const put = () => act(async () => {
    const lists = await shoppingLists();
    const from = { shops: read!.shops, ids: { me: me.id, partner: partner && { id: partner.id, name: partner.display_name }, relationshipId, own: apart, couple }, lists };
    const steps = ready.flatMap((d): Put[] => {
      const step = stepOf(d, from);
      return step ? [{ step, ...(d.kind === 'spent' && { receipt: read!.photos[(d.photo ?? 1) - 1] ?? read!.photos[0] }) }] : [];
    });
    // One after the other, and one thing going wrong shouldn't stop the rest.
    for (const [i, step] of steps.entries()) steps[i] = await doIt(step, relationshipId).catch((): Put => ({ ...step, step: { ...step.step, state: 'failed' } }));
    setDone({ at: new Date().toISOString(), steps });
    if (steps.some((s) => s.step.state === 'done')) success();
  });
  const again = (index: number, how: (put: Put) => Promise<Put>) => act(async () => {
    const next = await how(done!.steps[index]);
    setDone((old) => old && { ...old, steps: old.steps.map((s, i) => (i === index ? next : s)) });
  });
  const place = read?.reading.open ? places[read.reading.open] : null;

  return (
    <Sheet title={read && !looking ? read.reading.what : 'Snap it'} onClose={onClose}>
      {looking ? <T accessibilityLiveRegion="polite">Flow is reading it. That takes up to half a minute, so keep this open.</T> : done ? (
        <View style={{ gap: space.s }} accessibilityLiveRegion="polite">
          <T>{done.steps.every((s) => s.step.state === 'done') ? 'All in. Nothing to remember.' : 'This is where it went.'}</T>
          {done.steps.map((s, i) => <StepRow key={i} step={s.step} at={done.at} busy={busy} onDo={() => void again(i, (put) => doIt(put, relationshipId))} onUndo={() => void again(i, undoIt)} />)}
        </View>
      ) : read ? (
        <>
          {read.reading.note ? <T>{read.reading.note}</T> : read.drafts.length ? null : <T>There is nothing here that has to go in the app.</T>}
          {place ? <Button small kind="soft" icon="arrow-right" label={place.label} onPress={() => { onClose(); router.push(place.href, { withAnchor: true }); }} /> : null}
          {read.drafts.map((d, i) => <DraftRow key={i} draft={d} shops={read.shops} open={open === i} onOpen={() => { tick(); setOpen(open === i ? null : i); }} onChange={(values) => change(i, values)} />)}
          {read.drafts.length ? <Button icon="check" label={ready.length > 1 ? `Put these ${ready.length} in` : 'Put it in'} busy={busy} disabled={!ready.length} onPress={() => void put()} /> : null}
          {read.drafts.length ? <T kind="small">{`Tap one to change it.${partner && !apart ? ` ${partner.display_name} can see what goes in.` : apart ? ' Only you see it, apart from shopping.' : ''}`}</T> : null}
        </>
      ) : <T>{here ? 'A receipt, an invoice, a payment, an appointment or a letter for the business. Flow books it, with what goes in the tax pot.' : 'A letter, a bill, a payslip, an appointment card, a receipt, a shopping list or a screenshot. Flow puts the dates, to-dos and money where they belong.'}</T>}
      {looking ? null : (
        <View style={{ gap: space.s }}>
          <Button kind={read && !done ? 'plain' : 'solid'} icon="camera" premium={premium} label={read ? 'Take another photo' : 'Take a photo'} disabled={busy} onPress={() => { tick(); void look('camera'); }} />
          {read && !done ? null : <Button kind="soft" icon="image" premium={premium} label="Choose up to 4 photos" disabled={busy} onPress={() => { tick(); void look('library'); }} />}
          {done ? <Button kind="plain" label="Done" onPress={onClose} /> : null}
        </View>
      )}
      {read ? null : <T kind="small">You see it first, before anything goes in. The photo goes to Flow and isn’t kept, apart from receipts for a business: those go in its vault.</T>}
    </Sheet>
  );
}

function DraftRow({ draft: d, shops, open, onOpen, onChange }: { draft: Draft; shops: Shop[]; open: boolean; onOpen: () => void; onChange: (values: Partial<Draft>) => void }) {
  const accent = useAccent();
  const colors = useColors();
  const [amount, setAmount] = useState(d.amount ? d.amount.toFixed(d.amount % 1 ? 2 : 0) : '');
  const missing = lacks(d);
  return (
    <View style={{ borderRadius: radius.m, backgroundColor: accent.soft, paddingHorizontal: space.m, paddingVertical: space.s, gap: space.m, opacity: d.on || missing || open ? 1 : 0.6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Checkbox checked={d.on} label={`${d.on ? 'Leave out' : 'Put in'} ${d.title}`} onPress={() => (missing ? onOpen() : onChange({ on: !d.on }))} />
        <Press accessibilityRole="button" accessibilityLabel={`Change ${d.title}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onOpen} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48 }}>
          <Icon name={kindIcons[d.kind]} size={18} color={accent.strong} />
          <View style={{ flex: 1 }}>
            <T kind="label">{d.title}</T>
            <T kind="small">{inShort(d, shops)}</T>
            {missing ? <T kind="small" strong color={colors.danger}>{missing}</T> : null}
          </View>
          <Icon name={open ? 'chevron-up' : 'edit-2'} size={16} color={accent.strong} />
        </Press>
      </View>
      {open ? (
        <View style={{ gap: space.m, paddingBottom: space.s }}>
          <Field label="What is it?" value={d.title} onChangeText={(title) => onChange({ title })} maxLength={200} />
          {isMoney(d) ? <Field label="Amount in pounds" keyboardType="decimal-pad" value={amount} onChangeText={(v) => { setAmount(v); onChange({ amount: parseAmount(v) }); }} maxLength={13} /> : null}
          {d.kind === 'shopping' ? null : <DateField label={d.kind === 'event' || (isMoney(d) && d.kind !== 'bill') ? 'Day' : 'By when?'} optional={d.kind !== 'event'} value={d.day} onChange={(day) => onChange({ day })} />}
          {d.kind === 'event' ? <TimeField label="Starts" value={d.time} onChange={(time) => onChange({ time, ...(!time && { until: null }) })} /> : null}
          {d.kind === 'earned' ? <Chips label="Has it been paid?" options={[{ value: true, label: 'Yes' }, { value: false, label: 'Not yet' }]} value={d.paid !== false} onChange={(paid) => onChange({ paid })} /> : null}
          {(d.kind === 'income' || d.kind === 'earned') && shops.length ? <Chips label="Where does it go?" options={[{ value: null, label: 'Home' }, ...shops.map((s) => ({ value: s.name, label: s.name }))]} value={d.kind === 'earned' ? d.business : null} onChange={(business) => onChange({ business, kind: business ? 'earned' : 'income' })} />
            : shops.length && (d.kind === 'spent' || d.kind === 'todo') && (shops.length > 1 || !d.business) ? <Chips label="Which business?" options={shops.map((s) => ({ value: s.name, label: s.name }))} value={d.business} onChange={(business) => onChange({ business })} /> : null}
          {d.details !== null && !isMoney(d) && d.kind !== 'shopping' ? <Field label="Notes" multiline value={d.details} onChangeText={(details) => onChange({ details })} maxLength={1000} /> : null}
        </View>
      ) : null}
    </View>
  );
}
