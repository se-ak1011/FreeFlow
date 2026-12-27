import { useEffect, useState } from 'react';
import type { Minute } from './plan';

const minuteNow = (): Minute => new Date().getHours() * 60 + new Date().getMinutes();
/** The time of day in minutes. Only changes once a minute. */
export function useMinute(): Minute {
  const [minute, setMinute] = useState(minuteNow);
  useEffect(() => {
    const timer = setInterval(() => setMinute(minuteNow()), 5000);
    return () => clearInterval(timer);
  }, []);
  return minute;
}
