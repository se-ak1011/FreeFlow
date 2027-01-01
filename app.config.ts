import { existsSync } from 'node:fs';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// Shared settings live in app.json. This file adds what differs per environment,
// so development, preview and production builds install side by side.
const variants = {
  development: { name: 'Free-Flow Dev', suffix: '.dev', scheme: 'freeflow-dev' },
  preview: { name: 'Free-Flow', suffix: '.preview', scheme: 'freeflow-preview' },
  production: { name: 'Free-Flow', suffix: '', scheme: 'freeflow' },
};

// The store identity of the app. It cannot change after the first store release.
const APP_ID = 'com.ffnr.app';

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = process.env.APP_VARIANT ?? 'development';
  if (!(variant in variants)) throw new Error(`Unknown APP_VARIANT "${variant}"`);
  if (process.env.EAS_BUILD === 'true' && !(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_KEY)) {
    throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in eas.json. See docs/DEPLOYMENT.md.');
  }
  const { name, suffix, scheme } = variants[variant as keyof typeof variants];

  // Messages from the other phone. Google's file is put there while building; Apple's side is switched on once the app may get them (docs/DEPLOYMENT.md, Nudges).
  const google = './google-services.json';
  const apple = process.env.APPLE_PUSH === '1';
  const plugins = config.plugins?.map((p) => (Array.isArray(p) && p[0] === 'expo-notifications' ? ['expo-notifications', { ...(p[1] as object), enableRemoteNotifications: apple, mode: 'production' }] as [string, object] : p));

  return {
    ...config,
    plugins,
    name,
    slug: config.slug!,
    scheme,
    ios: { ...config.ios, bundleIdentifier: APP_ID + suffix },
    android: { ...config.android, package: APP_ID + suffix, ...(existsSync(google) && { googleServicesFile: google }) },
    // When this build was made, so the app can tell whether there is a newer one.
    extra: { ...config.extra, variant, built: process.env.EAS_BUILD === 'true' ? new Date().toISOString() : null },
  };
};
