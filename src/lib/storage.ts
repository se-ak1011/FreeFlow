import * as SecureStore from 'expo-secure-store';

// Keeps the session in the iOS Keychain / Android Keystore. Values there should stay
// under 2 KB and a session is larger, so it is stored in parts.
const PART = 1800;
const partKey = (key: string, i: number) => `${key}.${i}`;

export const storage = {
  async getItem(key: string): Promise<string | null> {
    const count = Number(await SecureStore.getItemAsync(key));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(partKey(key, i))),
    );
    return parts.includes(null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const previous = Number(await SecureStore.getItemAsync(key));
    const count = Math.ceil(value.length / PART);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(partKey(key, i), value.slice(i * PART, (i + 1) * PART));
    }
    await SecureStore.setItemAsync(key, String(count));
    for (let i = count; i < previous; i++) await SecureStore.deleteItemAsync(partKey(key, i));
  },
  async removeItem(key: string): Promise<void> {
    const count = Number(await SecureStore.getItemAsync(key));
    await SecureStore.deleteItemAsync(key);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(partKey(key, i));
  },
};
