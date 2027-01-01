// Switches Push Notifications on for the app at Apple, with the App Store Connect key. Does nothing if it is on already.
// Usage: node scripts/ios-push.mjs <bundle id>
import { Buffer } from 'node:buffer';
import { sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const kid = process.env.EXPO_ASC_KEY_ID;
const iss = process.env.EXPO_ASC_ISSUER_ID;
const path = process.env.EXPO_ASC_API_KEY_PATH;
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = `${part({ alg: 'ES256', kid, typ: 'JWT' })}.${part({ iss, iat: now, exp: now + 300, aud: 'appstoreconnect-v1' })}`;
const token = `${head}.${sign('sha256', Buffer.from(head), { key: readFileSync(path, 'utf8'), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;

async function apple(at, body) {
  const answer = await fetch(`https://api.appstoreconnect.apple.com/v1/${at}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const said = await answer.json().catch(() => ({}));
  // These logs are public: only Apple's code for what went wrong.
  if (!answer.ok) { console.error(`::error::Apple refused (${answer.status}): ${said.errors?.map((e) => e.code).join(', ')}`); process.exit(1); }
  return said;
}

const wanted = process.argv[2];
// The filter also finds names that only start the same.
const app = (await apple(`bundleIds?filter[identifier]=${wanted}&limit=200`)).data.find((b) => b.attributes.identifier === wanted);
if (!app) { console.error(`::error::Apple doesn't know ${wanted}`); process.exit(1); }
const on = (await apple(`bundleIds/${app.id}/bundleIdCapabilities`)).data.some((c) => c.attributes.capabilityType === 'PUSH_NOTIFICATIONS');
if (!on) await apple('bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: 'PUSH_NOTIFICATIONS', settings: [] }, relationships: { bundleId: { data: { type: 'bundleIds', id: app.id } } } } });
console.log(on ? 'Push was on already' : 'Push is on now');
