import type { Stage } from '@/lib/types';

export const stages: { value: Stage; label: string }[] = [
  { value: 'idea', label: 'Idea' }, { value: 'building', label: 'Building it' }, { value: 'running', label: 'Up and running' }, { value: 'paused', label: 'Paused' },
];
export const taxRates = [{ value: 20, label: '20%' }, { value: 25, label: '25%' }, { value: 30, label: '30%' }, { value: 40, label: '40%' }];
/** The Edge Function read-receipt picks from the same values. */
export const expenseCategories = [
  { value: 'stock', label: 'Stock and materials' }, { value: 'tools', label: 'Tools and equipment' }, { value: 'software', label: 'Software' }, { value: 'marketing', label: 'Marketing' },
  { value: 'travel', label: 'Travel and parking' }, { value: 'office', label: 'Office' }, { value: 'clothing', label: 'Workwear' }, { value: 'services', label: 'People and services' }, { value: 'other', label: 'Other' },
];
export const shares = [{ value: 100, label: 'All business' }, { value: 75, label: '75%' }, { value: 50, label: 'Half' }, { value: 25, label: '25%' }, { value: 0, label: 'Personal' }];
