import { useCouple } from '@/features/account/session';
import { businesses } from '@/features/business/api';
import { completedTasks, householdNotes, openTasks, shoppingLists, upcomingEvents } from '@/features/home/api';
import { insights, journalEntries, reflections } from '@/features/me/api';
import { moneyItems } from '@/features/money/api';
import { quickNotes } from '@/features/notes/api';
import { checkIns, communicationProfiles, conversations, goals, submissions } from '@/features/us/api';
import { useLive } from '@/lib/data';

// Cards and the pages they are on ask for the same data here, and it is loaded once.
export const useOpenTasks = () => useLive(['tasks', 'open'], openTasks);
export const useCompletedTasks = () => useLive(['tasks', 'completed'], completedTasks);
export const useEvents = () => useLive(['events', 'upcoming'], upcomingEvents);
export const useLists = () => useLive(['shopping'], shoppingLists);
export const useHouseholdNotes = () => useLive(['notes'], householdNotes);
export const useGoals = () => useLive(['goals'], goals);
export const useCheckIns = () => useLive(['check-ins'], checkIns);
export const useSubmissions = () => useLive(['submissions'], submissions);
export const useConversations = () => useLive(['conversations'], conversations);
export const useProfiles = () => useLive(['profiles'], communicationProfiles);
export const useMoney = () => useLive(['money'], moneyItems);
export const useQuickNotes = () => useLive(['quick-notes'], quickNotes);
export const useJournal = () => useLive(['journal'], journalEntries);
export const useReflections = () => useLive(['reflections'], reflections);
export const useInsights = () => useLive(['insights'], insights);
/** Loads nothing while someone has the business spaces switched off. */
export const useBusinesses = () => useLive(['businesses'], businesses, undefined, useCouple().settings.business);
