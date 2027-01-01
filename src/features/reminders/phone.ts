import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import type { Phone } from './phone.types.ts';
import type { Reminder } from './plan.ts';

const channelId = 'reminders';
/** The same name as in the function that sends them. Without this channel Android shows nothing. */
const fromPartner = 'partner';
/** Android asks for a channel first, and lets people choose its sound in their settings. */
const channel = async (id = channelId) => {
  // eslint-disable-next-line import/namespace -- the linter doesn't see enums that this package exports again
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(id, { name: id === fromPartner ? 'From your partner' : 'Reminders', importance: Notifications.AndroidImportance.HIGH, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC });
};
let page = '';
// Also while the app is open, unless it is about what is on the screen.
Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => {
    const url = request.content.data?.url;
    const there = request.content.data?.said === undefined && typeof url === 'string' && url !== '/home' && url.split('?')[0] === page;
    return { shouldShowBanner: !there, shouldShowList: !there, shouldPlaySound: !there, shouldSetBadge: false };
  },
});

const said = ({ at, title, body, url }: Reminder) => [at, title, body, url].join('|');

/** Reminders stay on this phone. Only what one does is sent to the other. */
export const phone: Phone = {
  allowed: async () => (await Notifications.getPermissionsAsync()).granted,
  async ask(gently) {
    await channel();
    const before = await Notifications.getPermissionsAsync();
    if (before.granted) return true;
    if (!before.canAskAgain) { if (!gently) await Linking.openSettings(); return false; }
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  async keep(list) {
    const kept = new Map((await Notifications.getAllScheduledNotificationsAsync()).map((n) => [n.identifier, n.content.data?.said]));
    const wanted = new Map(list.map((r) => [r.id, said(r)]));
    for (const [id, text] of kept) if (id !== 'test' && text !== undefined && wanted.get(id) !== text) await Notifications.cancelScheduledNotificationAsync(id);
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
  async address() {
    if (!await phone.allowed()) return null;
    await channel(fromPartner);
    // It fails on a phone without Google's or Apple's service, and in a build without its key. Then what is new comes up when the app is open.
    try { return (await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data; } catch { return null; }
  },
  async show({ id, title, body, url }) {
    if (!await phone.allowed()) return;
    await channel(fromPartner);
    await Notifications.scheduleNotificationAsync({ identifier: id, content: { title, body, sound: true, data: { url } }, trigger: Platform.OS === 'android' ? { channelId: fromPartner } : null });
  },
  on: (now) => { page = now; },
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
