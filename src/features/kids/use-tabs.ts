import { myTabs, type Tab } from '@/components/tabs';
import { useMine } from '@/features/account/session';
import type { Area } from '@/theme';
import { useChildren } from './api';

/** The tabs of the person using the app. The one for the kids is there once there is a child. */
export function useMyTabs(order?: Area[]): Tab[] {
  const { settings, relationship, couple } = useMine();
  const { data } = useChildren();
  return myTabs({ ...settings, kids: Boolean(relationship && data?.length), couple, order });
}
