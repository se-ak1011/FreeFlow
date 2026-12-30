import { useState } from 'react';
import { UrgencyDot, urgencyWords } from '@/components/badge';
import { Sheet } from '@/components/forms';
import { Press } from '@/components/motion';
import { T } from '@/components/ui';
import { useAction } from '@/lib/data';
import { success, tick } from '@/lib/haptics';
import type { Urgency } from '@/theme';
import { colourTask } from './api';
import { UrgencyPicker } from './finish';
import type { Movable } from './move';
import { isDeadline } from './serious';

/** The colour of a to-do. Tap it to choose another, right where it is. */
export function UrgencyTap({ item, value, size }: { item: Movable; /** What it is by now. */ value: Urgency; size?: number }) {
  const [open, setOpen] = useState(false);
  const { act } = useAction();
  const choose = async (next: Urgency | null) => { if (next && await act(() => colourTask(item.kind === 'task' ? 'tasks' : 'business_tasks', item.id, next))) { success(); setOpen(false); } };
  return (
    <>
      <Press accessibilityRole="button" accessibilityLabel={`${urgencyWords[value]}. Change the colour of ${item.title}`} hitSlop={12} onPress={() => { tick(); setOpen(true); }}><UrgencyDot value={value} size={size} /></Press>
      {open ? (
        <Sheet title={item.title} onClose={() => setOpen(false)}>
          <UrgencyPicker always label="Which colour?" words={urgencyWords} value={value} onChange={(next) => void choose(next)} />
          <T kind="small">{isDeadline(item) || (item.due_on && item.event_id) ? 'It has a limit, so it still turns orange and red as the day comes closer.' : 'It stays this colour until you change it.'}</T>
        </Sheet>
      ) : null}
    </>
  );
}
