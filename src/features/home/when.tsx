import { useState } from 'react';
import { Chips, DateField } from '@/components/forms';
import { today } from '@/lib/dates';

type When = 'any' | 'today' | 'day';
const whens: { value: When; label: string }[] = [{ value: 'any', label: 'Whenever' }, { value: 'today', label: 'Today' }, { value: 'day', label: 'A day' }];

/** When a to-do is for. Whenever is as good an answer as any. */
export function WhenField({ value, onChange }: { value: string | null; onChange: (day: string | null) => void }) {
  const [when, setWhen] = useState<When>(!value ? 'any' : value === today() ? 'today' : 'day');
  return (
    <>
      <Chips label="When? (optional)" options={whens} value={when} onChange={(next) => { setWhen(next); if (next !== 'day') onChange(next === 'today' ? today() : null); }} />
      {when === 'day' ? <DateField label="Which day?" value={value} onChange={onChange} /> : null}
    </>
  );
}
