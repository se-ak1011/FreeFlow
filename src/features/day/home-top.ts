import { Platform } from 'react-native';
import type { Style } from '@/theme';
import { topOf, type Top } from './tops';

/** How Home is laid out for someone. On Android it is Together until they choose, to try it out. On iPhone everything stays as it was. */
export const homeTop = ({ top, tried }: Pick<Style, 'top' | 'tried'>): Top => (tried || Platform.OS === 'ios' ? topOf(top) : 'together');
