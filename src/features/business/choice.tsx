import { createContext, use, useState, type ReactNode } from 'react';
import { useBusinesses } from '@/features/dashboard/data';

const Choice = createContext<[string | null, (id: string) => void]>([null, () => {}]);

/** Business and Tax pot are about the same business until you pick another. */
export const BusinessChoice = ({ children }: { children: ReactNode }) => <Choice value={useState<string | null>(null)}>{children}</Choice>;

export function useBusinessChoice() {
  const [chosen, choose] = use(Choice);
  const all = useBusinesses();
  const list = all.data ?? [];
  return { all, list, business: list.find((b) => b.id === chosen) ?? list[0], choose };
}
