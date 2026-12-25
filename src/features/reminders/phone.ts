import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import type { Phone } from './phone.types.ts';
import type { Reminder } from './plan.ts';

const channelId = 'reminders';
/** Android asks for a channel first, and lets people choose its sound in their settings. */
const channel = async () => {
  // eslint-disable-next-line import/namespace -- the linter doesn't see enums that this package exports again
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channelId, { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC });
};
// Also while the app is open.
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

const said = ({ at, title, body, url }: Reminder) => [at, title, body, url].join('|');

/** All of it stays on this phone: nothing is sent to a server. */
export const phone: Phone = {
  allowed: async () => (await Notifications.getPermissionsAsync()).granted,
  async ask() {
    await channel();
    const before = await Notifications.getPermissionsAsync();
    if (before.granted) return true;
    if (!before.canAskAgain) { await Linking.openSettings(); return false; }
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  async keep(list) {
    const kept = new Map((await Notifications.getAllScheduledNotificationsAsync()).map((n) => [n.identifier, n.content.data?.said]));
    const wanted = new Map(list.map((r) => [r.id, said(r)]));
    for (const [id, text] of kept) if (id !== 'test' && wanted.get(id) !== text) await Notifications.cancelScheduledNotificationAsync(id);
    const missing = list.filter((r) => kept.get(r.id) !== wanted.get(r.id));
    if (!missing.length || !await phone.allowed()) return;
    await channel();
    for (const r of missing) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id, content: { title: r.title, body: r.body, sound: true, data: { url: r.url, said: said(r) } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId },
      });
    }
  },
  async test() {
    await channel();
    await Notifications.scheduleNotificationAsync({
      identifier: 'test', content: { title: 'It works', body: 'This is what a reminder looks like.', sound: true, data: { url: '/reminders' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId },
    });
  },
  onOpen(go) {
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string') return;
      Notifications.clearLastNotificationResponse();
      go(url);
    };
    open(Notifications.getLastNotificationResponse());
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    return () => listener.remove();
  },
};
