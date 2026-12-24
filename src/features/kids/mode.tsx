import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useSession } from '@/features/account/session';
import { storage } from '@/lib/storage';

/** Whether this phone is in a child's hands. It is kept on the phone, so closing the app doesn't open the way out. */
interface Mode {
  child: string | null;
  hasPin: boolean;
  setPin: (pin: string) => Promise<void>;
  enter: (child: string) => Promise<void>;
  /** Gives false if the PIN is wrong. */
  leave: (pin: string) => Promise<boolean>;
  /** For someone who has shown in another way that they are the parent. Forgets the PIN. */
  leaveWithoutPin: () => Promise<void>;
}
const ModeContext = createContext<Mode | null>(null);
export function useKidMode() {
  const mode = use(ModeContext);
  if (!mode) throw new Error('useKidMode needs KidModeProvider');
  return mode;
}

export function KidModeProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const [childKey, pinKey] = [`kids.child.${user}`, `kids.pin.${user}`];
  const [state, setState] = useState<{ child: string | null; pin: string | null } | null>(null);
  useEffect(() => {
    let gone = false;
    Promise.all([storage.getItem(childKey), storage.getItem(pinKey)]).then(([child, pin]) => { if (!gone) setState({ child, pin }); })
      .catch(() => { if (!gone) setState({ child: null, pin: null }); });
    return () => { gone = true; };
  }, [childKey, pinKey]);
  // Never shows the parents' pages first.
  if (!state) return null;
  const leaveNow = async (pin: string | null) => { await storage.removeItem(childKey); setState({ child: null, pin }); };
  return (
    <ModeContext value={{
      child: state.child, hasPin: Boolean(state.pin),
      setPin: async (pin) => { await storage.setItem(pinKey, pin); setState((s) => ({ child: s!.child, pin })); },
      enter: async (child) => { await storage.setItem(childKey, child); setState((s) => ({ pin: s!.pin, child })); },
      leave: async (pin) => { if (pin !== state.pin) return false; await leaveNow(state.pin); return true; },
      leaveWithoutPin: async () => { await storage.removeItem(pinKey); await leaveNow(null); },
    }}>{children}</ModeContext>
  );
}
