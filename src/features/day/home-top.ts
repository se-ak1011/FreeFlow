import type { Style } from '@/theme';
import { topOf, type Top } from './tops';

/** How Home is laid out for someone: as they chose it. Together is one of the choices, and nobody gets it by themselves. */
export const homeTop = ({ top }: Pick<Style, 'top'>): Top => topOf(top);
