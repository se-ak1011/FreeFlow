import { daysBetween, dayLabel } from '../../lib/dates.ts';
import type { CodeType, WalletCard } from '../../lib/types.ts';
import { readBirthday } from '../profile/about.ts';

/** What someone can put in their wallet. All but the loyalty card open with the PIN. */
export const presets: { kind: WalletCard['kind']; name: string; title: string; icon: 'shopping-bag' | 'heart' | 'user' | 'file-text' | 'globe' | 'plus-circle'; about: string; number?: string }[] = [
  { kind: 'loyalty', name: 'Loyalty card', title: '', icon: 'shopping-bag', about: 'Scan it once, show it at the till.' },
  { kind: 'health', name: 'Health card or number', title: 'NHS number', icon: 'heart', about: 'NHS, SESPA, or another one.', number: 'Number' },
  { kind: 'health', name: 'Free prescriptions', title: 'Maternity exemption', icon: 'file-text', about: 'Maternity or medical exemption, or a prepayment.', number: 'Certificate number' },
  { kind: 'id', name: 'Passport', title: 'Passport', icon: 'globe', about: 'And you hear in time when it runs out.', number: 'Passport number' },
  { kind: 'id', name: 'Licence or ID', title: 'Driving licence', icon: 'user', about: 'Or a digital ID, as a number or a picture.', number: 'Number' },
  { kind: 'other', name: 'Something else', title: '', icon: 'plus-circle', about: 'A library card, a membership, an insurance number.', number: 'Number' },
];
export const kindIcon = { loyalty: 'shopping-bag', health: 'heart', id: 'user', other: 'credit-card' } as const;

/** The number at the end makes an EAN right. */
const sums = (digits: string) => [...digits].reverse().reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0;
/** What the bars of a number that was typed most likely look like. */
export const guessType = (code: string): CodeType => (/^\d+$/.test(code) && sums(code) && (code.length === 13 || code.length === 8) ? (code.length === 13 ? 'ean13' : 'ean8') : 'code128');
/** Codes that are a square instead of bars. */
export const isSquare = (type: CodeType) => type === 'qr' || type === 'aztec' || type === 'datamatrix';
/** What the drawing of each is called. */
export const drawn: Record<CodeType, string> = {
  aztec: 'azteccode', ean13: 'ean13', ean8: 'ean8', qr: 'qrcode', pdf417: 'pdf417', upc_e: 'upce', datamatrix: 'datamatrix', code39: 'code39', code93: 'code93',
  itf14: 'interleaved2of5', codabar: 'rationalizedCodabar', code128: 'code128', upc_a: 'upca',
};

/** Reads the last day of a card as people write it: "3 5 2031", "3 May 31". Null if that is no day. */
export function readEnd(text: string): string | null {
  const day = readBirthday(text, 9999);
  return day && !day.startsWith('--') ? day : null;
}
/** How long before the end it is time to say so. A passport takes weeks. */
export const warnDays = (kind: WalletCard['kind']) => (kind === 'id' ? [90, 30, 7] : [30, 7]);
/** What to say about the end of a card, and whether something has to be done. */
export function endOf(card: Pick<WalletCard, 'kind' | 'expires_on'>, now: string): { text: string; soon: boolean } | null {
  if (!card.expires_on) return null;
  const left = daysBetween(now, card.expires_on);
  const text = left < 0 ? `Ran out ${dayLabel(card.expires_on, now)}` : left === 0 ? 'Runs out today' : left <= 90 ? `Runs out in ${left === 1 ? '1 day' : `${left} days`}` : `Until ${dayLabel(card.expires_on, now)}`;
  return { text, soon: left <= warnDays(card.kind)[0] };
}
