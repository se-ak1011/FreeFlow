import { Image } from 'expo-image';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';
import { Chips, DateField, Field, Segments, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Button, Icon, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useAction } from '@/lib/data';
import { dayLabel, today } from '@/lib/dates';
import { confirm, notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import { parseAmount, pounds } from '@/lib/money';
import { pickPhoto, removePhotos, usePhoto } from '@/lib/photos';
import type { Business, BusinessEntry } from '@/lib/types';
import { radius, space } from '@/theme';
import { deleteBusiness, deleteEntry, saveBusiness, saveEntry, setLogo, type BusinessDraft, type EntryDraft } from './api';
import { expenseCategories, shares, stages } from './content';
import { Logo } from './logo';
import { LookSheet } from './look-sheet';
import { claimable, setAside } from './tax';
import { useIsShared, useOwnerOf } from './whose';

export function BusinessSheet({ business, onClose, onSaved }: { business?: Business; onClose: () => void; onSaved: (id: string) => void }) {
  const { me, partnerName, relationshipId, sharing, couple, forGood } = useCouple();
  const isShared = useIsShared();
  const { act, busy } = useAction();
  const [draft, setDraft] = useState<BusinessDraft>(business
    ? { id: business.id, name: business.name, about: business.about, stage: business.stage, tax_rate: business.tax_rate, logo_dark: business.logo_dark, shared: isShared(business) }
    : { name: '', about: '', stage: 'idea', tax_rate: 30, logo_dark: false, shared: couple && Boolean(relationshipId) });
  /** A new one, null to take it off, and undefined as long as nothing changes. */
  const [logo, setNewLogo] = useState<ImagePickerAsset | null>();
  const has = logo === undefined ? Boolean(business?.logo_path) : Boolean(logo);
  const choose = async () => { try { setNewLogo(await pickPhoto('library') ?? logo); } catch (error) { notify(errorMessage(error)); } };
  const mine = !business || business.created_by === me.id;
  const save = () => act(async () => {
    const id = await saveBusiness({ ...draft, name: draft.name.trim(), about: draft.about.trim() }, me.id, relationshipId);
    setDraft((d) => ({ ...d, id })); // so that trying again after a failed logo doesn't make a second one
    if (logo !== undefined) await setLogo({ id, logo_path: business?.logo_path ?? null }, logo);
    success();
    onClose();
    onSaved(id);
  });
  return (
    <Sheet title={business ? 'Edit business' : 'New business idea'} onClose={onClose}>
      <View style={{ gap: space.s }}>
        <T kind="label">Logo</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          {has ? <Logo business={{ logo_path: business?.logo_path ?? null, logo_dark: draft.logo_dark }} fresh={logo?.uri} size={64} /> : null}
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            <Button small kind="soft" icon="image" label={has ? 'Another logo' : 'Choose a logo'} onPress={() => void choose()} />
            {has ? <Button small kind="plain" label="Remove logo" onPress={() => setNewLogo(null)} /> : null}
          </View>
        </View>
        {has ? <Segments name="Behind the logo" options={[{ value: false, label: 'White behind it' }, { value: true, label: 'Black behind it' }]} value={draft.logo_dark} onChange={(logo_dark) => setDraft({ ...draft, logo_dark })} /> : null}
      </View>
      <Field label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={100} />
      <Field label="What is the idea?" multiline value={draft.about} onChangeText={(about) => setDraft({ ...draft, about })} maxLength={10000} />
      <Chips label="Where is it at?" options={stages} value={draft.stage} onChange={(stage) => setDraft({ ...draft, stage })} />
      {relationshipId && mine && sharing.length ? (
        <Chips label={couple ? 'Who can change it?' : 'Who is in it?'} value={draft.shared} onChange={(shared) => setDraft({ ...draft, shared })} options={couple ? [...sharing].reverse() : sharing} />
      ) : null}
      <T kind="small">{couple
        ? !relationshipId ? 'Once your partner joins, they can see it too. Only you can change it.' : draft.shared ? 'You can both see and change it.' : `${partnerName === 'your partner' ? 'Your partner' : partnerName} can see it, and its money counts for the two of you. Only you can change it or add to it.`
        : draft.shared ? `You and ${partnerName} can both see and change everything in it, its money and receipts too. Its money doesn’t count as your own.` : 'Only you can see it.'}</T>
      <Button label="Save business" busy={busy} disabled={!draft.name.trim()} onPress={() => void save()} />
      {business ? (
        <Button label="Delete business" kind="danger" onPress={() => confirm(`Delete ${business.name}?`, `Its to-dos, income, expenses, receipts and photos are deleted too${isShared(business) && !forGood.startsWith('This') ? ', for both of you' : ''}. Receipts often have to be kept for years for the tax office.`, 'Delete',
          async () => { if (await act(() => deleteBusiness(business))) onClose(); })} />
      ) : null}
    </Sheet>
  );
}

export const newIncome = (business: Business): EntryDraft => ({
  business_id: business.id, direction: 'in', title: '', amount: 0, happened_on: today(), category: 'sales', paid: true, tax_rate: business.tax_rate,
  business_share: 100, receipt_path: null, needs_review: false,
});
export const newExpense = (business: Business): EntryDraft => ({ ...newIncome(business), direction: 'out', category: 'other', tax_rate: 0 });

export function EntrySheet({ initial, note, onClose }: { initial: EntryDraft; note?: string; onClose: () => void }) {
  const styles = useStyles();
  const { act, busy } = useAction();
  const [entry, setEntry] = useState(initial);
  const owner = useOwnerOf()(initial.business_id);
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const { id, direction, receipt_path } = entry;
  const income = direction === 'in';
  const value = parseAmount(amount);
  const save = async () => {
    if (!await act(() => saveEntry({ ...entry, title: entry.title.trim(), amount: value! }))) return;
    success();
    onClose();
  };
  const cancel = () => {
    // The photo of a new receipt is already stored. Don't leave it behind.
    if (!id && receipt_path) void removePhotos('receipts', [receipt_path]).catch(() => {});
    onClose();
  };
  if (owner) {
    return (
      <LookSheet title={entry.title} owner={owner} onClose={onClose} lines={[
        [income ? 'Incoming' : 'Expense', pounds(entry.amount)], ['Date', dayLabel(entry.happened_on)], [income ? 'Paid' : 'What it was', income ? (entry.paid ? 'Yes' : 'Not yet') : expenseCategories.find((c) => c.value === entry.category)?.label],
        [income ? 'Put aside for tax' : 'May be claimed', pounds(income ? setAside(entry.amount, entry.tax_rate) : claimable(entry))]]}>
        {receipt_path ? <Receipt path={receipt_path} style={styles.photo} contain /> : null}
      </LookSheet>
    );
  }
  return (
    <Sheet title={income ? 'Incoming' : id ? 'Expense' : 'New expense'} onClose={cancel}>
      {receipt_path ? <Receipt path={receipt_path} style={styles.photo} contain /> : null}
      {note ? <T kind="small">{note}</T> : null}
      <Field label={income ? 'Who paid you?' : 'Where did you buy it?'} value={entry.title} onChangeText={(title) => setEntry({ ...entry, title })} maxLength={200} />
      <Field label="Amount in pounds" keyboardType="decimal-pad" placeholder="0.00" value={amount} onChangeText={setAmount} maxLength={13} />
      <DateField label="Date" value={entry.happened_on} onChange={(day) => day && setEntry({ ...entry, happened_on: day })} />
      {income ? (
        <>
          <Chips label="Has it been paid?" options={[{ value: true, label: 'Yes' }, { value: false, label: 'Not yet' }]} value={entry.paid} onChange={(paid) => setEntry({ ...entry, paid })} />
          {value ? <T kind="label">{`Put ${pounds(setAside(value, entry.tax_rate))} aside for tax (${entry.tax_rate}%)`}</T> : null}
        </>
      ) : (
        <>
          <Chips label="What was it?" options={expenseCategories} value={entry.category} onChange={(category) => setEntry({ ...entry, category })} />
          <Chips label="How much was for the business?" options={shares.some((s) => s.value === entry.business_share) ? shares : [...shares, { value: entry.business_share, label: `${entry.business_share}%` }]}
            value={entry.business_share} onChange={(business_share) => setEntry({ ...entry, business_share })} />
          {value ? <T kind="label">{`You may be able to claim ${pounds(claimable({ amount: value, business_share: entry.business_share }))}`}</T> : null}
          <Chips label="Is this right?" options={[{ value: false, label: 'Yes' }, { value: true, label: 'Check it later' }]} value={entry.needs_review} onChange={(needs_review) => setEntry({ ...entry, needs_review })} />
        </>
      )}
      <Button label="Save" busy={busy} disabled={!entry.title.trim() || !value} onPress={() => void save()} />
      {id ? (
        <Button label="Delete" kind="danger" onPress={() => confirm('Delete this?', receipt_path ? 'Its receipt is deleted too. This can’t be undone.' : 'This can’t be undone.', 'Delete',
          async () => { if (await act(() => deleteEntry(entry as BusinessEntry))) onClose(); })} />
      ) : null}
    </Sheet>
  );
}

/** A receipt photo, or a plain icon for an expense without one. */
export function Receipt({ path, style, contain }: { path: string | null; style: object; contain?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const source = usePhoto('receipts', path);
  if (!path) return <View style={[style, styles.none]}><Icon name="file-minus" size={18} color={colors.muted} /></View>;
  if (!source) return <View style={[style, styles.none]}><Icon name="image" size={18} color={colors.muted} /></View>;
  return <Image source={source} style={[styles.receipt, style]} contentFit={contain ? 'contain' : 'cover'} accessibilityLabel="Photo of the receipt" />;
}

const useStyles = themed((colors) => ({
  photo: { width: '100%', height: 220, marginBottom: space.xs },
  receipt: { backgroundColor: colors.surface, borderRadius: radius.s },
  none: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.line, borderRadius: radius.s },
}));
