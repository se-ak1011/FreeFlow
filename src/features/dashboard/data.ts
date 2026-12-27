import { useCouple } from '@/features/account/session';
import { businesses } from '@/features/business/api';
import { ownMoney } from '@/features/business/household';
import { completedTasks, eventsBetween, eventTags, householdNotes, openTasks, shoppingLists } from '@/features/home/api';
import { insights, journalEntries, reflections } from '@/features/me/api';
import { moneyItems, moneyPots, moneySteps, splitBills } from '@/features/money/api';
import { quickNotes } from '@/features/notes/api';
import { bridges, checkIns, communicationProfiles, goals, submissions, suggestions } from '@/features/us/api';
import { useLive } from '@/lib/data';
import { addDays, today } from '@/lib/dates';

// Cards and the pages they are on ask for the same data here, and it is loaded once.
export const useOpenTasks = (pollMs?: number) => useLive(['tasks', 'open'], openTasks, pollMs);
export const useDoneTasks = (pollMs?: number) => useLive(['tasks', 'completed'], completedTasks, pollMs);
/** The events of a year, with the days around it that share a week with it. */
export const useEvents = (year = today().slice(0, 4), pollMs?: number) => useLive(['events', year], () => eventsBetween(addDays(`${year}-01-01`, -14), addDays(`${year}-12-31`, 14)), pollMs);
export const useEventTags = () => useLive(['event-tags'], eventTags);
export const useLists = () => useLive(['shopping'], shoppingLists);
export const useHouseholdNotes = (pollMs?: number) => useLive(['notes'], householdNotes, pollMs);
export const useGoals = () => useLive(['goals'], goals);
export const useCheckIns = () => useLive(['check-ins'], checkIns);
export const useSubmissions = () => useLive(['submissions'], submissions);
export const useBridges = (pollMs?: number) => useLive(['bridges'], bridges, pollMs);
export const useSuggestions = (pollMs?: number) => useLive(['suggestions'], suggestions, pollMs);
export const useProfiles = () => useLive(['profiles'], communicationProfiles);
export const useMoney = () => useLive(['money'], moneyItems);
/** House bills, for housemates. */
export const useSplits = () => useLive(['money', 'splits'], splitBills, undefined, useCouple().kind === 'housemates');
export const usePots = () => useLive(['pots'], moneyPots);
export const useSteps = () => useLive(['money-steps'], moneySteps);
export const useQuickNotes = (pollMs?: number) => useLive(['quick-notes'], quickNotes, pollMs);
export const useJournal = () => useLive(['journal'], journalEntries);
export const useReflections = () => useLive(['reflections'], reflections);
export const useInsights = () => useLive(['insights'], insights);
/** For the money of the household, which counts whether or not someone uses the business spaces. */
export function useBusinessMoney() {
  const { settings, kind, relationshipId } = useCouple();
  return ownMoney(useLive(['businesses', 'money'], businesses, undefined, settings.money).data ?? [], kind === 'housemates' ? relationshipId : null);
}
/** Loads nothing while someone has the business spaces switched off. */
export const useBusinesses = () => useLive(['businesses'], businesses, undefined, useCouple().settings.business);
