import type { Repeats } from '@/lib/types';

export const outCategories = [
  { value: 'subscription', label: 'Subscription' }, { value: 'home', label: 'Rent or mortgage' }, { value: 'bills', label: 'Bills' },
  { value: 'insurance', label: 'Insurance' }, { value: 'food', label: 'Food' }, { value: 'transport', label: 'Transport' }, { value: 'phone', label: 'Phone and internet' },
  { value: 'debt', label: 'Debt' }, { value: 'savings', label: 'Savings' }, { value: 'fun', label: 'Fun' }, { value: 'other', label: 'Other' },
];
export const inCategories = [
  { value: 'salary', label: 'Salary' }, { value: 'business', label: 'Business' }, { value: 'benefits', label: 'Benefits' },
  { value: 'gift', label: 'Gift' }, { value: 'other', label: 'Other' },
];
export const repeatOptions: { value: Repeats; label: string; short: string }[] = [
  { value: 'monthly', label: 'Monthly', short: 'a month' }, { value: 'yearly', label: 'Yearly', short: 'a year' }, { value: 'weekly', label: 'Weekly', short: 'a week' },
  { value: 'quarterly', label: 'Every 3 months', short: 'every 3 months' }, { value: 'once', label: 'Just once', short: 'once' },
];
const perYear: Record<Repeats, number> = { once: 0, weekly: 52, monthly: 12, quarterly: 4, yearly: 1 };
export const yearlyCost = (item: { amount: number; repeats: Repeats }) => item.amount * perYear[item.repeats];
