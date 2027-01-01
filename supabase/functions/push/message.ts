/** What goes to a phone. Apart from index.ts, so that it can be tried out on its own. */
export interface Nudge { title: string; body: string; url: string; tag: string }
export interface Phone { token: string; off: string[]; quiet_until: string | null; show: boolean }

/** Several of the same in a short time are one message. `all`: with the newest first. */
export function told(all: Nudge[]): { title: string; body: string } {
  const [{ title, body, tag }] = all;
  if (all.length < 2 || !tag.startsWith('many:')) return { title, body };
  const names = [...new Set(all.map((n) => n.body).filter(Boolean))];
  return { title, body: names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ') };
}

export const wants = (phone: Phone, kind: string, now: number) => !phone.off.includes(kind) && !(phone.quiet_until && Date.parse(phone.quiet_until) > now);

export function messageFor(phone: Phone, all: Nudge[]) {
  const { url, tag } = all[0];
  // On a locked screen it may not say what it is about.
  const said = phone.show ? told(all) : { title: 'Something new for you', body: 'Only the two of you can see it.' };
  return { to: phone.token, ...said, data: { url }, sound: 'default', channelId: 'partner', priority: 'high' as const, tag, collapseId: tag.slice(0, 60), ttl: 12 * 60 * 60 };
}
