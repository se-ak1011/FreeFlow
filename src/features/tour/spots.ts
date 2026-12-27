import { useCallback } from 'react';
import type { Box, Spot } from './stops';

/** Any part of a page. */
export interface Part { measureInWindow: (told: (x: number, y: number, width: number, height: number) => void) => void }
const places = new Map<Spot, Part>();

/** A ref for something the walk points at. */
export const useSpot = (spot: Spot) => useCallback((view: Part | null) => {
  if (!view) return;
  places.set(spot, view);
  return () => { if (places.get(spot) === view) places.delete(spot); };
}, [spot]);

export const boxOf = (view: Part) => new Promise<Box>((done) => view.measureInWindow((x, y, width, height) => done({ x, y, width, height })));
export const spotBox = async (spot: Spot) => { const view = places.get(spot); return view ? boxOf(view) : null; };
