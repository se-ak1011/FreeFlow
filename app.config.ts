import type { ConfigContext, ExpoConfig } from 'expo/config';

// Shared settings live in app.json. This file adds what differs per environment,
// so development, preview and production builds install side by side.
const variants = {
  development: { name: 'FreeFlow Dev', suffix: '.dev', scheme: 'freeflow-dev' },
  preview: { name: 'FreeFlow Preview', suffix: '.preview', scheme: 'freeflow-preview' },
  production: { name: 'FreeFlow', suffix: '', scheme: 'freeflow' },
};

// The store identity of the app. It cannot change after the first store release.
const APP_ID = 'app.freeflow.couples';

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = process.env.APP_VARIANT ?? 'development';
  if (!(variant in variants)) throw new Error(`Unknown APP_VARIANT "${variant}"`);
  if (process.env.EAS_BUILD === 'true' && !(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_KEY)) {
    throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in this EAS environment. See docs/DEPLOYMENT.md.');
  }
  const { name, suffix, scheme } = variants[variant as keyof typeof variants];

  return {
    ...config,
    name,
    slug: config.slug!,
    scheme,
    ios: { ...config.ios, bundleIdentifier: APP_ID + suffix },
    android: { ...config.android, package: APP_ID + suffix },
    extra: { ...config.extra, variant },
  };
};
