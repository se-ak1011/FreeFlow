import * as Local from 'expo-local-authentication';

/** Asks for the fingerprint, face or code that opens this phone. A phone without any has nothing to ask for. */
export async function isOwner(why: string): Promise<boolean> {
  if (await Local.getEnrolledLevelAsync() === Local.SecurityLevel.NONE) return true;
  return (await Local.authenticateAsync({ promptMessage: why })).success;
}
