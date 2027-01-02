import type { KidPage } from './scene';

let next: KidPage | null = null;
/** Where their space opens the next time, for who comes from the desk or the bookshelf. */
export const beginAt = (page: KidPage | null) => { next = page; };
export const beginning = () => { const page = next; next = null; return page; };
