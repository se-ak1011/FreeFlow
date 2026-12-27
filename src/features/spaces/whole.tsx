import type { ComponentType } from 'react';
import Calendar from '@/app/(app)/(tabs)/calendar';
import BusinessCalendar from '@/app/(app)/(tabs)/business/calendar';
import Meals from '@/app/(app)/(tabs)/household/meals';
import ShoppingLists from '@/app/(app)/(tabs)/household/shopping';
import Tasks from '@/app/(app)/(tabs)/household/tasks';
import Insights from '@/app/(app)/(tabs)/me/insights';
import Journal from '@/app/(app)/(tabs)/me/journal';
import Reflections from '@/app/(app)/(tabs)/me/reflections';
import Bridges from '@/app/(app)/(tabs)/us/bridges';
import CheckIns from '@/app/(app)/(tabs)/us/check-ins';
import Goals from '@/app/(app)/(tabs)/us/goals';
import Profiles from '@/app/(app)/(tabs)/us/profiles';
import Suggestions from '@/app/(app)/(tabs)/us/suggestions';
import Clock from '@/app/(app)/clock';
import Day from '@/app/(app)/day';
import Locked from '@/app/(app)/locked';
import QuickNotes from '@/app/(app)/notes';
import Wallet from '@/app/(app)/wallet';
import { unfolded } from './unfolded';

/** What unfolds on Home instead of opening a page of its own, so that nobody needs the tabs. */
export const wholes: Record<string, ComponentType> = {
  '/day': Day,
  '/household/tasks': Tasks, '/household/shopping': ShoppingLists, '/household/meals': Meals, '/locked': Locked, '/wallet': Wallet,
  '/calendar': Calendar, '/clock': Clock, '/notes': QuickNotes,
  '/us/suggestions': Suggestions, '/us/bridges': Bridges, '/us/check-ins': CheckIns, '/us/profiles': Profiles, '/us/goals': Goals,
  '/me/journal': Journal, '/me/insights': Insights, '/me/reflections': Reflections,
  '/money': unfolded.money, '/business': unfolded.business, '/business/calendar': BusinessCalendar, '/tax': unfolded.tax,
};
