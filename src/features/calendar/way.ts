/** How long it takes to get somewhere. Worked out from the distance: nothing about the traffic or the route is known. */
export interface Spot { latitude: number; longitude: number }

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** In a straight line, in kilometres. */
export function apart(a: Spot, b: Spot) {
  const [across, along] = [rad(b.latitude - a.latitude), rad(b.longitude - a.longitude)];
  const h = Math.sin(across / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(along / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** From door to door: on foot if it is close, or else by car with a few minutes to get in and to park. Rather a bit too long. Null if nobody goes there and back in a day. */
export function wayMinutes(straight: number): number | null {
  const road = straight * 1.3;
  if (road > 400) return null;
  const minutes = road <= 1.2 ? road * 13 : 8 + (Math.min(road, 5) / 25 + Math.max(0, Math.min(road, 25) - 5) / 50 + Math.max(0, road - 25) / 85) * 60;
  return Math.max(5, Math.ceil(minutes / 5) * 5);
}

/** The same place, however it was typed. */
export const placeKey = (place: string) => place.trim().toLowerCase().replace(/[\s,]+/g, ' ');

export const inWords = (minutes: number) => {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
};
