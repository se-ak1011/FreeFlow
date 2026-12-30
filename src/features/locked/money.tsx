import { useEffect, useEffectEvent, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { Button, Screen, T } from '@/components/ui';
import { useSettings } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { pounds } from '@/lib/money';
import { space } from '@/theme';
import { checkPin, PinHere } from './lock';

/** Money, the businesses and the tax pot open with one PIN, together, and stay open while the app is in use. Only this phone knows. */
let open = false;
const listeners = new Set<() => void>();
const put = (next: boolean) => { if (next !== open) { open = next; listeners.forEach((l) => l()); } };
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const lockMoney = () => put(false);
export const unlockMoney = async (pin: string) => { await checkPin(pin); put(true); };

/** Long enough to look something up in the app of the bank. */
const away = 3 * 60_000;

/** Whether amounts can be seen right now. */
export function useMoneyOpen() {
  const now = useSyncExternalStore(listen, () => open, () => open);
  return useSettings().settings.style.moneyLock === 'off' || now;
}
/** An amount, or that there is one. */
export function usePounds() {
  const can = useMoneyOpen();
  return (amount: number) => (can ? pounds(amount) : '£ •••');
}

/** Locks after a while in another app, and with it when someone signs out. */
export function MoneyKeeper() {
  const back = useEffectEvent((left: number) => { if (Date.now() - left > away) lockMoney(); });
  useEffect(() => {
    let left = 0;
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') left ||= Date.now();
      else { if (left) back(left); left = 0; }
    });
    return () => { listener.remove(); lockMoney(); };
  }, []);
  return null;
}

/** Shows what is inside only after the PIN. `title`: as a page of its own, instead of in something that is open already. */
export function MoneyGate({ title, children }: { title?: string; children: ReactNode }) {
  const can = useMoneyOpen();
  const { settings, change } = useSettings();
  if (can) {
    return title || settings.style.moneyLock === 'off' ? children : <>{children}<View style={{ alignItems: 'center', paddingTop: space.m }}><Button small kind="plain" icon="lock" label="Lock it again" onPress={() => { tick(); lockMoney(); }} /></View></>;
  }
  const ask = (
    <PinHere about="Money, Business and Tax pot open with a PIN, so nobody sees your amounts over your shoulder. You type it twice, and that’s it." onPin={unlockMoney}
      instead={<Button kind="plain" label="Don’t lock these" onPress={() => { tick(); void change({ style: { ...settings.style, moneyLock: 'off' } }); }} />} />
  );
  return title ? <Screen root title={title}>{ask}</Screen> : ask;
}

/** For a small card between others: that it is locked, in one line. */
export function MoneyHidden({ children }: { children: ReactNode }) {
  return useMoneyOpen() ? children : <T kind="small">Locked. It opens with your PIN.</T>;
}
