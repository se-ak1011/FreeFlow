import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const feel = (play: () => Promise<void>) => () => { if (Platform.OS !== 'web') void play().catch(() => {}); };

/** A light tick for choosing something. */
export const tick = feel(() => Haptics.selectionAsync());
/** A rounder one for finishing something. */
export const success = feel(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
