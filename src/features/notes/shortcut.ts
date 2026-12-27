import { requireOptionalNativeModule, type EventSubscription } from 'expo';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/** The part of the phone in modules/shortcut. */
interface Native {
  offer: (id: string, title: string, url: string) => Promise<boolean>;
  /** Android: an icon of its own on the home screen. */
  canPin?: () => boolean; isPinned?: (id: string) => boolean; pin?: (id: string, title: string, url: string) => Promise<boolean>;
  /** iPhone: what was pressed under the icon of the app. Android opens it as a link. */
  take?: () => Promise<string | null>; addListener?: (name: 'onPress', heard: () => void) => EventSubscription;
}
const native = Platform.OS === 'web' ? null : requireOptionalNativeModule<Native>('Shortcut');
const note = ['quick-note', 'Quick note'] as const;
const address = () => Linking.createURL('/note');

export const canPin = () => { try { return Boolean(native?.canPin?.()); } catch { return false; } };
export const isPinned = () => { try { return Boolean(native?.isPinned?.(note[0])); } catch { return false; } };
/** The phone asks whether to add it. */
export const pin = async () => Boolean(await native?.pin?.(...note, address()));

/** Puts a quick note under the icon of the app, for who holds it. `open` is called when someone chose it on an iPhone. */
export function offerNote(open: () => void): () => void {
  if (!native) return () => {};
  void native.offer(...note, address()).catch(() => {});
  const look = () => void native.take?.().then((url) => { if (url) open(); }).catch(() => {});
  if (Platform.OS !== 'ios') return () => {};
  look();
  const listener = native.addListener?.('onPress', look);
  return () => listener?.remove();
}
