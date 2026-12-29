import { SwitchRow } from '@/components/forms';
import { useSettings } from './session';

/** Turns the whole app greyish and still, only for this person. */
export function MigraineSwitch() {
  const { settings: { style }, change } = useSettings();
  return <SwitchRow icon="eye-off" title="Migraine mode" detail="Greyish colours, softer contrast, nothing glowing" on={Boolean(style.migraine)} onChange={(migraine) => void change({ style: { ...style, migraine } })} />;
}
