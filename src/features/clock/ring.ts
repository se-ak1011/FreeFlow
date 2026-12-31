import { requireOptionalNativeModule } from 'expo';
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import AlarmScheduler, { type AlarmPermissionResponse, type AlarmWeekday } from 'react-native-alarm-scheduler';
import { minute, moreTime, ringsFor, snoozeFor } from './clock.ts';
import type { Allowed, Phone } from './ring.types.ts';

const read = ({ status, canScheduleExactAlarms, canPostNotifications = true, canUseFullScreenIntent = true }: AlarmPermissionResponse): Allowed => (
  status === 'unavailable' ? 'old' : !canScheduleExactAlarms || !canPostNotifications ? 'no' : canUseFullScreenIntent ? 'yes' : 'quiet'
);
const quiet = requireOptionalNativeModule<{ openLockScreen?: () => boolean }>('Quiet');
const allowed = async () => read(await AlarmScheduler.getPermissionsAsync());

/** Android rings like its own clock app, iPhones from iOS 26 on through AlarmKit. */
export const phone: Phone = {
  allowed,
  async ask() {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    const now = await allowed();
    return now === 'no' ? read(await AlarmScheduler.requestPermissionsAsync()) : now;
  },
  async openSettings() {
    if (await allowed() === 'quiet' && (quiet?.openLockScreen?.() || await AlarmScheduler.openFullScreenIntentSettingsAsync())) return;
    await Linking.openSettings();
  },
  async set({ id, kind, title, at, time, days }) {
    const date = new Date(at);
    const [hour, min] = time ? time.split(':').map(Number) : [date.getHours(), date.getMinutes()];
    const buttons = {
      metadata: { kind }, alertTitle: title, stopButtonTitle: 'Stop', secondaryButtonBehavior: 'openApp' as const,
      secondaryButtonTitle: kind === 'alarm' ? `Snooze ${snoozeFor / minute} minutes` : `${moreTime / minute} more minutes`,
    };
    await AlarmScheduler.scheduleAlarmAsync({
      id, title, hour, minute: min,
      // A repeating one goes by the clock, so that it stays right when the clocks change.
      ...(days?.length ? { weekdays: days as AlarmWeekday[] } : { timestamp: at }),
      ios: buttons,
      // As loud as the phone's own alarm volume. The default would turn it all the way up.
      android: { ...buttons, alertBody: kind === 'alarm' ? 'Free-Flow' : 'Time’s up', enforceVolume: false, maxRingDurationSeconds: ringsFor[kind] / 1000 },
    });
  },
  async cancel(id) { await AlarmScheduler.cancelAlarmAsync(id); },
  async known() { return (await AlarmScheduler.getScheduledAlarmsAsync()).map((a) => ({ id: a.id, title: a.title, at: a.timestamp, timer: a.metadata?.kind === 'timer' })); },
  async taps() {
    const actions = await AlarmScheduler.getPendingAlarmActionsAsync();
    if (actions.length) await AlarmScheduler.clearPendingAlarmActionsAsync(actions.map((a) => a.id));
    // Android also notes down that it started to ring.
    return actions.filter((a) => !a.trigger && !a.timedOut).map((a) => ({ id: a.alarmId, what: a.action === 'secondaryOpen' ? 'again' : 'stop', at: a.timestamp }));
  },
  onTap(listener) {
    const events = AlarmScheduler.addListener('onAlarmAction', listener);
    return () => events.remove();
  },
};
