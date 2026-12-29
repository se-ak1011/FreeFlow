import { SwitchRow } from '@/components/forms';
import { useLook } from '@/components/ui';
import { useSettings } from './session';

/** Turns the whole app greyish and still, only for this person. */
export function MigraineSwitch() {
  const { settings: { style }, change } = useSettings();
  const { calm } = useLook();
  return <SwitchRow icon="eye-off" title="Migraine mode" detail="Greyish colours, softer contrast, nothing glowing" on={calm} onChange={(migraine) => void change({ style: { ...style, migraine } })} />;
}
