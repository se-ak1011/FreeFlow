import { useSettings } from '@/features/account/session';
import { useBusinessCalendar } from '@/features/business/use-calendar';
import { CalendarPage } from '@/features/calendar/page';
import { fillOf } from '@/features/calendar/entries';
import { useLook } from '@/components/ui';

export default function BusinessCalendar() {
  const { settings, change } = useSettings();
  const { mode } = useLook();
  const calendar = useBusinessCalendar();
  const several = calendar.tags.length > 1;
  return (
    <CalendarPage title="Business calendar" audience="Not in the calendar at home" calendar={calendar} view={settings.style.work?.view} picture={settings.style.work?.picture}
      remember={(values) => void change({ style: { ...settings.style, work: { ...settings.style.work, ...values } } })}
      note={several ? 'Your businesses in their colours. Tap one to leave it out.' : ''} legend={several ? calendar.tags.map((t) => ({ id: t.id, name: t.name, fill: fillOf(t.color, mode) })) : []} />
  );
}
