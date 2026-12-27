import { router } from 'expo-router';
import { useState } from 'react';
import { useLook } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { activeOnes, businessEntries } from '@/features/business/calendar';
import { useBusinesses } from '@/features/dashboard/data';
import { spaceOf } from '@/features/spaces/of';
import { today } from '@/lib/dates';
import type { Picture } from './picture';
import { Pictures } from './pictures';
import { useCalendar } from './use-calendar';

/** Two weeks from today on Home, with everything in it from every space, also the bills and the businesses. Each has the colour of its space. */
export function Ahead({ picture }: { picture: Picture }) {
  const { accents } = useLook();
  const { settings } = useCouple();
  const calendar = useCalendar(undefined, true);
  const businesses = useBusinesses().data ?? [];
  const [day, setDay] = useState(today());
  const all = {
    ...calendar,
    between: (from: string, to: string) => [
      ...calendar.between(from, to),
      ...(settings.business ? businessEntries(businesses, activeOnes(businesses), from, to).map((e) => ({ ...e, business: true })) : []),
    ].map((e) => ({ ...e, color: accents[spaceOf(e)].strong })).sort((a, b) => a.from.localeCompare(b.from) || (a.time || '99').localeCompare(b.time || '99')),
    open: (entry: Parameters<typeof calendar.open>[0]) => (entry.business ? router.push('/business/calendar') : calendar.open(entry)),
  };
  return (
    <>
      <Pictures tight calendar={all} picture={picture} day={day} onDay={setDay} paint={(e) => ({ fill: accents[spaceOf(e)].fill, ink: '#FFFFFF' })} />
      {calendar.sheets}
    </>
  );
}
